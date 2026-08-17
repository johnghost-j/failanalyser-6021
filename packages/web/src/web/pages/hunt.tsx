import { useParams, Link } from "wouter";
import { useEffect, useRef, useState } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import {
  Radar, Send, Square, Terminal, Globe, Search, ShieldAlert, FileText, Save,
  ChevronDown, ChevronRight, MousePointerClick, Bug, ListChecks, Loader2, CheckCircle2, XCircle,
} from "lucide-react";
import { AppLayout, SeverityBadge } from "../components/layout";
import { useScan, useProgram, useFindings } from "../queries/data";
import { client } from "../lib/api";
import { authClient } from "../lib/auth";

const TOOL_META: Record<string, { icon: React.ComponentType<{ size?: number; className?: string }>; label: string }> = {
  run_shell: { icon: Terminal, label: "Terminal" },
  crawl_page: { icon: Globe, label: "Crawl" },
  http_request: { icon: Globe, label: "HTTP" },
  browser_visit: { icon: MousePointerClick, label: "Navigateur" },
  js_analysis: { icon: Search, label: "Analyse JS" },
  fuzz_paths: { icon: ListChecks, label: "Fuzzing" },
  passive_scan: { icon: ShieldAlert, label: "Scan passif" },
  vuln_scan: { icon: Bug, label: "Scan vulns" },
  idor_test: { icon: ShieldAlert, label: "Test IDOR" },
  save_finding: { icon: Save, label: "Finding enregistré" },
  generate_report: { icon: FileText, label: "Rapport généré" },
  list_findings: { icon: ListChecks, label: "Findings" },
};

// Convertit une erreur brute (souvent une page HTML Cloudflare/proxy) en message clair.
function friendlyError(raw: string): string {
  const m = raw ?? "";
  const isHtml = /<!doctype html|<html|<title>/i.test(m);
  const code = m.match(/\b(524|522|520|502|503|504)\b/)?.[1];
  if (isHtml || code) {
    const map: Record<string, string> = {
      "524": "Le proxy a coupé la connexion (timeout 524) — le scan a pris trop de temps sans réponse.",
      "522": "Connexion au serveur expirée (522).",
      "520": "Erreur serveur inconnue (520).",
      "502": "Mauvaise passerelle (502).",
      "503": "Service temporairement indisponible (503).",
      "504": "Passerelle expirée (504).",
    };
    const base = code ? map[code] ?? `Erreur réseau ${code}` : "La connexion a été interrompue par le proxy";
    return `${base} C'est une coupure réseau, pas un échec de l'agent`;
  }
  // Erreur texte normale : on la tronque proprement si elle est énorme.
  return m.length > 300 ? `${m.slice(0, 300)}…` : m;
}

