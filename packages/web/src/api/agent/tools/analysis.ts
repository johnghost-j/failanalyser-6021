import { tool } from "ai";
import { z } from "zod";
import { assertInScope } from "../scope";
import { stealthFetch } from "../stealth";
import type { HuntContext } from "../context";

const SECRET_PATTERNS: [string, RegExp][] = [
  ["AWS Access Key", /AKIA[0-9A-Z]{16}/g],
  ["Google API Key", /AIza[0-9A-Za-z_-]{35}/g],
  ["Stripe Live Key", /sk_live_[0-9a-zA-Z]{24,}/g],
  ["Stripe Publishable", /pk_live_[0-9a-zA-Z]{24,}/g],
  ["GitHub Token", /gh[pousr]_[0-9a-zA-Z]{36,}/g],
  ["Slack Token", /xox[baprs]-[0-9a-zA-Z-]{10,}/g],
  ["JWT", /eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g],
  ["Private Key", /-----BEGIN (?:RSA |EC )?PRIVATE KEY-----/g],
  ["Generic API Key", /["']?(?:api[_-]?key|apikey|secret|token)["']?\s*[:=]\s*["'][0-9a-zA-Z_\-]{16,}["']/gi],
  ["Firebase", /[0-9a-zA-Z_-]{30,}\.firebaseio\.com/g],
];

export function createJsAnalysisTool(ctx: HuntContext) {
  return tool({
    description:
      "Analyse les fichiers JS d'une cible: endpoints API cachés, secrets/clés exposées, routes internes, commentaires. Donne des URLs de scripts (relatives ou absolues).",
    inputSchema: z.object({
      scriptUrls: z.array(z.string()).describe("URLs des fichiers JS à analyser"),
      baseUrl: z.string().describe("URL de base pour résoudre les chemins relatifs"),
    }),
    execute: async ({ scriptUrls, baseUrl }) => {
      try {
        assertInScope(baseUrl, ctx.scope, ctx.outOfScope);
      } catch (e) {
        return { error: (e as Error).message };
      }
      const base = new URL(baseUrl);
      const results: {
        url: string; size: number;
        endpoints: string[]; secrets: { type: string; match: string }[];
      }[] = [];
      for (const raw of scriptUrls.slice(0, 15)) {
        let u: URL;
        try {
          u = new URL(raw, base);
        } catch {
          continue;
        }
        if (u.hostname !== base.hostname && !scriptUrls.length) continue;
        try {
          const res = await stealthFetch(ctx, u.href);
          const js = await res.text();
          const endpoints = [
            ...new Set(
              [...js.matchAll(/["'`](\/(?:api|v\d|graphql|rest|auth|user|admin|internal)[^"'`\s]{1,120})["'`]/g)].map((m) => m[1]!),
            ),
          ].slice(0, 80);
          const secrets: { type: string; match: string }[] = [];
          for (const [type, re] of SECRET_PATTERNS) {
            for (const m of js.matchAll(re)) {
              secrets.push({ type, match: m[0].slice(0, 80) });
              if (secrets.length > 30) break;
            }
          }
          results.push({ url: u.href, size: js.length, endpoints, secrets });
        } catch (e) {
          results.push({ url: u.href, size: 0, endpoints: [], secrets: [{ type: "error", match: (e as Error).message }] });
        }
      }
      const allEndpoints = [...new Set(results.flatMap((r) => r.endpoints))];
      const allSecrets = results.flatMap((r) => r.secrets.map((s) => ({ ...s, foundIn: r.url })));
      return { analyzed: results.length, files: results, uniqueEndpoints: allEndpoints, exposedSecrets: allSecrets };
    },
  });
}

const COMMON_PATHS = [
  ".env", ".git/config", ".git/HEAD", "robots.txt", "sitemap.xml", ".well-known/security.txt",
  "admin", "admin/login", "api", "api/v1", "api/users", "api/docs", "swagger.json", "openapi.json",
  "graphql", "graphiql", "actuator", "actuator/health", "actuator/env", "metrics", "debug", "trace",
  "server-status", "phpinfo.php", "info.php", "backup", "backup.zip", "db.sql", "dump.sql",
  "wp-login.php", "wp-admin", ".DS_Store", "config.json", "config.yml", "package.json",
  "composer.json", "Dockerfile", "docker-compose.yml", ".npmrc", "storage/logs", "logs",
];

export function createFuzzTool(ctx: HuntContext) {
  return tool({
    description:
      "Fuzz des chemins sur une cible: teste une liste de paths (ou la wordlist intégrée de chemins sensibles: .git, .env, actuator, swagger...) et retourne ceux qui répondent avec des codes intéressants (200/301/302/401/403).",
    inputSchema: z.object({
      baseUrl: z.string().describe("Ex: https://target.com"),
      paths: z.array(z.string()).optional().describe("Paths custom. Si vide, wordlist intégrée (~40 chemins sensibles)"),
      concurrency: z.number().default(8),
    }),
    execute: async ({ baseUrl, paths, concurrency }) => {
      try {
        assertInScope(baseUrl, ctx.scope, ctx.outOfScope);
      } catch (e) {
        return { error: (e as Error).message };
      }
      const base = new URL(baseUrl);
      const list = (paths?.length ? paths : COMMON_PATHS).slice(0, 300);
      const hits: { path: string; status: number; size: number; redirect?: string }[] = [];
      let i = 0;
      async function worker() {
        while (i < list.length) {
          const p = list[i++]!;
          const url = `${base.origin}/${p.replace(/^\//, "")}`;
          try {
            const controller = new AbortController();
            const t = setTimeout(() => controller.abort(), 8000);
            const res = await stealthFetch(ctx, url, { signal: controller.signal, redirect: "manual" });
            clearTimeout(t);
            const body = await res.text();
            if (![404, 410].includes(res.status)) {
              hits.push({ path: p, status: res.status, size: body.length, redirect: res.headers.get("location") ?? undefined });
            }
          } catch { /* timeout / connexion */ }
        }
      }
      await Promise.all(Array.from({ length: Math.min(concurrency, 12) }, worker));
      hits.sort((a, b) => a.status - b.status);
      return { baseUrl: base.origin, tested: list.length, interesting: hits };
    },
  });
}
