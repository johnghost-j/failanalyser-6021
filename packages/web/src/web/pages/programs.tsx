import { useState } from "react";
import { Link, useLocation } from "wouter";
import { Plus, FolderKanban, Globe, ShieldAlert, Radar, Trash2, X } from "lucide-react";
import { AppLayout, EmptyState } from "../components/layout";
import { usePrograms, useCreateProgram, useDeleteProgram, useCreateScan } from "../queries/data";

function NewProgramModal({ onClose }: { onClose: () => void }) {
  const create = useCreateProgram();
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [platform, setPlatform] = useState("hackerone");
  const [scopeText, setScopeText] = useState("");
  const [oosText, setOosText] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const scope = scopeText.split("\n").map((s) => s.trim()).filter(Boolean);
    if (!scope.length) {
      setError("Le scope doit contenir au moins un domaine autorisé.");
      return;
    }
    try {
      await create.mutateAsync({
        name,
        url: url || undefined,
        platform,
        scope,
        outOfScope: oosText.split("\n").map((s) => s.trim()).filter(Boolean),
      });
      onClose();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="w-full max-w-lg rounded-xl border border-line bg-bg-elev p-6 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5">
          <h2 className="font-semibold text-lg">Nouveau programme</h2>
          <button onClick={onClose} className="text-ink-dim hover:text-ink"><X size={18} /></button>
        </div>
        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="text-xs font-mono text-ink-dim uppercase tracking-wider">Nom du programme</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              placeholder="Acme Corp — HackerOne"
              className="mt-1.5 w-full bg-bg-inset border border-line rounded-md py-2.5 px-3 text-sm outline-none focus:border-neon/50 transition placeholder:text-ink-dim/60"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-mono text-ink-dim uppercase tracking-wider">Plateforme</label>
              <select
                value={platform}
                onChange={(e) => setPlatform(e.target.value)}
                className="mt-1.5 w-full bg-bg-inset border border-line rounded-md py-2.5 px-3 text-sm outline-none focus:border-neon/50"
              >
                <option value="hackerone">HackerOne</option>
                <option value="intigriti">Intigriti</option>
                <option value="bugcrowd">Bugcrowd</option>
                <option value="yeswehack">YesWeHack</option>
                <option value="other">Autre / privé</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-mono text-ink-dim uppercase tracking-wider">URL du programme</label>
              <input
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://hackerone.com/acme"
                className="mt-1.5 w-full bg-bg-inset border border-line rounded-md py-2.5 px-3 text-sm outline-none focus:border-neon/50 transition placeholder:text-ink-dim/60"
              />
            </div>
          </div>
          <div>
            <label className="text-xs font-mono text-neon uppercase tracking-wider">Scope autorisé (1 par ligne)</label>
            <textarea
              value={scopeText}
              onChange={(e) => setScopeText(e.target.value)}
              rows={4}
              placeholder={"*.acme.com\nacme.com\napi.acme.com"}
              className="mt-1.5 w-full bg-bg-inset border border-neon/30 rounded-md py-2.5 px-3 text-sm font-mono outline-none focus:border-neon/60 transition placeholder:text-ink-dim/60"
            />
            <p className="text-[11px] text-ink-dim mt-1">
              Copie exactement le scope publié par l'entreprise. L'agent refusera toute cible hors de cette liste.
            </p>
          </div>
          <div>
            <label className="text-xs font-mono text-critical uppercase tracking-wider">Hors scope (optionnel)</label>
            <textarea
              value={oosText}
              onChange={(e) => setOosText(e.target.value)}
              rows={2}
              placeholder={"status.acme.com"}
              className="mt-1.5 w-full bg-bg-inset border border-critical/30 rounded-md py-2.5 px-3 text-sm font-mono outline-none focus:border-critical/60 transition placeholder:text-ink-dim/60"
            />
          </div>
          {error && (
            <div className="text-critical text-xs font-mono bg-critical/10 border border-critical/30 rounded-md px-3 py-2">{error}</div>
          )}
          <button
            type="submit"
            disabled={create.isPending}
            className="w-full py-2.5 rounded-md bg-neon text-black font-mono text-xs font-semibold uppercase tracking-wider hover:brightness-110 transition disabled:opacity-50"
          >
            {create.isPending ? "Création..." : "Créer le programme"}
          </button>
        </form>
      </div>
    </div>
  );
}

