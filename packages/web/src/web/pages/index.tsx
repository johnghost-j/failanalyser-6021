import { Link } from "wouter";
import { useState, useEffect } from "react";
import { Bug, ArrowRight, Terminal, Globe, ShieldCheck, FileText, Radar, Lock } from "lucide-react";
import { authClient } from "../lib/auth";

const TERMINAL_LINES = [
  { t: "λ bughunter --program acme-corp", c: "text-neon" },
  { t: "[*] Scope chargé: *.acme.com (12 domaines autorisés)", c: "text-ink-dim" },
  { t: "[1/5] RECON — crawl de https://acme.com ...", c: "text-ink" },
  { t: "      42 endpoints · 6 formulaires · 18 scripts JS", c: "text-ink-dim" },
  { t: "[2/5] Analyse JS — 3 endpoints API cachés découverts", c: "text-ink" },
  { t: "[3/5] Scan actif — test XSS/SQLi/SSRF sur /api/search", c: "text-ink" },
  { t: "[!] SQL Injection error-based confirmée (param: q)", c: "text-high" },
  { t: "[4/5] PoC validée — non-destructive, preuve capturée", c: "text-ink" },
  { t: "[5/5] Rapport généré: CVSS 8.6 — prêt pour divulgation", c: "text-neon" },
  { t: "λ finding saved → dashboard ✓", c: "text-neon" },
];

function useTypewriter() {
  const [lines, setLines] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setLines((n) => (n >= TERMINAL_LINES.length + 4 ? 0 : n + 1)), 900);
    return () => clearInterval(id);
  }, []);
  return Math.min(lines, TERMINAL_LINES.length);
}

