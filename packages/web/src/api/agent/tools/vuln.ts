import { tool } from "ai";
import { z } from "zod";
import { assertInScope } from "../scope";
import { stealthFetch, browserHeaders } from "../stealth";
import type { HuntContext } from "../context";

const XSS_PROBES = [
  `bh"x'><svg/onload=window.__bh_xss=1>`,
  `"><img src=x onerror=window.__bh_xss=1>`,
  `javascript:window.__bh_xss=1//`,
  `'"><script>window.__bh_xss=1</script>`,
  `{{7*7}}`,
  `<%= 7*7 %>`,
];

const SQLI_PROBES = [
  { p: `'`, type: "error" }, { p: `"`, type: "error" }, { p: `' OR '1'='1`, type: "boolean" },
  { p: `' OR '1'='2`, type: "boolean" }, { p: `1' ORDER BY 1--`, type: "error" },
  { p: `' AND SLEEP(0)--`, type: "safe-time" },
];

const SQLI_ERRORS = /sql syntax|mysql_fetch|ORA-\d{5}|PostgreSQL.*ERROR|sqlite3?\.|unclosed quotation|syntax error.*sql|Microsoft OLE DB|ODBC.*driver/i;

const SSRF_TARGETS = ["http://127.0.0.1", "http://localhost", "http://169.254.169.254/latest/meta-data/", "http://[::1]"];

export function createVulnScanTool(ctx: HuntContext) {
  return tool({
    description:
      "Scan de vulnérabilités ACTIF mais non-destructif sur un endpoint du scope. Teste: XSS réfléchi (marqueurs inertes), SQLi (détection d'erreurs, pas d'extraction), SSRF (callbacks internes), et open-redirect. Donne l'URL avec ses paramètres ou un formulaire.",
    inputSchema: z.object({
      url: z.string().describe("URL avec paramètres, ex: https://target.com/search?q=test"),
      params: z.array(z.string()).optional().describe("Params à tester (défaut: ceux de l'URL)"),
      tests: z.array(z.enum(["xss", "sqli", "ssrf", "redirect"])).default(["xss", "sqli"]),
    }),
    execute: async ({ url, params, tests }) => {
      try {
        assertInScope(url, ctx.scope, ctx.outOfScope);
      } catch (e) {
        return { error: (e as Error).message };
      }
      const u = new URL(url);
      const testParams = params?.length ? params : [...u.searchParams.keys()];
      if (!testParams.length) return { error: "Aucun paramètre à tester. Donne une URL avec ?param=valeur ou passe params." };

      const vulns: {
        param: string; type: string; severity: string;
        payload: string; evidence: string;
      }[] = [];

      async function probe(param: string, payload: string): Promise<{ status: number; body: string }> {
        const test = new URL(u.href);
        test.searchParams.set(param, payload);
        try {
          const res = await stealthFetch(ctx, test.href, { redirect: "manual" }, 10_000);
          return { status: res.status, body: (await res.text()).slice(0, 50_000) };
        } catch {
          return { status: 0, body: "" };
        }
      }

      for (const param of testParams.slice(0, 10)) {
        if (tests.includes("xss")) {
          for (const payload of XSS_PROBES) {
            try {
              const { body } = await probe(param, payload);
              const marker = "bh\"x'><svg/onload=window.__bh_xss=1>";
              if (payload === marker && body.includes(marker)) {
                vulns.push({
                  param, type: "Reflected XSS (potentiel)", severity: "medium",
                  payload, evidence: "Le payload est reflété non-encodé dans la réponse HTML (quotes + chevrons intacts).",
                });
                break;
              }
              if (payload === "{{7*7}}" && /[^0-9]49[^0-9]/.test(body)) {
                vulns.push({
                  param, type: "SSTI (potentiel)", severity: "high",
                  payload, evidence: "{{7*7}} évalué en 49 — injection de template côté serveur possible.",
                });
              }
            } catch { /* next */ }
          }
        }
        if (tests.includes("sqli")) {
          let errorBased = false;
          for (const { p } of SQLI_PROBES) {
            try {
              const { body } = await probe(param, p);
              if (SQLI_ERRORS.test(body)) {
                vulns.push({
                  param, type: "SQL Injection (error-based)", severity: "high",
                  payload: p, evidence: `Erreur SQL détectée: ${body.match(SQLI_ERRORS)?.[0]}`,
                });
                errorBased = true;
                break;
              }
            } catch { /* next */ }
          }
          if (!errorBased) {
            try {
              const [t1, t2] = await Promise.all([probe(param, `' OR '1'='1`), probe(param, `' OR '1'='2`)]);
              const lenDiff = Math.abs(t1.body.length - t2.body.length);
              if (lenDiff > Math.max(t1.body.length, t2.body.length) * 0.3 && lenDiff > 100) {
                vulns.push({
                  param, type: "SQL Injection (boolean-based, à confirmer)", severity: "medium",
                  payload: `' OR '1'='1 vs ' OR '1'='2`,
                  evidence: `Différence de réponse significative (${t1.body.length} vs ${t2.body.length} octets) entre conditions vraie/fausse.`,
                });
              }
            } catch { /* next */ }
          }
        }
        if (tests.includes("ssrf")) {
          for (const target of SSRF_TARGETS) {
            try {
              const { status, body } = await probe(param, target);
              if (status === 200 && /(localhost|127\.0\.0\.1|ami-id|instance-id|root:)/i.test(body)) {
                vulns.push({
                  param, type: "SSRF (potentiel)", severity: "high",
                  payload: target, evidence: `Le serveur semble avoir fetché une ressource interne (${target}).`,
                });
                break;
              }
            } catch { /* next */ }
          }
        }
        if (tests.includes("redirect")) {
          try {
            const test = new URL(u.href);
            test.searchParams.set(param, "https://example.com/bh-redirect-test");
            const res = await stealthFetch(ctx, test.href, { redirect: "manual" });
            const loc = res.headers.get("location") ?? "";
            if ([301, 302, 303, 307, 308].includes(res.status) && loc.includes("example.com")) {
              vulns.push({
                param, type: "Open Redirect", severity: "low",
                payload: "https://example.com/bh-redirect-test", evidence: `Redirection ${res.status} vers ${loc}`,
              });
            }
          } catch { /* next */ }
        }
      }

      return { url: u.href, paramsTested: testParams, vulnsFound: vulns.length, vulns };
    },
  });
}

