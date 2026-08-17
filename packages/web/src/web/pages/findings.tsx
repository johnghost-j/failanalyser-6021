import { useState } from "react";
import { Link } from "wouter";
import { ShieldAlert, Trash2, ChevronDown, ChevronRight, FileText, ExternalLink } from "lucide-react";
import { AppLayout, EmptyState, SeverityBadge, StatusDot } from "../components/layout";
import { useFindings, useUpdateFindingStatus, useDeleteFinding, usePrograms, useReportsForFinding } from "../queries/data";

const STATUSES = ["new", "confirmed", "reported", "resolved", "false-positive"] as const;

function FindingCard({ f }: { f: { id: string; title: string; severity: string; category: string; url: string | null; description: string | null; evidence: string | null; status: string; createdAt: Date } }) {
  const [open, setOpen] = useState(false);
  const updateStatus = useUpdateFindingStatus();
  const remove = useDeleteFinding();
  const reports = useReportsForFinding(open ? f.id : "");

  return (
    <div className="rounded-lg border border-line bg-bg-elev overflow-hidden">
      <button onClick={() => setOpen(!open)} className="w-full flex items-center gap-3 px-5 py-3.5 text-left hover:bg-white/[0.02] transition">
        {open ? <ChevronDown size={14} className="text-ink-dim shrink-0" /> : <ChevronRight size={14} className="text-ink-dim shrink-0" />}
        <SeverityBadge severity={f.severity} />
        <div className="flex-1 min-w-0">
          <div className="font-medium text-sm truncate">{f.title}</div>
          {f.url && <div className="text-[11px] font-mono text-ink-dim truncate">{f.url}</div>}
        </div>
        <span className="text-[10px] font-mono text-ink-dim uppercase shrink-0">{f.category}</span>
      </button>
      {open && (
        <div className="border-t border-line px-5 py-4 space-y-4">
          {f.description && (
            <div>
              <div className="text-[10px] font-mono uppercase tracking-wider text-ink-dim mb-1.5">Description</div>
              <p className="text-sm leading-relaxed text-ink/90 whitespace-pre-wrap">{f.description}</p>
            </div>
          )}
          {f.evidence && (
            <div>
              <div className="text-[10px] font-mono uppercase tracking-wider text-ink-dim mb-1.5">Preuve / PoC</div>
              <pre className="font-mono text-xs bg-bg-inset border border-line rounded-md p-3 overflow-x-auto whitespace-pre-wrap break-all text-neon/90">
                {f.evidence}
              </pre>
            </div>
          )}
          {reports.data && reports.data.length > 0 && (
            <div>
              <div className="text-[10px] font-mono uppercase tracking-wider text-ink-dim mb-1.5">Rapports</div>
              <div className="space-y-1.5">
                {reports.data.map((r) => (
                  <Link key={r.id} href={`/reports/${r.id}`} className="flex items-center gap-2 text-sm text-ai hover:underline">
                    <FileText size={13} /> {r.title}
                    {r.cvssScore && <span className="text-[10px] font-mono text-ink-dim">CVSS {r.cvssScore}</span>}
                  </Link>
                ))}
              </div>
            </div>
          )}
          <div className="flex items-center gap-3 pt-1 flex-wrap">
            <select
              value={f.status}
              onChange={(e) => updateStatus.mutate({ id: f.id, status: e.target.value as (typeof STATUSES)[number] })}
              className="bg-bg-inset border border-line rounded-md px-2.5 py-1.5 text-xs font-mono outline-none focus:border-neon/50"
            >
              {STATUSES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <StatusDot status={f.status} />
            <button
              onClick={() => confirm("Supprimer ce finding ?") && remove.mutate({ id: f.id })}
              className="ml-auto inline-flex items-center gap-1.5 text-xs text-ink-dim hover:text-critical transition"
            >
              <Trash2 size={13} /> Supprimer
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function Findings() {
  const findings = useFindings();
  const programs = usePrograms();
  const [sevFilter, setSevFilter] = useState<string>("all");
  const [progFilter, setProgFilter] = useState<string>("all");

  const filtered = (findings.data ?? []).filter(
    (f) => (sevFilter === "all" || f.severity === sevFilter) && (progFilter === "all" || f.programId === progFilter),
  );
  const order = ["critical", "high", "medium", "low", "info"];
  filtered.sort((a, b) => order.indexOf(a.severity) - order.indexOf(b.severity));

  const counts = Object.fromEntries(order.map((s) => [s, (findings.data ?? []).filter((f) => f.severity === s).length]));

  return (
    <AppLayout>
      <div className="p-8 max-w-5xl mx-auto">
        <h1 className="text-2xl font-bold tracking-tight">Vulnérabilités</h1>
        <p className="text-ink-dim text-sm mt-1 mb-6">Tout ce que l'agent a trouvé, toutes chasses confondues.</p>

        {/* Severity summary */}
        <div className="grid grid-cols-5 gap-2.5 mb-6">
          {order.map((s) => (
            <button
              key={s}
              onClick={() => setSevFilter(sevFilter === s ? "all" : s)}
              className={`rounded-lg border p-3 text-center transition ${
                sevFilter === s ? "border-neon/50 bg-neon-dim" : "border-line bg-bg-elev hover:border-ink-dim/40"
              }`}
            >
              <div className={`font-mono text-xl font-semibold sev-${s}`}>{counts[s]}</div>
              <div className="text-[10px] font-mono uppercase tracking-wider text-ink-dim mt-0.5">{s}</div>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3 mb-4">
          <select
            value={progFilter}
            onChange={(e) => setProgFilter(e.target.value)}
            className="bg-bg-inset border border-line rounded-md px-3 py-2 text-xs font-mono outline-none focus:border-neon/50"
          >
            <option value="all">Tous les programmes</option>
            {programs.data?.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
          {(sevFilter !== "all" || progFilter !== "all") && (
            <button onClick={() => { setSevFilter("all"); setProgFilter("all"); }} className="text-xs text-neon hover:underline font-mono">
              réinitialiser
            </button>
          )}
        </div>

        {findings.isLoading ? (
          <div className="font-mono text-neon text-sm terminal-caret">chargement</div>
        ) : !filtered.length ? (
          <EmptyState
            icon={ShieldAlert}
            title="Aucune vulnérabilité"
            hint="Lance une chasse depuis un programme — l'agent enregistrera ici chaque faille découverte."
            action={
              <Link href="/programs" className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-neon text-black font-mono text-xs font-semibold uppercase tracking-wider">
                <ExternalLink size={14} /> Voir les programmes
              </Link>
            }
          />
        ) : (
          <div className="space-y-2.5">
            {filtered.map((f) => (
              <FindingCard key={f.id} f={f} />
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