export default function Landing() {
  const { data: session } = authClient.useSession();
  const visible = useTypewriter();

  return (
    <div className="min-h-screen bg-bg bg-grid">
      {/* Nav */}
      <header className="flex items-center justify-between px-6 lg:px-12 h-16 border-b border-line/60 backdrop-blur sticky top-0 bg-bg/80 z-10">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-md bg-neon-dim border border-neon/30 flex items-center justify-center">
            <Bug size={18} className="text-neon" />
          </div>
          <span className="font-semibold tracking-tight">
            BugHunter<span className="text-neon">.ai</span>
          </span>
        </div>
        <div className="flex items-center gap-3">
          {session ? (
            <Link
              href="/programs"
              className="px-4 py-2 rounded-md bg-neon text-black text-xs font-mono font-semibold uppercase tracking-wider hover:brightness-110 transition"
            >
              Ouvrir l'app
            </Link>
          ) : (
            <Link
              href="/login"
              className="px-4 py-2 rounded-md border border-neon/40 text-neon text-xs font-mono uppercase tracking-wider hover:bg-neon-dim transition"
            >
              Connexion
            </Link>
          )}
        </div>
      </header>

      {/* Hero */}
      <section className="px-6 lg:px-12 pt-20 pb-24 max-w-7xl mx-auto grid lg:grid-cols-2 gap-14 items-center">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-neon/30 bg-neon-dim text-neon text-[11px] font-mono uppercase tracking-widest mb-6">
            <Radar size={12} className="pulse-dot" />
            Agent de bug bounty autonome
          </div>
          <h1 className="text-[clamp(2.6rem,5.5vw,4.5rem)] font-bold leading-[1.02] tracking-tight">
            Chasse les failles.
            <br />
            <span className="text-neon glow-neon">L'IA rédige le rapport.</span>
          </h1>
          <p className="mt-6 text-ink-dim text-lg leading-relaxed max-w-lg">
            Un agent IA qui navigue sur les sites autorisés, exécute du code dans son terminal sandboxé,
            installe ses propres outils, teste les vulnérabilités — puis rédige le rapport de divulgation
            responsable prêt à envoyer à l'entreprise.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href={session ? "/programs" : "/login"}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-md bg-neon text-black font-mono text-sm font-semibold uppercase tracking-wider hover:brightness-110 transition"
            >
              Lancer une chasse <ArrowRight size={16} />
            </Link>
            <a
              href="#method"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-md border border-line text-ink-dim font-mono text-sm uppercase tracking-wider hover:border-neon/40 hover:text-neon transition"
            >
              Méthodologie
            </a>
          </div>
          <div className="mt-10 flex items-center gap-6 text-[11px] font-mono text-ink-dim">
            <span className="flex items-center gap-1.5"><Lock size={12} className="text-neon" /> 100% scope-enforced</span>
            <span className="flex items-center gap-1.5"><ShieldCheck size={12} className="text-neon" /> Non-destructif</span>
            <span className="flex items-center gap-1.5"><FileText size={12} className="text-neon" /> Format HackerOne</span>
          </div>
        </div>

        {/* Fake terminal */}
        <div className="rounded-xl border border-line bg-bg-inset overflow-hidden shadow-[0_0_80px_-20px_rgba(0,255,136,0.25)]">
          <div className="flex items-center gap-1.5 px-4 h-10 border-b border-line bg-bg-elev">
            <span className="w-3 h-3 rounded-full bg-critical/70" />
            <span className="w-3 h-3 rounded-full bg-medium/70" />
            <span className="w-3 h-3 rounded-full bg-neon/70" />
            <span className="ml-3 text-[11px] font-mono text-ink-dim">bughunter — session #1337</span>
          </div>
          <div className="p-5 font-mono text-[13px] leading-7 min-h-[380px]">
            {TERMINAL_LINES.slice(0, visible).map((l, i) => (
              <div key={i} className={l.c}>
                {l.t}
              </div>
            ))}
            <span className="terminal-caret" />
          </div>
        </div>
      </section>

      {/* Capabilities */}
      <section id="method" className="px-6 lg:px-12 pb-24 max-w-7xl mx-auto">
        <h2 className="text-2xl font-bold mb-2">Un arsenal complet, dans un seul agent</h2>
        <p className="text-ink-dim mb-10 max-w-xl">Chaque capacité s'exécute dans un sandbox isolé, limité strictement au scope du programme.</p>
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[
            { icon: Globe, t: "Crawler & mapping", d: "Carte les endpoints, formulaires, paramètres et fichiers JS de la cible." },
            { icon: Terminal, t: "Terminal sandboxé", d: "Exécute du shell, Python, installe nikto/sqlmap/nuclei et les utilise." },
            { icon: Radar, t: "Scan de vulns actif", d: "XSS, SQLi, SSRF, IDOR, open-redirect — payloads non-destructifs avec preuves." },
            { icon: Bug, t: "Analyse JS & secrets", d: "Endpoints API cachés, clés exposées, tokens oubliés dans le code client." },
            { icon: ShieldCheck, t: "Scope enforcement", d: "Chaque requête est vérifiée contre le scope. Hors-scope = refus automatique." },
            { icon: FileText, t: "Rapports HackerOne", d: "CVSS 3.1, étapes de repro, PoC, impact, remédiation. Prêt à soumettre." },
          ].map(({ icon: Icon, t, d }) => (
            <div key={t} className="rounded-lg border border-line bg-bg-elev p-5 hover:border-neon/30 transition-colors group">
              <div className="w-10 h-10 rounded-md bg-neon-dim border border-neon/20 flex items-center justify-center mb-4 group-hover:border-neon/50 transition-colors">
                <Icon size={18} className="text-neon" />
              </div>
              <h3 className="font-semibold mb-1.5">{t}</h3>
              <p className="text-sm text-ink-dim leading-relaxed">{d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Legal banner */}
      <section className="px-6 lg:px-12 pb-20 max-w-7xl mx-auto">
        <div className="rounded-xl border border-neon/20 bg-neon-dim/50 p-6 flex items-start gap-4">
          <ShieldCheck size={22} className="text-neon shrink-0 mt-0.5" />
          <div>
            <h3 className="font-semibold text-neon">Conçu pour la divulgation responsable</h3>
            <p className="text-sm text-ink-dim mt-1 leading-relaxed">
              BugHunter AI n'agit que sur les domaines explicitement autorisés par les programmes de bug bounty
              (HackerOne, Intigriti, Bugcrowd...). Chaque outil vérifie le scope avant d'agir, les tests sont
              non-destructifs, et chaque découverte devient un rapport clair pour aider l'entreprise à corriger.
            </p>
          </div>
        </div>
      </section>

      <footer className="border-t border-line px-6 lg:px-12 py-8 flex items-center justify-between text-xs font-mono text-ink-dim">
        <span>BugHunter.ai — hack the planet, légalement.</span>
        <span className="terminal-caret">λ</span>
      </footer>
    </div>
  );
}
