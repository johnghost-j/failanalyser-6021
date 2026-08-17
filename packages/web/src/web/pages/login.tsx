import { useState } from "react";
import { Link } from "wouter";
import { Bug, Mail, Lock, User } from "lucide-react";
import { authClient } from "../lib/auth";

export default function Login() {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (mode === "signin") {
        const res = await authClient.signIn.email({ email, password });
        if (res.error) throw new Error(res.error.message);
      } else {
        const res = await authClient.signUp.email({ email, password, name: name || email.split("@")[0]! });
        if (res.error) throw new Error(res.error.message);
      }
      window.location.href = "/programs";
    } catch (err) {
      setError((err as Error).message ?? "Échec de connexion");
    } finally {
      setLoading(false);
    }
  }

  async function google() {
    setError(null);
    const result = await authClient.managedAuth.signIn({ provider: "google" });
    if (result.error && result.error.code !== "POPUP_CLOSED") setError(result.error.message ?? "Erreur Google");
  }

  return (
    <div className="min-h-screen bg-bg bg-grid flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <Link href="/" className="flex items-center justify-center gap-2.5 mb-8">
          <div className="w-9 h-9 rounded-md bg-neon-dim border border-neon/30 flex items-center justify-center">
            <Bug size={20} className="text-neon" />
          </div>
          <span className="font-semibold text-lg tracking-tight">
            BugHunter<span className="text-neon">.ai</span>
          </span>
        </Link>

        <div className="rounded-xl border border-line bg-bg-elev p-6">
          <div className="flex rounded-md border border-line overflow-hidden mb-6">
            {(["signin", "signup"] as const).map((m) => (
              <button
                key={m}
                onClick={() => setMode(m)}
                className={`flex-1 py-2 text-xs font-mono uppercase tracking-wider transition ${
                  mode === m ? "bg-neon-dim text-neon" : "text-ink-dim hover:text-ink"
                }`}
              >
                {m === "signin" ? "Connexion" : "Inscription"}
              </button>
            ))}
          </div>

          <button
            onClick={google}
            className="w-full flex items-center justify-center gap-2.5 py-2.5 rounded-md border border-line hover:border-neon/40 hover:bg-neon-dim/40 transition text-sm font-medium mb-4"
          >
            <svg width="16" height="16" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M23.5 12.3c0-.9-.1-1.5-.3-2.2H12v4.1h6.5c-.1 1.1-.8 2.7-2.4 3.8l3.7 2.9c2.2-2 3.7-5 3.7-8.6z" />
              <path fill="#34A853" d="M12 24c3.2 0 6-1.1 7.9-2.9l-3.7-2.9c-1 .7-2.4 1.2-4.2 1.2-3.2 0-6-2.2-7-5.1l-3.9 3C3.1 21.3 7.2 24 12 24z" />
              <path fill="#FBBC05" d="M5 14.3c-.2-.7-.4-1.5-.4-2.3s.1-1.6.4-2.3l-3.9-3C.4 8.3 0 10.1 0 12s.4 3.7 1.1 5.3l3.9-3z" />
              <path fill="#EA4335" d="M12 4.7c1.8 0 3 .8 3.7 1.4l3.3-3.2C17 1.1 15.2 0 12 0 7.2 0 3.1 2.7 1.1 6.7l3.9 3c1-2.9 3.8-5 7-5z" />
            </svg>
            Continuer avec Google
          </button>

          <div className="flex items-center gap-3 my-4">
            <div className="flex-1 h-px bg-line" />
            <span className="text-[10px] font-mono text-ink-dim uppercase">ou</span>
            <div className="flex-1 h-px bg-line" />
          </div>

          <form onSubmit={submit} className="space-y-3">
            {mode === "signup" && (
              <div className="relative">
                <User size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-dim" />
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Pseudo de chasseur"
                  className="w-full bg-bg-inset border border-line rounded-md py-2.5 pl-9 pr-3 text-sm outline-none focus:border-neon/50 transition placeholder:text-ink-dim/60"
                />
              </div>
            )}
            <div className="relative">
              <Mail size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-dim" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="email@exemple.com"
                className="w-full bg-bg-inset border border-line rounded-md py-2.5 pl-9 pr-3 text-sm outline-none focus:border-neon/50 transition placeholder:text-ink-dim/60"
              />
            </div>
            <div className="relative">
              <Lock size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-dim" />
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Mot de passe (8+ caractères)"
                className="w-full bg-bg-inset border border-line rounded-md py-2.5 pl-9 pr-3 text-sm outline-none focus:border-neon/50 transition placeholder:text-ink-dim/60"
              />
            </div>

            {error && (
              <div className="text-critical text-xs font-mono bg-critical/10 border border-critical/30 rounded-md px-3 py-2">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-md bg-neon text-black font-mono text-xs font-semibold uppercase tracking-wider hover:brightness-110 transition disabled:opacity-50"
            >
              {loading ? "..." : mode === "signin" ? "Se connecter" : "Créer mon compte"}
            </button>
          </form>
        </div>

        <p className="text-center text-[11px] text-ink-dim mt-6 font-mono">
          Tests autorisés uniquement sur des cibles in-scope. λ
        </p>
      </div>
    </div>
  );
}
