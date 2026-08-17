import { tool } from "ai";
import { z } from "zod";
import { chromium } from "playwright";
import { fingerprintFor } from "../stealth";
import { assertInScope, isInScope } from "../scope";
import type { HuntContext } from "../context";

export function createBrowserTool(ctx: HuntContext) {
  return tool({
    description:
      "Navigateur headless (Chromium): charge une page avec JS exécuté, peut cliquer/remplir, capture les requêtes réseau, la console, les cookies et un screenshot (base64). Indispensable pour les SPA. Refusé hors scope.",
    inputSchema: z.object({
      url: z.string().describe("URL à visiter (dans le scope)"),
      waitMs: z.number().default(2500).describe("Attente après chargement"),
      clickSelector: z.string().optional().describe("Sélecteur CSS à cliquer après chargement"),
      fillSelector: z.string().optional(),
      fillValue: z.string().optional(),
      screenshot: z.boolean().default(false),
    }),
    execute: async ({ url, waitMs, clickSelector, fillSelector, fillValue, screenshot }) => {
      try {
        assertInScope(url, ctx.scope, ctx.outOfScope);
      } catch (e) {
        return { error: (e as Error).message };
      }
      let browser;
      try {
        const fp = fingerprintFor(ctx);
        browser = await chromium.launch({
          headless: true,
          args: [
            "--no-sandbox",
            "--disable-blink-features=AutomationControlled",
            "--disable-dev-shm-usage",
          ],
        });
        const bctx = await browser.newContext({
          userAgent: fp.userAgent,
          viewport: fp.viewport,
          locale: fp.locale,
          timezoneId: fp.timezone,
          deviceScaleFactor: 1,
          hasTouch: false,
          javaScriptEnabled: true,
        });
        // Masque les marqueurs d'automation (navigator.webdriver, plugins vides...)
        await bctx.addInitScript(() => {
          Object.defineProperty(navigator, "webdriver", { get: () => undefined });
          Object.defineProperty(navigator, "languages", { get: () => ["en-US", "en"] });
          Object.defineProperty(navigator, "plugins", { get: () => [1, 2, 3] });
          // @ts-expect-error chrome runtime
          window.chrome = { runtime: {} };
          const q = navigator.permissions.query.bind(navigator.permissions);
          navigator.permissions.query = (p: PermissionDescriptor) =>
            p.name === "notifications"
              ? Promise.resolve({ state: "denied" } as PermissionStatus)
              : q(p);
        });
        const page = await bctx.newPage();
        // Comportement humain léger: petit mouvement de souris + scroll après chargement
        const humanize = async () => {
          try {
            await page.mouse.move(200 + Math.random() * 400, 150 + Math.random() * 300, { steps: 8 });
            await page.mouse.wheel(0, 300 + Math.random() * 400);
          } catch { /* ignore */ }
        };
        const requests: { method: string; url: string; type: string }[] = [];
        const consoleLogs: string[] = [];
        page.on("request", (r) => requests.push({ method: r.method(), url: r.url(), resourceType: r.resourceType() } as never));
        page.on("console", (m) => { if (["error", "warning"].includes(m.type())) consoleLogs.push(`${m.type()}: ${m.text()}`.slice(0, 300)); });

        const resp = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30_000 });
        await page.waitForTimeout(Math.min(waitMs, 10_000));
        await humanize();

        if (fillSelector && fillValue !== undefined) {
          await page.fill(fillSelector, fillValue).catch((e) => consoleLogs.push(`fill failed: ${(e as Error).message}`));
        }
        if (clickSelector) {
          await page.click(clickSelector, { timeout: 5000 }).catch((e) => consoleLogs.push(`click failed: ${(e as Error).message}`));
          await page.waitForTimeout(2000);
        }

        const [title, domSnippet, links, cookies] = await Promise.all([
          page.title(),
          page.evaluate(() => document.body?.innerText?.slice(0, 4000) ?? ""),
          page.evaluate(() => [...document.querySelectorAll("a[href]")].map((a) => (a as HTMLAnchorElement).href).slice(0, 150)),
          page.context().cookies(),
        ]);

        let shot: string | undefined;
        if (screenshot) {
          const buf = await page.screenshot({ type: "jpeg", quality: 60, fullPage: false });
          shot = buf.toString("base64");
        }

        const inScopeRequests = requests.filter((r) => isInScope((r as never as { url: string }).url, ctx.scope, ctx.outOfScope));
        const apiCalls = requests.filter((r: never) => {
          const req = r as never as { url: string; resourceType: string };
          return ["xhr", "fetch"].includes(req.resourceType);
        });

        return {
          url,
          finalUrl: page.url(),
          status: resp?.status(),
          title,
          domText: domSnippet,
          links,
          cookies: cookies.map((c) => ({ name: c.name, domain: c.domain, httpOnly: c.httpOnly, secure: c.secure, sameSite: c.sameSite })),
          networkRequests: { total: requests.length, inScope: inScopeRequests.slice(0, 100), xhrAndFetch: apiCalls.slice(0, 50) },
          consoleIssues: consoleLogs.slice(0, 30),
          screenshotBase64: shot ? `${shot.slice(0, 100)}...[${shot.length} chars base64]` : undefined,
          screenshotAvailable: !!shot,
        };
      } catch (e) {
        return { error: `Navigateur: ${(e as Error).message}` };
      } finally {
        await browser?.close().catch(() => {});
      }
    },
  });
}
