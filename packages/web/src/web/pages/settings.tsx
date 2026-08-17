import { useState } from "react";
import { KeyRound, Cpu, Check, Trash2, Eye, EyeOff, Zap, Server } from "lucide-react";
import { AppLayout } from "../components/layout";
import {
  useSettings,
  useSetReplicateKey,
  useClearReplicateKey,
  useSetModelProvider,
} from "../queries/data";

function ProviderCard({
  active,
  disabled,
  icon: Icon,
  title,
  desc,
  badge,
  onSelect,
}: {
  active: boolean;
  disabled?: boolean;
  icon: React.ElementType;
  title: string;
  desc: string;
  badge?: string;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onSelect}
      className={`w-full text-left rounded-xl border p-4 transition-all ${
        active
          ? "border-neon/60 bg-neon-dim/40 shadow-[0_0_24px_-8px_var(--color-neon)]"
          : "border-line bg-bg-elev hover:border-line/80 hover:bg-white/[0.02]"
      } ${disabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            className={`w-9 h-9 rounded-md flex items-center justify-center border ${
              active ? "bg-neon/15 border-neon/40 text-neon" : "bg-bg-inset border-line text-ink-dim"
            }`}
          >
            <Icon size={16} />
          </div>
          <div>
            <div className="text-sm font-semibold flex items-center gap-2">
              {title}
              {badge && (
                <span className="text-[9px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded bg-ai/15 text-ai border border-ai/30">
                  {badge}
                </span>
              )}
            </div>
            <div className="text-xs text-ink-dim mt-0.5 leading-relaxed">{desc}</div>
          </div>
        </div>
        <div
          className={`w-4 h-4 mt-1 rounded-full border-2 flex items-center justify-center shrink-0 ${
            active ? "border-neon bg-neon" : "border-line"
          }`}
        >
          {active && <Check size={10} className="text-bg" strokeWidth={4} />}
        </div>
      </div>
    </button>
  );
}

function SettingsInner() {
  const { data: settings, isLoading } = useSettings();
  const setKey = useSetReplicateKey();
  const clearKey = useClearReplicateKey();
  const setProvider = useSetModelProvider();

  const [apiKey, setApiKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const provider = settings?.modelProvider ?? "platform";
  const hasKey = settings?.hasReplicateKey ?? false;

  async function saveKey(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaved(false);
    try {
      await setKey.mutateAsync({ apiKey: apiKey.trim() });
      // Quand on ajoute une clé, on bascule automatiquement sur Replicate.
      await setProvider.mutateAsync({ provider: "replicate" });
      setApiKey("");
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function removeKey() {
    await clearKey.mutateAsync();
  }

  function selectProvider(p: "platform" | "replicate") {
    if (p === "replicate" && !hasKey) return;
    setProvider.mutate({ provider: p });
  }

  return (
    <div className="max-w-2xl mx-auto px-6 py-10">
      <h1 className="text-2xl font-semibold tracking-tight">Réglages</h1>
      <p className="text-sm text-ink-dim mt-1">Choisis le moteur IA qui pilote tes hunts.</p>

      {/* --- Sélecteur de provider --- */}
      <section className="mt-8">
        <h2 className="text-xs font-mono text-ink-dim uppercase tracking-wider mb-3 flex items-center gap-2">
          <Cpu size={13} /> Moteur du modèle
        </h2>
        {isLoading ? (
          <div className="text-sm text-ink-dim">Chargement…</div>
        ) : (
          <div className="space-y-3">
            <ProviderCard
              active={provider === "platform"}
              icon={Server}
              title="Runable Gateway"
              badge="Défaut"
              desc="Claude Sonnet 4.6 via la gateway managée. Aucune clé requise, recommandé pour le raisonnement + tool-use."
              onSelect={() => selectProvider("platform")}
            />
            <ProviderCard
              active={provider === "replicate"}
              disabled={!hasKey}
              icon={Zap}
              title="Replicate"
              badge={hasKey ? "Ta clé" : "Clé requise"}
              desc={
                hasKey
                  ? "Llama 3.1 405B via ta propre clé Replicate — facturé sur ton compte Replicate."
                  : "Ajoute ta clé API Replicate ci-dessous pour activer ce moteur."
              }
              onSelect={() => selectProvider("replicate")}
            />
            {provider === "replicate" && (
              <p className="text-[11px] text-ink-dim/80 font-mono pl-1">
                ⚠ Si ta clé Replicate est supprimée ou invalide, l'agent retombe automatiquement sur
                Runable Gateway.
              </p>
            )}
          </div>
        )}
      </section>

      {/* --- Clé API Replicate --- */}
      <section className="mt-10">
        <h2 className="text-xs font-mono text-ink-dim uppercase tracking-wider mb-3 flex items-center gap-2">
          <KeyRound size={13} /> Clé API Replicate
        </h2>
        <div className="rounded-xl border border-line bg-bg-elev p-5">
          {hasKey ? (
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-md bg-neon/10 border border-neon/30 flex items-center justify-center text-neon shrink-0">
                  <Check size={14} />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-medium">Clé enregistrée</div>
                  <div className="text-xs text-ink-dim font-mono truncate">
                    {settings?.replicateKeyPreview ?? "•••"}
                  </div>
                </div>
              </div>
              <button
                onClick={removeKey}
                disabled={clearKey.isPending}
                className="flex items-center gap-1.5 text-xs text-critical hover:bg-critical/10 border border-critical/30 rounded-md px-3 py-1.5 transition-colors shrink-0"
              >
                <Trash2 size={13} /> Supprimer
              </button>
            </div>
          ) : (
            <form onSubmit={saveKey} className="space-y-3">
              <p className="text-xs text-ink-dim leading-relaxed">
                Récupère ta clé sur{" "}
                <span className="font-mono text-ink">replicate.com/account/api-tokens</span>. Elle est
                chiffrée (AES-256-GCM) avant stockage et n'est jamais renvoyée en clair.
              </p>
              <div className="relative">
                <input
                  type={showKey ? "text" : "password"}
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="r8_••••••••••••••••••••"
                  className="w-full bg-bg-inset border border-line rounded-md py-2.5 pl-3 pr-10 text-sm font-mono outline-none focus:border-neon/50 transition placeholder:text-ink-dim/50"
                />
                <button
                  type="button"
                  onClick={() => setShowKey(!showKey)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-dim hover:text-ink"
                >
                  {showKey ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
              {error && <p className="text-xs text-critical">{error}</p>}
              <button
                type="submit"
                disabled={setKey.isPending || apiKey.trim().length < 10}
                className="w-full bg-neon text-bg font-semibold text-sm rounded-md py-2.5 hover:brightness-110 transition disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {setKey.isPending ? "Enregistrement…" : "Enregistrer et utiliser Replicate"}
              </button>
            </form>
          )}
          {saved && (
            <p className="text-xs text-neon mt-3 flex items-center gap-1.5">
              <Check size={13} /> Clé enregistrée — Replicate est maintenant actif.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}

export default function SettingsPage() {
  return (
    <AppLayout>
      <SettingsInner />
    </AppLayout>
  );
}
