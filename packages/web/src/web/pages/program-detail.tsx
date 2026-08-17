import { useParams, useLocation, Link } from "wouter";
import { Radar, ShieldCheck, ShieldAlert, Clock, ExternalLink, ChevronRight } from "lucide-react";
import { AppLayout, EmptyState, SeverityBadge, StatusDot } from "../components/layout";
import { useProgram, useScans, useFindings, useCreateScan } from "../queries/data";

export default function ProgramDetail() {
  const { id } = useParams<{ id: string }>();
  const program = useProgram(id);
  const scans = useScans(id);
  const findings = useFindings({ programId: id });
  const createScan = useCreateScan();
  const [, navigate] = useLocation();

  if (program.isLoading) {
    return (
      <AppLayout>
        <div className="p-8 font-mono text-neon text-sm terminal-caret">chargement</div>
      </AppLayout>
    );
  }
  if (!program.data) {
    return (
      <AppLayout>
        <EmptyState icon={ShieldAlert} title="Programme introuvable" hint="Il a peut-être été supprimé." />
      </AppLayout>
    );
  }
  const p = program.data;

  async function startHunt() {
    const scan = await createScan.mutateAsync({ programId: p!.id, title: `Chasse du ${new Date().toLocaleDateString("fr-FR")}` });
    navigate(`/hunt/${scan!.id}`);
  }

  return (
    <AppLayout>
      <div className="p-8 max-w-6xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <div className="text-[11px] font-mono text-ink-dim uppercase tracking-widest">{p.platform}</div>
            <h1 className="text-2xl font-bold tracking-tight mt-1">{p.name}</h1>
            {p.url && (
              <a href={p.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-neon hover:underline mt-1 font-mono">
                {p.url} <ExternalLink size={11} />
              </a>
            )}
          </div>
          <button
            onClick={startHunt}
            disabled={createScan.isPending}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-neon text-black font-mono text-xs font-semibold uppercase tracking-wider hover:brightness-110 transition disabled:opacity-50"
          >
            <Radar size={15} /> Nouvelle chasse
          </button>
        </div>

        {/* Scope */}
        <div className="grid md:grid-cols-2 gap-4">
          <div className="rounded-lg border border-neon/25 bg-bg-elev p-5">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-neon mb-3">
              <ShieldCheck size={15} /> Scope autorisé
            </h3>
            <div className="space-y-1.5">
              {p.scope.map((s) => (
                <div key={s} className="font-mono text-xs text-ink bg-bg-inset border border-line rounded px-2.5 py-1.5">{s}</div>
              ))}
            </div>
          </div>
          <div className="rounded-lg border border-critical/25 bg-bg-elev p-5">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-critical mb-3">
              <ShieldAlert size={15} /> Hors scope
            </h3>
            {p.outOfScope?.length ? (
              <div className="space-y-1.5">
                {p.outOfScope.map((s) => (
                  <div key={s} className="font-mono text-xs text-ink bg-bg-inset border border-line rounded px-2.5 py-1.5">{s}</div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-ink-dim">Aucune exclusion déclarée.</p>
            )}
          </div>
        </div>

        {/* Sessions */}
        <div>
          <h2 className="font-semibold mb-3">Sessions de chasse</h2>
          {scans.isLoading ? (
            <div className="font-mono text-neon text-sm terminal-caret">chargement</div>
          ) : !scans.data?.length ? (
            <div className="rounded-lg border border-line bg-bg-elev p-6 text-sm text-ink-dim">
              Aucune session. Lance ta première chasse — l'agent fera recon, scan et tests, puis documentera les vulns.
            </div>
          ) : (
            <div className="rounded-lg border border-line bg-bg-elev divide-y divide-line overflow-hidden">
              {scans.data.map((s) => (
                <Link key={s.id} href={`/hunt/${s.id}`} className="flex items-center gap-4 px-5 py-3.5 hover:bg-white/[0.03] transition-colors">
                  <StatusDot status={s.status} />
                  <span className="flex-1 font-medium text-sm truncate">{s.title}</span>
                  <span className="text-xs font-mono text-ink-dim flex items-center gap-1.5">
                    <Clock size={12} /> {new Date(s.createdAt).toLocaleString("fr-FR")}
                  </span>
                  <ChevronRight size={15} className="text-ink-dim" />
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Findings */}
        <div>
          <h2 className="font-semibold mb-3">Vulnérabilités trouvées ({findings.data?.length ?? 0})</h2>
          {findings.isLoading ? (
            <div className="font-mono text-neon text-sm terminal-caret">chargement</div>
          ) : !findings.data?.length ? (
            <div className="rounded-lg border border-line bg-bg-elev p-6 text-sm text-ink-dim">
              Rien pour l'instant. L'agent enregistrera ici chaque vuln trouvée pendant une chasse.
            </div>
          ) : (
            <div className="rounded-lg border border-line bg-bg-elev divide-y divide-line overflow-hidden">
              {findings.data.map((f) => (
                <div key={f.id} className="flex items-center gap-4 px-5 py-3.5">
                  <SeverityBadge severity={f.severity} />
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-sm truncate">{f.title}</div>
                    {f.url && <div className="text-[11px] font-mono text-ink-dim truncate">{f.url}</div>}
                  </div>
                  <StatusDot status={f.status} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
