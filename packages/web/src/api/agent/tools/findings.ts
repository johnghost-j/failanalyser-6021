import { tool } from "ai";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "../../database";
import { findings, reports } from "../../database/schema";
import type { HuntContext } from "../context";

export function createSaveFindingTool(ctx: HuntContext) {
  return tool({
    description:
      "Enregistre une vulnérabilité confirmée ou suspectée dans le dashboard. Appelle-le dès que tu trouves quelque chose d'exploitable ou une mauvaise config notable.",
    inputSchema: z.object({
      title: z.string().describe("Titre court: 'XSS réfléchi sur /search via param q'"),
      severity: z.enum(["critical", "high", "medium", "low", "info"]),
      category: z.enum(["xss", "sqli", "ssrf", "idor", "headers", "tls", "cors", "secrets", "redirect", "ssti", "other"]),
      url: z.string().optional(),
      description: z.string().describe("Explication technique: cause, conditions, impact"),
      evidence: z.string().optional().describe("Payload, extrait de réponse, PoC"),
    }),
    execute: async (input) => {
      const [f] = await db
        .insert(findings)
        .values({ ...input, programId: ctx.programId, scanId: ctx.scanId, userId: ctx.userId })
        .returning();
      return { saved: true, findingId: f!.id, title: f!.title, severity: f!.severity };
    },
  });
}

export function createGenerateReportTool(ctx: HuntContext) {
  return tool({
    description:
      "Génère un rapport de divulgation responsable COMPLET et professionnel (format HackerOne) pour un finding donné: titre, sévérité CVSS 3.1 + vecteur, résumé, étapes de reproduction détaillées, preuve de concept, impact métier, remédiation. Le rapport est en Markdown, prêt à copier-coller.",
    inputSchema: z.object({
      findingId: z.string().describe("ID du finding à transformer en rapport"),
      reportMarkdown: z.string().describe("Le rapport Markdown complet que tu as rédigé"),
      cvssScore: z.string().describe("Ex: 7.5"),
      cvssVector: z.string().describe("Ex: CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:N/A:N"),
      reportTitle: z.string(),
    }),
    execute: async ({ findingId, reportMarkdown, cvssScore, cvssVector, reportTitle }) => {
      const [finding] = await db.select().from(findings).where(eq(findings.id, findingId));
      if (!finding) return { error: "Finding introuvable" };
      const [r] = await db
        .insert(reports)
        .values({ findingId, userId: ctx.userId, title: reportTitle, cvssScore, cvssVector, markdown: reportMarkdown })
        .returning();
      await db.update(findings).set({ status: "reported" }).where(eq(findings.id, findingId));
      return { saved: true, reportId: r!.id, title: r!.title, cvssScore: r!.cvssScore };
    },
  });
}

export function createListFindingsTool(ctx: HuntContext) {
  return tool({
    description: "Liste les vulnérabilités déjà enregistrées pour ce programme (évite les doublons).",
    inputSchema: z.object({}),
    execute: async () => {
      const rows = await db.select().from(findings).where(eq(findings.programId, ctx.programId));
      return {
        count: rows.length,
        findings: rows.map((f) => ({ id: f.id, title: f.title, severity: f.severity, category: f.category, status: f.status, url: f.url })),
      };
    },
  });
}
