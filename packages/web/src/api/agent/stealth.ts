import type { HuntContext } from "./context";

/**
 * Empreinte "humaine" par hunt : un navigateur/desktop réel est tiré au sort au
 * début du scan et gardé pour TOUTE la session (cohérence UA ↔ TLS-ish ↔ viewport).
 * Objectif : ressembler à un utilisateur normal, pas à un scanner.
 */

const USER_AGENTS = [
  // Chrome récent, Windows
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  // Chrome récent, macOS
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  // Firefox, Windows
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0",
  // Safari, macOS
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Safari/605.1.15",
  // Edge, Windows
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0",
];

export interface Fingerprint {
  userAgent: string;
  viewport: { width: number; height: number };
  locale: string;
  timezone: string;
}

const cache = new Map<string, Fingerprint>();

/** Empreinte stable par scanId — la même "personne" pendant tout le hunt. */
export function fingerprintFor(ctx: HuntContext): Fingerprint {
  const hit = cache.get(ctx.scanId);
  if (hit) return hit;
  const ua = USER_AGENTS[Math.floor(Math.random() * USER_AGENTS.length)]!;
  const fp: Fingerprint = {
    userAgent: ua,
    viewport: { width: 1366 + Math.floor(Math.random() * 5) * 32, height: 768 },
    locale: "en-US",
    timezone: "America/New_York",
  };
  cache.set(ctx.scanId, fp);
  // Évite une fuite mémoire sur les longs serveurs
  if (cache.size > 500) cache.delete(cache.keys().next().value!);
  return fp;
}

/** Headers HTTP qui imitent un navigateur réel (ordre + valeurs plausibles). */
export function browserHeaders(ctx: HuntContext, extra: Record<string, string> = {}): Record<string, string> {
  const fp = fingerprintFor(ctx);
  return {
    "User-Agent": fp.userAgent,
    Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
    "Accept-Language": `${fp.locale},en;q=0.9`,
    "Accept-Encoding": "gzip, deflate, br",
    "Upgrade-Insecure-Requests": "1",
    "Sec-Fetch-Dest": "document",
    "Sec-Fetch-Mode": "navigate",
    "Sec-Fetch-Site": "none",
    "Sec-Fetch-User": "?1",
    DNT: "1",
    ...extra,
  };
}

/**
 * Rate limiter par hôte — espace les requêtes d'un délai aléatoire humain
 * pour ne pas ressembler à une rafale automatisée (bursts = détection WAF/IDS).
 */
const lastHit = new Map<string, number>();

export async function throttle(url: string, minMs = 350, jitterMs = 900): Promise<void> {
  let host = "unknown";
  try {
    host = new URL(url).hostname;
  } catch { /* keep unknown */ }
  const now = Date.now();
  const prev = lastHit.get(host) ?? 0;
  const wait = Math.max(0, prev + minMs + Math.random() * jitterMs - now);
  lastHit.set(host, now + wait);
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
}

/** fetch() furtif : empreinte navigateur + throttle par hôte + timeout. */
export async function stealthFetch(
  ctx: HuntContext,
  url: string,
  init: RequestInit = {},
  timeoutMs = 20_000,
): Promise<Response> {
  await throttle(url);
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
      redirect: init.redirect ?? "follow",
      headers: browserHeaders(ctx, (init.headers as Record<string, string>) ?? {}),
    });
  } finally {
    clearTimeout(t);
  }
}
