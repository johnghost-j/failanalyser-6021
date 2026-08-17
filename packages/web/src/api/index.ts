import type { RouterClient } from "@orpc/server";
import { and, eq } from "drizzle-orm";
import { createApp } from "./__core/app";
import { auth } from "./auth";
import { db } from "./database";
import { programs as programsTable, scans as scansTable } from "./database/schema";
import { createHuntAgent } from "./agent";
import { createAgentUIStreamResponse, UI_MESSAGE_STREAM_HEADERS } from "ai";
import { ping } from "./routes/ping";
import { programs } from "./routes/programs";
import { scans } from "./routes/scans";
import { findings, reports } from "./routes/findings";
import { settings } from "./routes/settings";

// API features are oRPC procedures, one file per feature in ./routes/.
export const router = {
  ping,
  programs,
  scans,
  findings,
  reports,
  settings,
};

export type AppRouter = typeof router;
/** Typed client for the router — used by the web and mobile api clients. */
export type AppRouterClient = RouterClient<AppRouter>;

const app = createApp(router);

app.on(["GET", "POST"], "/api/auth/*", (c) => auth.handler(c.req.raw));

// Streaming agent endpoint — the hunt conversation.
app.post("/api/agent/messages", async (c) => {
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!session) return c.json({ error: "unauthorized" }, 401);

  const { messages, scanId } = await c.req.json();
  const [scan] = await db
    .select()
    .from(scansTable)
    .where(and(eq(scansTable.id, scanId), eq(scansTable.userId, session.user.id)));
  if (!scan) return c.json({ error: "scan not found" }, 404);

  const [program] = await db.select().from(programsTable).where(eq(programsTable.id, scan.programId));
  if (!program) return c.json({ error: "program not found" }, 404);

  const agent = await createHuntAgent({
    scope: program.scope,
    outOfScope: program.outOfScope ?? [],
    programId: program.id,
    scanId: scan.id,
    userId: session.user.id,
  });

  try {
    const upstream = await createAgentUIStreamResponse({
      agent,
      uiMessages: messages,
      // Si le stream plante (réseau, tool, provider), on renvoie l'erreur
      // au client au lieu d'un flux coupé silencieusement.
      onError: (error) => {
        const msg = error instanceof Error ? error.message : String(error);
        console.error("[agent] stream error:", msg);
        return `⚠️ Le scan a été interrompu par une erreur technique (${msg}). Les découvertes déjà enregistrées sont sauvegardées. Réessaie avec un objectif plus ciblé ou relance la même demande.`;
      },
    });

    // Anti-timeout proxy (Cloudflare 524) : on injecte un commentaire SSE keep-alive
    // toutes les 15 s d'inactivité pour que le proxy voie toujours du trafic et ne
    // coupe jamais le stream pendant les longs appels d'outils (nuclei, sqlmap...).
    const body = withSseKeepAlive(upstream.body);
    return new Response(body, { status: upstream.status, headers: UI_MESSAGE_STREAM_HEADERS });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error("[agent] fatal error:", msg);
    return c.json({ error: msg }, 500);
  }
});

/** Enveloppe un ReadableStream SSE en y injectant ": keep-alive" toutes les 15 s de silence. */
function withSseKeepAlive(source: ReadableStream<Uint8Array> | null, intervalMs = 15_000): ReadableStream<Uint8Array> {
  if (!source) return new ReadableStream({ start: (ctrl) => ctrl.close() });
  const encoder = new TextEncoder();
  return new ReadableStream<Uint8Array>({
    async start(controller) {
      const reader = source.getReader();
      let timer: ReturnType<typeof setInterval> | null = null;
      const clear = () => { if (timer) { clearInterval(timer); timer = null; } };
      const beat = () => {
        try { controller.enqueue(encoder.encode(`: keep-alive ${Date.now()}\n\n`)); } catch { clear(); }
      };
      // Premier heartbeat immédiat pour ouvrir la connexion tout de suite
      beat();
      const arm = () => { clear(); timer = setInterval(beat, intervalMs); };
      arm();
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) controller.enqueue(value);
          arm(); // réinitialise la fenêtre de silence après chaque chunk réel
        }
        controller.close();
      } catch (err) {
        try { controller.error(err); } catch { /* déjà fermé */ }
      } finally {
        clear();
        reader.releaseLock();
      }
    },
    cancel(reason) {
      source.cancel(reason).catch(() => {});
    },
  });
}

export default app;
