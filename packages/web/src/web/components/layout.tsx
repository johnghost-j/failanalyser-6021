import { Link, useLocation } from "wouter";
import { Bug, FolderKanban, ShieldAlert, FileText, LogOut, Settings, Terminal, Radar } from "lucide-react";
import { authClient } from "../lib/auth";

const NAV = [
  { href: "/programs", label: "Programmes", icon: FolderKanban },
  { href: "/findings", label: "Vulnérabilités", icon: ShieldAlert },
  { href: "/reports", label: "Rapports", icon: FileText },
  { href: "/settings", label: "Réglages", icon: Settings },
];

export function AppLayout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const { data: session } = authClient.useSession();

  return (
    <div className="flex h-screen bg-bg text-ink">
      <aside className="w-[220px] shrink-0 border-r border-line bg-bg-elev flex flex-col">
        <Link href="/" className="flex items-center gap-2.5 px-5 h-16 border-b border-line">
          <div className="w-8 h-8 rounded-md bg-neon-dim border border-neon/30 flex items-center justify-center">
            <Bug className="w-4.5 h-4.5 text-neon" size={18} />
          </div>
          <span className="font-semibold tracking-tight">
            BugHunter<span className="text-neon">.ai</span>
          </span>
        </Link>

        <nav className="flex-1 p-3 space-y-1">
          {NAV.map(({ href, label, icon: Icon }) => {
            const active = location.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-md text-sm transition-colors ${
                  active ? "bg-neon-dim text-neon" : "text-ink-dim hover:text-ink hover:bg-white/5"
                }`}
              >
                <Icon size={16} />
                {label}
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-line">
          <div className="flex items-center gap-2.5 px-2 py-2">
            <div className="w-8 h-8 rounded-full bg-ai/20 border border-ai/40 flex items-center justify-center text-ai text-xs font-semibold">
              {session?.user?.name?.slice(0, 2).toUpperCase() ?? "??"}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-xs font-medium truncate">{session?.user?.name ?? "…"}</div>
              <div className="text-[10px] text-ink-dim truncate font-mono">{session?.user?.email}</div>
            </div>
            <button
              onClick={() => authClient.signOut().then(() => (window.location.href = "/"))}
              className="text-ink-dim hover:text-critical transition-colors"
              title="Se déconnecter"
            >
              <LogOut size={15} />
            </button>
          </div>
        </div>
      </aside>

      <main className="flex-1 min-w-0 overflow-y-auto bg-grid">{children}</main>
    </div>
  );
}

export function EmptyState({
  icon: Icon = Terminal,
  title,
  hint,
  action,
}: {
  icon?: React.ComponentType<{ size?: number; className?: string }>;
  title: string;
  hint: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center py-24 text-center">
      <div className="w-14 h-14 rounded-xl bg-neon-dim border border-neon/20 flex items-center justify-center mb-4">
        <Icon size={24} className="text-neon" />
      </div>
      <h3 className="font-semibold text-lg">{title}</h3>
      <p className="text-ink-dim text-sm mt-1 max-w-sm">{hint}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function SeverityBadge({ severity }: { severity: string }) {
  const colors: Record<string, string> = {
    critical: "text-critical border-critical/40 bg-critical/10",
    high: "text-high border-high/40 bg-high/10",
    medium: "text-medium border-medium/40 bg-medium/10",
    low: "text-low border-low/40 bg-low/10",
    info: "text-info border-info/40 bg-info/10",
  };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[10px] font-mono uppercase tracking-wider ${colors[severity] ?? colors.info}`}>
      {severity}
    </span>
  );
}

export function StatusDot({ status }: { status: string }) {
  const map: Record<string, { c: string; label: string }> = {
    active: { c: "bg-neon", label: "Active" },
    finished: { c: "bg-ink-dim", label: "Terminée" },
    new: { c: "bg-low", label: "Nouveau" },
    confirmed: { c: "bg-high", label: "Confirmée" },
    reported: { c: "bg-ai", label: "Rapportée" },
    resolved: { c: "bg-neon", label: "Résolue" },
    "false-positive": { c: "bg-ink-dim", label: "Faux positif" },
  };
  const s = map[status] ?? { c: "bg-ink-dim", label: status };
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-ink-dim">
      <span className={`w-1.5 h-1.5 rounded-full ${s.c} ${status === "active" ? "pulse-dot" : ""}`} />
      {s.label}
    </span>
  );
}

export { Radar };
