import { tool } from "ai";
import { z } from "zod";
import { exec } from "node:child_process";
import { promisify } from "node:util";
import { assertInScope } from "../scope";
import { stealthFetch } from "../stealth";
import type { HuntContext } from "../context";

const run = promisify(exec);

export function createPassiveScanTool(ctx: HuntContext) {
  return tool({
    description:
      "Scan passif (non-intrusif): headers de sécurité (CSP, HSTS, X-Frame-Options...), attributs cookies, config CORS (origin reflection), et TLS via openssl. Retourne les manques/mauvaises configs.",
    inputSchema: z.object({
      url: z.string().describe("URL cible dans le scope"),
      testCorsOrigin: z.string().default("https://evil.example").describe("Origin arbitraire pour tester la réflexion CORS"),
    }),
    execute: async ({ url, testCorsOrigin }) => {
      try {
        assertInScope(url, ctx.scope, ctx.outOfScope);
      } catch (e) {
        return { error: (e as Error).message };
      }
      const findings: { check: string; severity: string; detail: string }[] = [];
      const u = new URL(url);

      // 1) Security headers
      try {
        const res = await stealthFetch(ctx, url);
        const h = Object.fromEntries(res.headers.entries());
        const want: [string, string, string][] = [
          ["strict-transport-security", "medium", "HSTS manquant — downgrade HTTP possible"],
          ["content-security-policy", "medium", "CSP absente — surface XSS accrue"],
          ["x-frame-options", "low", "Clickjacking possible (ou frame-ancestors CSP)"],
          ["x-content-type-options", "low", "MIME sniffing possible"],
          ["referrer-policy", "info", "Referrer-Policy absente"],
          ["permissions-policy", "info", "Permissions-Policy absente"],
        ];
        for (const [name, sev, detail] of want) {
          if (!h[name] && !(name === "x-frame-options" && /frame-ancestors/.test(h["content-security-policy"] ?? ""))) {
            findings.push({ check: name, severity: sev, detail });
          }
        }
        if (h["server"]) findings.push({ check: "server-banner", severity: "info", detail: `Bannière serveur exposée: ${h["server"]}` });
        if (h["x-powered-by"]) findings.push({ check: "x-powered-by", severity: "info", detail: `Technologie exposée: ${h["x-powered-by"]}` });
        // Cookies
        const setCookies = (res.headers.getSetCookie?.() ?? []) as string[];
        for (const c of setCookies) {
          const name = c.split("=")[0];
          if (!/httponly/i.test(c)) findings.push({ check: "cookie-httponly", severity: "low", detail: `Cookie "${name}" sans HttpOnly` });
          if (!/secure/i.test(c) && u.protocol === "https:") findings.push({ check: "cookie-secure", severity: "low", detail: `Cookie "${name}" sans Secure` });
          if (!/samesite/i.test(c)) findings.push({ check: "cookie-samesite", severity: "low", detail: `Cookie "${name}" sans SameSite` });
        }
      } catch (e) {
        findings.push({ check: "fetch", severity: "info", detail: `Échec requête: ${(e as Error).message}` });
      }

      // 2) CORS reflection
      try {
        const res = await stealthFetch(ctx, url, { headers: { Origin: testCorsOrigin } });
        const acao = res.headers.get("access-control-allow-origin");
        const acac = res.headers.get("access-control-allow-credentials");
        if (acao === "*" && acac === "true") {
          findings.push({ check: "cors", severity: "high", detail: `ACAO: * avec credentials=true` });
        } else if (acao === testCorsOrigin) {
          findings.push({ check: "cors", severity: acac === "true" ? "high" : "medium", detail: `Origin arbitraire reflétée (${testCorsOrigin})${acac === "true" ? " avec credentials" : ""}` });
        } else if (acao === "null") {
          findings.push({ check: "cors", severity: "medium", detail: `Origin "null" acceptée` });
        }
      } catch { /* ignore */ }

      // 3) TLS via openssl (https only)
      if (u.protocol === "https:") {
        try {
          const { stdout } = await run(
            `echo | openssl s_client -connect ${u.hostname}:443 -servername ${u.hostname} 2>/dev/null | openssl x509 -noout -dates -subject -issuer 2>/dev/null; echo | openssl s_client -connect ${u.hostname}:443 -servername ${u.hostname} -tls1 2>/dev/null | grep -E "Cipher|Protocol" | head -2`,
            { timeout: 20_000 },
          );
          const notAfter = stdout.match(/notAfter=(.+)/)?.[1];
          if (notAfter && new Date(notAfter) < new Date()) {
            findings.push({ check: "tls", severity: "high", detail: `Certificat EXPIRÉ (${notAfter})` });
          } else if (notAfter && new Date(notAfter) < new Date(Date.now() + 14 * 864e5)) {
            findings.push({ check: "tls", severity: "low", detail: `Certificat expire bientôt (${notAfter})` });
          }
          if (/TLSv1[^.2]/.test(stdout) && /Cipher.*(?!0000)/s.test(stdout)) {
            findings.push({ check: "tls", severity: "medium", detail: "TLS 1.0 accepté (obsolète)" });
          }
          findings.push({ check: "tls-info", severity: "info", detail: stdout.trim().slice(0, 500) });
        } catch (e) {
          findings.push({ check: "tls", severity: "info", detail: `Check TLS échoué: ${(e as Error).message}` });
        }
      }

      return { url, findingsCount: findings.length, findings };
    },
  });
}
