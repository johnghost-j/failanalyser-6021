import { useParams, Link } from "wouter";
import { useMemo, useState } from "react";
import { marked } from "marked";
import { ArrowLeft, Copy, Check, Pencil, Save, FileText } from "lucide-react";
import { AppLayout, EmptyState } from "../components/layout";
import { useReport, useUpdateReport } from "../queries/data";

export default function ReportDetail() {
  const { id } = useParams<{ id: string }>();
  const report = useReport(id);
  const update = useUpdateReport();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [copied, setCopied] = useState(false);

  const html = useMemo(() => {
    const md = editing ? draft : report.data?.markdown ?? "";
    return marked.parse(md, { async: false }) as string;
  }, [report.data?.markdown, editing, draft]);

  if (report.isLoading) {
    return (
      <AppLayout>
        <div className="p-8 font-mono text-neon text-sm terminal-caret">chargement</div>
      </AppLayout>
    );
  }
  if (!report.data) {
    return (
      <AppLayout>
        <EmptyState icon={FileText} title="Rapport introuvable" hint="Il a peut-être été supprimé." />
      </AppLayout>
    );
  }
  const r = report.data;

  async function copy() {
    await navigator.clipboard.writeText(r!.markdown);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function save() {
    await update.mutateAsync({ id: r!.id, markdown: draft });
    setEditing(false);
  }

  return (
    <AppLayout>
      <div className="p-8 max-w-4xl mx-auto">
        <Link href="/reports" className="inline-flex items-center gap-1.5 text-xs font-mono text-ink-dim hover:text-neon transition mb-6">
          <ArrowLeft size={13} /> tous les rapports
        </Link>

        <div className="flex items-start justify-between gap-4 flex-wrap mb-6">
          <div>
            <h1 className="text-xl font-bold tracking-tight">{r.title}</h1>
            <div className="flex items-center gap-3 mt-2 text-xs font-mono text-ink-dim">
              {r.cvssScore && <span className="text-high">CVSS {r.cvssScore}</span>}
              {r.cvssVector && <span className="truncate max-w-md">{r.cvssVector}</span>}
              <span>{new Date(r.createdAt).toLocaleString("fr-FR")}</span>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={copy}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-neon/40 text-neon text-xs font-mono uppercase tracking-wider hover:bg-neon-dim transition"
            >
              {copied ? <Check size={13} /> : <Copy size={13} />}
              {copied ? "Copié !" : "Copier Markdown"}
            </button>
            {editing ? (
              <button
                onClick={save}
                disabled={update.isPending}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-neon text-black text-xs font-mono font-semibold uppercase tracking-wider hover:brightness-110 transition disabled:opacity-50"
              >
                <Save size={13} /> Sauvegarder
              </button>
            ) : (
              <button
                onClick={() => { setDraft(r.markdown); setEditing(true); }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-line text-ink-dim text-xs font-mono uppercase tracking-wider hover:border-neon/40 hover:text-neon transition"
              >
                <Pencil size={13} /> Éditer
              </button>
            )}
          </div>
        </div>

        {editing ? (
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={28}
            className="w-full bg-bg-inset border border-line rounded-lg p-5 font-mono text-sm outline-none focus:border-neon/50 leading-relaxed"
          />
        ) : (
          <div
            className="rounded-lg border border-line bg-bg-elev p-7 md-body text-sm"
            dangerouslySetInnerHTML={{ __html: html }}
          />
        )}

        <div className="mt-6 rounded-lg border border-neon/20 bg-neon-dim/40 p-4 text-xs text-ink-dim leading-relaxed">
          <span className="text-neon font-semibold">Avant d'envoyer :</span> vérifie que chaque étape de reproduction
          est exacte, retire toute donnée sensible capturée pendant le test, et soumets via la plateforme du programme
          (HackerOne, Intigriti...). Ne contacte jamais l'entreprise hors du canal officiel.
        </div>
      </div>
    </AppLayout>
  );
}
