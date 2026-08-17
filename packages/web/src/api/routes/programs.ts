import { z } from "zod";
import { eq, and, desc } from "drizzle-orm";
import { ORPCError } from "@orpc/server";
import { authed } from "../middleware/auth";
import { db } from "../database";
import { programs as programsTable, scans as scansTable, findings as findingsTable } from "../database/schema";

export const programs = {
  list: authed.handler(async ({ context }) => {
    const rows = await db.select().from(programsTable).where(eq(programsTable.userId, context.user.id)).orderBy(desc(programsTable.createdAt));
    // attach counts
    const withCounts = await Promise.all(
      rows.map(async (p) => {
        const f = await db.select({ id: findingsTable.id }).from(findingsTable).where(eq(findingsTable.programId, p.id));
        const s = await db.select({ id: scansTable.id }).from(scansTable).where(eq(scansTable.programId, p.id));
        return { ...p, findingsCount: f.length, scansCount: s.length };
      }),
    );
    return withCounts;
  }),

  get: authed.input(z.object({ id: z.string() })).handler(async ({ context, input }) => {
    const [p] = await db.select().from(programsTable).where(and(eq(programsTable.id, input.id), eq(programsTable.userId, context.user.id)));
    if (!p) throw new ORPCError("NOT_FOUND", { message: "Programme introuvable" });
    return p;
  }),

  create: authed
    .input(
      z.object({
        name: z.string().min(1),
        platform: z.string().default("hackerone"),
        url: z.string().optional(),
        scope: z.array(z.string().min(1)).min(1),
        outOfScope: z.array(z.string()).default([]),
        notes: z.string().optional(),
      }),
    )
    .handler(async ({ context, input }) => {
      const [p] = await db.insert(programsTable).values({ ...input, userId: context.user.id }).returning();
      return p;
    }),

  update: authed
    .input(
      z.object({
        id: z.string(),
        name: z.string().optional(),
        url: z.string().optional(),
        scope: z.array(z.string().min(1)).optional(),
        outOfScope: z.array(z.string()).optional(),
        notes: z.string().optional(),
      }),
    )
    .handler(async ({ context, input }) => {
      const { id, ...rest } = input;
      const [p] = await db
        .update(programsTable)
        .set(rest)
        .where(and(eq(programsTable.id, id), eq(programsTable.userId, context.user.id)))
        .returning();
      if (!p) throw new ORPCError("NOT_FOUND");
      return p;
    }),

  remove: authed.input(z.object({ id: z.string() })).handler(async ({ context, input }) => {
    await db.delete(programsTable).where(and(eq(programsTable.id, input.id), eq(programsTable.userId, context.user.id)));
    return { ok: true };
  }),
};
