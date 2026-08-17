import { tool } from "ai";
import { z } from "zod";
import { assertInScope } from "../scope";
import { stealthFetch } from "../stealth";
import type { HuntContext } from "../context";



export function createCrawlTool(ctx: HuntContext) {
  return tool({
    description:
      "Crawl une page cible: retourne le HTML, liens, formulaires (action, méthode, champs), scripts JS, et commentaires. Point de départ du recon. Empreinte navigateur réelle + trafic ralenti (indétectable comme bot). La cible doit être dans le scope.",
    inputSchema: z.object({
      url: z.string().describe("URL complète à crawler (https://...)"),
    }),
    execute: async ({ url }) => {
      try {
        assertInScope(url, ctx.scope, ctx.outOfScope);
      } catch (e) {
        return { error: (e as Error).message };
      }
      try {
        const res = await stealthFetch(ctx, url);
        const html = await res.text();
        const base = new URL(url);
        const abs = (href: string) => {
          try {
            return new URL(href, base).href;
          } catch {
            return null;
          }
        };
        const links = [...new Set([...html.matchAll(/href=["']([^"'#]+)["']/g)].map((m) => abs(m[1]!)).filter(Boolean))].slice(0, 200) as string[];
        const scripts = [...new Set([...html.matchAll(/<script[^>]+src=["']([^"']+)["']/g)].map((m) => abs(m[1]!)).filter(Boolean))] as string[];
        const forms = [...html.matchAll(/<form[\s\S]*?<\/form>/gi)].slice(0, 20).map((f) => {
          const action = (f.match(/action=["']([^"']*)["']/i)?.[1] ?? "") || base.href;
          const method = (f.match(/method=["']([^"']*)["']/i)?.[1] ?? "GET").toUpperCase();
          const inputs = [...f.matchAll(/<(?:input|textarea|select)[^>]*name=["']([^"']+)["'][^>]*>/gi)].map((i) => i[1]);
          return { action: abs(action), method, inputs };
        });
        const comments = [...html.matchAll(/<!--([\s\S]*?)-->/g)].map((m) => m[1]!.trim()).filter((c) => c.length > 3).slice(0, 30);
        const params = [...new Set(links.flatMap((l) => { try { return [...new URL(l).searchParams.keys()]; } catch { return []; } }))];
        return {
          url,
          status: res.status,
          finalUrl: res.url,
          contentType: res.headers.get("content-type"),
          linksCount: links.length,
          sameOriginLinks: links.filter((l) => { try { return new URL(l).hostname === base.hostname; } catch { return false; } }).slice(0, 100),
          externalHosts: [...new Set(links.map((l) => { try { return new URL(l).hostname; } catch { return ""; } }).filter((h) => h && h !== base.hostname))],
          scripts,
          forms,
          htmlComments: comments,
          urlParams: params,
          htmlSnippet: html.replace(/\s+/g, " ").slice(0, 4000),
        };
      } catch (e) {
        return { error: `Fetch échoué: ${(e as Error).message}` };
      }
    },
  });
}

export function createFetchUrlTool(ctx: HuntContext) {
  return tool({
    description:
      "Requête HTTP brute (méthode, headers, body) vers une URL du scope. Sert à tester des endpoints API, refléter des payloads, vérifier des réponses. Retourne status, headers et body (tronqué).",
    inputSchema: z.object({
      url: z.string(),
      method: z.enum(["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS", "HEAD"]).default("GET"),
      headers: z.record(z.string(), z.string()).optional(),
      body: z.string().optional(),
    }),
    execute: async ({ url, method, headers, body }) => {
      try {
        assertInScope(url, ctx.scope, ctx.outOfScope);
      } catch (e) {
        return { error: (e as Error).message };
      }
      try {
        const res = await stealthFetch(ctx, url, {
          method,
          headers: headers ?? {},
          body: body && !["GET", "HEAD"].includes(method) ? body : undefined,
        });
        const text = await res.text();
        return {
          url,
          method,
          status: res.status,
          statusText: res.statusText,
          headers: Object.fromEntries(res.headers.entries()),
          body: text.slice(0, 12_000),
          bodyLength: text.length,
        };
      } catch (e) {
        return { error: `Requête échouée: ${(e as Error).message}` };
      }
    },
  });
}