export function createIdorTool(ctx: HuntContext) {
  return tool({
    description:
      "Test d'IDOR non-destructif: récupère une ressource par ID, puis vérifie si des IDs adjacents (id±1) sont accessibles SANS modifier de données. Ne tester qu'avec TES propres ressources (compte créé pour le test).",
    inputSchema: z.object({
      urlTemplate: z.string().describe("Ex: https://target.com/api/users/{id}/profile — {id} sera remplacé"),
      myId: z.string().describe("Ton propre ID de ressource (que tu possèdes)"),
      headers: z.record(z.string(), z.string()).optional().describe("Headers d'auth (cookie/bearer de ton compte de test)"),
    }),
    execute: async ({ urlTemplate, myId, headers }) => {
      try {
        assertInScope(urlTemplate, ctx.scope, ctx.outOfScope);
      } catch (e) {
        return { error: (e as Error).message };
      }
      const results: { id: string; status: number; size: number; note?: string }[] = [];
      const numeric = /^\d+$/.test(myId);
      const idsToTry = numeric
        ? [myId, String(Number(myId) + 1), String(Number(myId) - 1)]
        : [myId];
      for (const id of idsToTry) {
        const url = urlTemplate.replace("{id}", id);
        try {
          const res = await stealthFetch(ctx, url, { headers: headers ?? {} });
          const body = await res.text();
          results.push({
            id, status: res.status, size: body.length,
            note: id === myId ? "référence (ta ressource)" : res.status === 200 ? "ACCESSIBLE — IDOR potentiel" : undefined,
          });
        } catch (e) {
          results.push({ id, status: 0, size: 0, note: (e as Error).message });
        }
      }
      const reference = results[0];
      const suspicious = results.slice(1).filter((r) => r.status === 200 && r.size > 50);
      return {
        results,
        idorSuspected: suspicious.length > 0,
        summary: suspicious.length
          ? `IDOR potentiel: ${suspicious.length} ressource(s) adjacente(s) accessible(s). Compare les corps de réponse pour confirmer qu'il s'agit de données d'AUTRES utilisateurs.`
          : "Pas d'IDOR évident sur les IDs adjacents.",
      };
    },
  });
}
