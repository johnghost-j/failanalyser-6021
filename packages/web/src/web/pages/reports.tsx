import { Link } from "wouter";
import { FileText, ChevronRight, Clock } from "lucide-react";
import { AppLayout, EmptyState } from "../components/layout";
import { useReports } from "../queries/data";

export default function Reports() {
  const reports = useReports();

  return (
    <AppLayout>
      <div className="p-8 max-w-5xl mx-auto">
        <h1 className="text-2xl font-bold tracking-tight">Rapports de divulgation</h1>
        <p className="text-ink-dim text-sm mt-1 mb-8">
          Rédigés par l'agent au format HackerOne — prêts à copier-coller vers l'entreprise.
        </p>

        {reports.isLoading ? (
          <div className="font-mono text-neon text-sm terminal-caret">chargement</div>
        ) : !reports.data?.length ? (
          <EmptyState
            icon={FileText}
            title="Aucun rapport"
            hint="Quand l'agent confirme une vulnérabilité, il génère un rapport complet : CVSS, repro steps, PoC, impact, remédiation."
          />
        ) : (
          <div className="rounded-lg border border-line bg-bg-elev divide-y divide-line overflow-hidden">
            {reports.data.map((r) => (
              <Link key={r.id} href={`/reports/${r.id}`} className="flex items-center gap-4 px-5 py-4 hover:bg-white/[0.03] transition-colors">
                <div className="w-9 h-9 rounded-md bg-ai/15 border border-ai/30 flex items-center justify-center shrink-0">
                  <FileText size={16} className="text-ai" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-sm truncate">{r.title}</div>
                  <div className="text-[11px] font-mono text-ink-dim flex items-center gap-1.5 mt-0.5">
                    <Clock size={11} /> {new Date(r.createdAt).toLocaleString("fr-FR")}
                  </div>
                </div>
                {r.cvssScore && (
                  <span className={`font-mono text-xs px-2 py-1 rounded border ${
                    Number(r.cvssScore) >= 9 ? "text-critical border-critical/40 bg-critical/10"
                    : Number(r.cvssScore) >= 7 ? "text-high border-high/40 bg-high/10"
                    : Number(r.cvssScore) >= 4 ? "text-medium border-medium/40 bg-medium/10"
                    : "text-low border-low/40 bg-low/10"
                  }`}>
                    CVSS {r.cvssScore}
                  </span>
                )}
                <ChevronRight size={15} className="text-ink-dim" />
              </Link>
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