function ToolCallCard({ part }: { part: Record<string, unknown> }) {
  const [open, setOpen] = useState(false);
  const toolName = String(part.type ?? "").replace(/^tool-/, "");
  const meta = TOOL_META[toolName] ?? { icon: Terminal, label: toolName };
  const Icon = meta.icon;
  const state = String(part.state ?? "");
  const running = state === "input-streaming" || state === "input-available";
  const failed = state === "output-error";
  const input = part.input as Record<string, unknown> | undefined;
  const output = part.output as Record<string, unknown> | undefined;
  const headline =
    (input?.command as string) ?? (input?.url as string) ?? (input?.baseUrl as string) ?? (input?.title as string) ?? "";

  return (
    <div className="rounded-md border border-line bg-bg-inset overflow-hidden">
      <button onClick={() => setOpen(!open)} className="w-full flex items-center gap-2.5 px-3 py-2 text-left hover:bg-white/[0.02] transition-colors">
        {open ? <ChevronDown size={13} className="text-ink-dim shrink-0" /> : <ChevronRight size={13} className="text-ink-dim shrink-0" />}
        <Icon size={14} className={running ? "text-ai" : failed ? "text-critical" : "text-neon"} />
        <span className="font-mono text-[11px] uppercase tracking-wider text-ink-dim">{meta.label}</span>
        {headline && <span className="flex-1 font-mono text-[11px] text-ink truncate">{headline.slice(0, 120)}</span>}
        {running && <Loader2 size={13} className="animate-spin text-ai shrink-0" />}
        {!running && !failed && <CheckCircle2 size={13} className="text-neon shrink-0" />}
        {failed && <XCircle size={13} className="text-critical shrink-0" />}
      </button>
      {open && (
        <div className="border-t border-line px-3 py-2.5 space-y-2 max-h-80 overflow-y-auto">
          {input && (
            <div>
              <div className="text-[10px] font-mono uppercase tracking-wider text-ink-dim mb-1">Input</div>
              <pre className="font-mono text-[11px] text-ink-dim whitespace-pre-wrap break-all bg-bg rounded p-2 border border-line">
                {JSON.stringify(input, null, 2)?.slice(0, 3000)}
              </pre>
            </div>
          )}
          {(output || failed) && (
            <div>
              <div className="text-[10px] font-mono uppercase tracking-wider text-ink-dim mb-1">Output</div>
              <pre className="font-mono text-[11px] whitespace-pre-wrap break-all bg-bg rounded p-2 border border-line text-ink">
                {(failed ? String(part.errorText) : JSON.stringify(output, null, 2))?.slice(0, 6000)}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function MessageView({ message }: { message: UIMessage }) {
  const isUser = message.role === "user";
  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div className={`max-w-[85%] space-y-2 ${isUser ? "" : "w-full"}`}>
        {isUser ? (
          <div className="rounded-lg bg-neon-dim border border-neon/25 px-4 py-2.5 text-sm whitespace-pre-wrap">
            {message.parts
              .filter((p) => p.type === "text")
              .map((p) => ("text" in p ? p.text : ""))
              .join("")}
          </div>
        ) : (
          <div className="space-y-2">
            {message.parts.map((part, i) => {
              if (part.type === "text" && "text" in part && part.text.trim()) {
                return (
                  <div key={i} className="rounded-lg bg-bg-elev border border-line px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap">
                    {part.text}
                  </div>
                );
              }
              if (part.type.startsWith("tool-")) {
                return <ToolCallCard key={i} part={part as unknown as Record<string, unknown>} />;
              }
              return null;
            })}
          </div>
        )}
      </div>
    </div>
  );
}

const SUGGESTIONS = [
  "Lance un recon complet de la cible principale et mappe la surface d'attaque",
  "Fuzz les chemins sensibles (.git, .env, swagger, actuator...)",
  "Analyse les fichiers JS à la recherche de secrets et d'endpoints cachés",
  "Teste XSS et SQLi sur tous les paramètres découverts",
  "Rédige le rapport HackerOne complet pour les findings confirmés",
];

export default function Hunt() {
  const { scanId } = useParams<{ scanId: string }>();
  const scan = useScan(scanId);
  const [programId, setProgramId] = useState<string | null>(null);
  const program = useProgram(programId ?? "");
  const findings = useFindings({ scanId });
  const [input, setInput] = useState("");
  const [autoResumed, setAutoResumed] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout>>(null);

  const transportRef = useRef<DefaultChatTransport<UIMessage> | null>(null);
  if (!transportRef.current) {
    transportRef.current = new DefaultChatTransport({
      api: "/api/agent/messages",
      body: () => ({ scanId }),
      headers: () => {
        const token = authClient.managedAuth.getToken();
        return token ? { Authorization: `Bearer ${token}` } : {};
      },
    });
  }

  const { messages, sendMessage, status, stop, error } = useChat({
    transport: transportRef.current,
  });

  const streaming = status === "streaming" || status === "submitted";

  // Détecte un scan interrompu : erreur réseau OU flux terminé sans aucune réponse texte.
  const lastAssistant = [...messages].reverse().find((m) => m.role === "assistant");
  const lastHasText = !!lastAssistant?.parts?.some(
    (p) => p.type === "text" && "text" in p && (p.text ?? "").trim().length > 0,
  );
  const stalled =
    !streaming &&
    messages.length > 0 &&
    messages[messages.length - 1]?.role === "assistant" &&
    !lastHasText;

  useEffect(() => {
    if (scan.data?.programId) setProgramId(scan.data.programId);
  }, [scan.data?.programId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, status]);

  // Persist conversation after each completed turn
  useEffect(() => {
    if (status !== "ready" || !messages.length) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      client.scans.saveMessages({ id: scanId, messages: messages as unknown[] }).catch(() => {});
    }, 800);
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
  }, [status, messages, scanId]);

  function send(text: string) {
    if (!text.trim() || streaming) return;
    sendMessage({ text });
    setInput("");
  }

  // Reprise automatique : si le scan est interrompu (flux coupé / timeout proxy),
  // on relance UNE fois l'agent pour qu'il produise un bilan au lieu de rester muet.
  useEffect(() => {
    if (autoResumed || streaming) return;
    if (!(stalled || error)) return;
    setAutoResumed(true);
    const t = setTimeout(() => {
      sendMessage({
        text: "Le scan a été interrompu par une coupure réseau. Sans refaire de scan, appelle list_findings et donne-moi un bilan écrit complet de ce qui a été testé et trouvé jusqu'ici.",
      });
    }, 1200);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stalled, error, autoResumed, streaming]);

  const scopeStr = program.data?.scope.join(", ") ?? "";

  return (
    <AppLayout>
      <div className="flex h-full">
        {/* Chat column */}
        <div className="flex-1 flex flex-col min-w-0 h-[calc(100vh)]">
          {/* Header */}
          <div className="border-b border-line bg-bg-elev px-5 py-3 flex items-center gap-3 flex-wrap">
            <Radar size={16} className={`text-neon ${streaming ? "pulse-dot" : ""}`} />
            <div className="min-w-0">
              <div className="font-semibold text-sm truncate">{scan.data?.title ?? "Chasse"}</div>
              <div className="text-[11px] font-mono text-ink-dim truncate">
                {program.data ? `scope: ${scopeStr}` : "…"}
              </div>
            </div>
            {streaming && (
              <button
                onClick={stop}
                className="ml-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-critical/40 text-critical text-[11px] font-mono uppercase tracking-wider hover:bg-critical/10 transition"
              >
                <Square size={11} /> Stop
              </button>
            )}
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto px-5 py-6 space-y-5">
            {messages.length === 0 && (
              <div className="max-w-xl mx-auto mt-8">
                <div className="rounded-xl border border-line bg-bg-elev p-6 text-center">
                  <div className="w-12 h-12 rounded-xl bg-neon-dim border border-neon/25 flex items-center justify-center mx-auto mb-4">
                    <Bug size={22} className="text-neon" />
                  </div>
                  <h2 className="font-semibold text-lg">Prêt à chasser{program.data ? ` sur ${program.data.name}` : ""}</h2>
                  <p className="text-ink-dim text-sm mt-2 leading-relaxed">
                    Donne un objectif à l'agent — recon complet, test d'un endpoint précis, ou chasse libre.
                    Il naviguera, exécutera ses outils et documentera chaque vuln trouvée.
                  </p>
                  <div className="mt-5 space-y-2 text-left">
                    {SUGGESTIONS.map((s) => (
                      <button
                        key={s}
                        onClick={() => send(s)}
                        className="w-full text-left px-3.5 py-2.5 rounded-md border border-line bg-bg-inset text-xs text-ink-dim hover:border-neon/40 hover:text-ink transition font-mono"
                      >
                        λ {s}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
            {messages.map((m) => (
              <MessageView key={m.id} message={m} />
            ))}
            {streaming && (
              <div className="flex items-center gap-2 text-ai text-xs font-mono">
                <Loader2 size={13} className="animate-spin" /> l'agent travaille…
              </div>
            )}
            {/* Le scan s'est arrêté sans réponse visible (erreur ou flux coupé) */}
            {(stalled || error) && (
              <div className="rounded-lg border border-medium/40 bg-medium/10 px-4 py-3.5">
                <div className="flex items-center gap-2 text-medium font-mono text-xs uppercase tracking-wider font-semibold">
                  <ShieldAlert size={14} /> Scan interrompu
                </div>
                <p className="text-sm text-ink-dim mt-1.5 leading-relaxed">
                  {error ? `Erreur : ${friendlyError(error.message)}. ` : "L'agent s'est arrêté sans produire de réponse finale. "}
                  {autoResumed
                    ? "Reprise automatique en cours pour générer le bilan…"
                    : "Les découvertes déjà enregistrées sont sauvegardées dans la colonne Findings."}
                </p>
                <button
                  onClick={() => send("Résume ce que tu as trouvé jusqu'ici et conclus — appelle list_findings si besoin, puis donne-moi un bilan complet.")}
                  className="mt-2.5 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-neon text-black text-[11px] font-mono font-semibold uppercase tracking-wider hover:brightness-110 transition"
                >
                  <Send size={12} /> Récupérer le bilan
                </button>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Input */}
          <div className="border-t border-line bg-bg-elev p-4">
            <div className="flex gap-2.5 items-end">
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    send(input);
                  }
                }}
                rows={2}
                placeholder="Objectif de la chasse… (Entrée pour envoyer, Shift+Entrée pour saut de ligne)"
                className="flex-1 bg-bg-inset border border-line rounded-md px-3.5 py-2.5 text-sm outline-none focus:border-neon/50 transition placeholder:text-ink-dim/60 resize-none"
              />
              <button
                onClick={() => send(input)}
                disabled={streaming || !input.trim()}
                className="h-10 w-10 rounded-md bg-neon text-black flex items-center justify-center hover:brightness-110 transition disabled:opacity-40"
              >
                <Send size={16} />
              </button>
            </div>
          </div>
        </div>

        {/* Findings sidebar */}
        <aside className="w-[300px] shrink-0 border-l border-line bg-bg-elev flex flex-col h-[calc(100vh)]">
          <div className="px-4 py-3 border-b border-line flex items-center gap-2">
            <ShieldAlert size={15} className="text-high" />
            <span className="font-semibold text-sm">Findings</span>
            <span className="ml-auto font-mono text-xs text-ink-dim">{findings.data?.length ?? 0}</span>
          </div>
          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {findings.isLoading ? (
              <div className="font-mono text-xs text-neon terminal-caret px-1">chargement</div>
            ) : !findings.data?.length ? (
              <p className="text-xs text-ink-dim px-1 leading-relaxed">
                Les vulnérabilités découvertes pendant cette session apparaîtront ici en temps réel.
              </p>
            ) : (
              findings.data.map((f) => (
                <Link key={f.id} href="/findings" className="block rounded-md border border-line bg-bg-inset p-3 hover:border-neon/30 transition">
                  <div className="flex items-center gap-2 mb-1.5">
                    <SeverityBadge severity={f.severity} />
                    <span className="text-[10px] font-mono text-ink-dim uppercase">{f.category}</span>
                  </div>
                  <div className="text-xs font-medium leading-snug">{f.title}</div>
                  {f.url && <div className="text-[10px] font-mono text-ink-dim mt-1 truncate">{f.url}</div>}
                </Link>
              ))
            )}
          </div>
        </aside>
      </div>
    </AppLayout>
  );
}