export default function Programs() {
  const programs = usePrograms();
  const createScan = useCreateScan();
  const deleteProgram = useDeleteProgram();
  const [, navigate] = useLocation();
  const [showNew, setShowNew] = useState(false);

  async function startHunt(programId: string) {
    const scan = await createScan.mutateAsync({ programId, title: `Chasse du ${new Date().toLocaleDateString("fr-FR")}` });
    navigate(`/hunt/${scan!.id}`);
  }

  return (
    <AppLayout>
      <div className="p-8 max-w-6xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Programmes</h1>
            <p className="text-ink-dim text-sm mt-1">Tes cibles autorisées. L'agent ne sort jamais du scope.</p>
          </div>
          <button
            onClick={() => setShowNew(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-neon text-black font-mono text-xs font-semibold uppercase tracking-wider hover:brightness-110 transition"
          >
            <Plus size={15} /> Nouveau programme
          </button>
        </div>

        {programs.isLoading ? (
          <div className="font-mono text-neon text-sm terminal-caret">chargement des programmes</div>
        ) : !programs.data?.length ? (
          <EmptyState
            icon={FolderKanban}
            title="Aucun programme"
            hint="Ajoute un programme de bug bounty avec son scope autorisé pour commencer à chasser légalement."
            action={
              <button
                onClick={() => setShowNew(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-neon text-black font-mono text-xs font-semibold uppercase tracking-wider"
              >
                <Plus size={15} /> Ajouter un programme
              </button>
            }
          />
        ) : (
          <div className="grid md:grid-cols-2 gap-4">
            {programs.data.map((p) => (
              <div key={p.id} className="rounded-lg border border-line bg-bg-elev p-5 hover:border-neon/30 transition-colors group">
                <div className="flex items-start justify-between">
                  <Link href={`/programs/${p.id}`} className="flex-1 min-w-0">
                    <h3 className="font-semibold truncate group-hover:text-neon transition-colors">{p.name}</h3>
                    <div className="text-[11px] font-mono text-ink-dim mt-0.5 uppercase">{p.platform}</div>
                  </Link>
                  <button
                    onClick={() => confirm(`Supprimer "${p.name}" ?`) && deleteProgram.mutate({ id: p.id })}
                    className="text-ink-dim hover:text-critical transition-colors p-1"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {p.scope.slice(0, 3).map((s) => (
                    <span key={s} className="px-2 py-0.5 rounded bg-bg-inset border border-line text-[11px] font-mono text-ink-dim">
                      {s}
                    </span>
                  ))}
                  {p.scope.length > 3 && (
                    <span className="px-2 py-0.5 text-[11px] font-mono text-ink-dim">+{p.scope.length - 3}</span>
                  )}
                </div>
                <div className="mt-4 flex items-center justify-between">
                  <div className="flex items-center gap-4 text-xs text-ink-dim">
                    <span className="flex items-center gap-1.5"><ShieldAlert size={13} className="text-high" /> {p.findingsCount} vulns</span>
                    <span className="flex items-center gap-1.5"><Globe size={13} /> {p.scansCount} chasses</span>
                  </div>
                  <button
                    onClick={() => startHunt(p.id)}
                    disabled={createScan.isPending}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-neon-dim border border-neon/30 text-neon text-[11px] font-mono uppercase tracking-wider hover:bg-neon/20 transition disabled:opacity-50"
                  >
                    <Radar size={12} /> Chasser
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      {showNew && <NewProgramModal onClose={() => setShowNew(false)} />}
    </AppLayout>
  );
}
