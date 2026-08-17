/**
 * Scope enforcement — the hard guarantee that keeps testing legal.
 * Every network-touching tool calls assertInScope() before acting.
 * Supports exact hosts and leading-wildcard entries ("*.example.com").
 */

export function hostMatchesPattern(host: string, pattern: string): boolean {
  const h = host.toLowerCase();
  const p = pattern.trim().toLowerCase().replace(/^https?:\/\//, "").split("/")[0]!.split(":")[0]!;
  if (p.startsWith("*.")) {
    const base = p.slice(2);
    return h === base || h.endsWith("." + base);
  }
  return h === p;
}

export function isInScope(urlOrHost: string, scope: string[], outOfScope: string[] = []): boolean {
  let host = urlOrHost;
  try {
    host = new URL(urlOrHost).hostname;
  } catch {
    host = urlOrHost.replace(/^https?:\/\//, "").split("/")[0]!.split(":")[0]!;
  }
  if (!host) return false;
  if (outOfScope.some((p) => hostMatchesPattern(host, p))) return false;
  return scope.some((p) => hostMatchesPattern(host, p));
}

export class ScopeError extends Error {
  constructor(target: string) {
    super(
      `REFUSÉ — "${target}" est hors scope. Je ne peux tester que des cibles autorisées par le programme. Ajoute ce domaine au scope du programme si l'entreprise l'y autorise explicitement.`,
    );
    this.name = "ScopeError";
  }
}

export function assertInScope(target: string, scope: string[], outOfScope: string[] = []) {
  if (!isInScope(target, scope, outOfScope)) throw new ScopeError(target);
}

/** Extract probable hostnames from a shell command string. */
export function extractHostsFromCommand(cmd: string): string[] {
  const hosts = new Set<string>();
  // URLs
  for (const m of cmd.matchAll(/https?:\/\/([a-zA-Z0-9._~-]+)/g)) hosts.add(m[1]!);
  // Bare domains/IPs passed as args to common net tools
  const netTools = /\b(curl|wget|nmap|nikto|sqlmap|ffuf|gobuster|dirb|whatweb|wpscan|nuclei|dig|host|nslookup|ping|httpx|subfinder)\b[^\n|;&]*/g;
  for (const m of cmd.matchAll(netTools)) {
    const seg = m[0];
    for (const t of seg.matchAll(/(?<![\w.-])(?:[a-zA-Z0-9-]+\.)+[a-zA-Z]{2,}(?![\w.-])/g)) {
      hosts.add(t[0]);
    }
    for (const t of seg.matchAll(/(?<![\w.])(?:\d{1,3}\.){3}\d{1,3}(?![\w.])/g)) hosts.add(t[0]);
  }
  return [...hosts];
}

/** Verify every host referenced by a shell command is in scope (localhost allowed for local tooling). */
export function assertCommandInScope(cmd: string, scope: string[], outOfScope: string[] = []) {
  const hosts = extractHostsFromCommand(cmd);
  for (const h of hosts) {
    if (h === "localhost" || h === "127.0.0.1" || h === "::1") continue;
    // internal/package hosts (npm registry etc.) are not attack targets — only check
    // hosts that match a known-scope pattern OR look like targets of net tools
    if (isInScope(h, scope, outOfScope)) continue;
    // If the host isn't in scope, block only if it's clearly the scan target:
    // package registries & CDNs used for installs are allowed (read-only tooling).
    const benign = /^(registry\.npmjs\.org|pypi\.org|files\.pythonhosted\.org|github\.com|raw\.githubusercontent\.com|objects\.github\.com|deb\.debian\.org|security\.debian\.org|archive\.ubuntu\.com|dl\.cdn\.apple\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)$/;
    if (benign.test(h)) continue;
    throw new ScopeError(h);
  }
}
