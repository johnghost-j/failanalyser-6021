import { z } from "zod";
import { eq, and, desc } from "drizzle-orm";
import { ORPCError } from "@orpc/server";
import { authed } from "../middleware/auth";
import { db } from "../database";
import { findings as findingsTable, reports as reportsTable } from "../database/schema";

export const findings = {
  list: authed
    .input(z.object({ programId: z.string().optional(), scanId: z.string().optional() }))
    .handler(async ({ context, input }) => {
      let cond = eq(findingsTable.userId, context.user.id);
      if (input.programId) cond = and(cond, eq(findingsTable.programId, input.programId))!;
      if (input.scanId) cond = and(cond, eq(findingsTable.scanId, input.scanId))!;
      return db.select().from(findingsTable).where(cond).orderBy(desc(findingsTable.createdAt));
    }),

  get: authed.input(z.object({ id: z.string() })).handler(async ({ context, input }) => {
    const [f] = await db.select().from(findingsTable).where(and(eq(findingsTable.id, input.id), eq(findingsTable.userId, context.user.id)));
    if (!f) throw new ORPCError("NOT_FOUND");
    return f;
  }),

  updateStatus: authed
    .input(z.object({ id: z.string(), status: z.enum(["new", "confirmed", "reported", "resolved", "false-positive"]) }))
    .handler(async ({ context, input }) => {
      const [f] = await db
        .update(findingsTable)
        .set({ status: input.status })
        .where(and(eq(findingsTable.id, input.id), eq(findingsTable.userId, context.user.id)))
        .returning();
      if (!f) throw new ORPCError("NOT_FOUND");
      return f;
    }),

  remove: authed.input(z.object({ id: z.string() })).handler(async ({ context, input }) => {
    await db.delete(findingsTable).where(and(eq(findingsTable.id, input.id), eq(findingsTable.userId, context.user.id)));
    return { ok: true };
  }),
};

export const reports = {
  list: authed.handler(async ({ context }) => {
    return db.select().from(reportsTable).where(eq(reportsTable.userId, context.user.id)).orderBy(desc(reportsTable.createdAt));
  }),

  get: authed.input(z.object({ id: z.string() })).handler(async ({ context, input }) => {
    const [r] = await db.select().from(reportsTable).where(and(eq(reportsTable.id, input.id), eq(reportsTable.userId, context.user.id)));
    if (!r) throw new ORPCError("NOT_FOUND");
    return r;
  }),

  getForFinding: authed.input(z.object({ findingId: z.string() })).handler(async ({ context, input }) => {
    return db
      .select()
      .from(reportsTable)
      .where(and(eq(reportsTable.findingId, input.findingId), eq(reportsTable.userId, context.user.id)))
      .orderBy(desc(reportsTable.createdAt));
  }),

  update: authed
    .input(z.object({ id: z.string(), markdown: z.string(), title: z.string().optional() }))
    .handler(async ({ context, input }) => {
      const [r] = await db
        .update(reportsTable)
        .set({ markdown: input.markdown, title: input.title })
        .where(and(eq(reportsTable.id, input.id), eq(reportsTable.userId, context.user.id)))
        .returning();
      if (!r) throw new ORPCError("NOT_FOUND");
      return r;
    }),

  remove: authed.input(z.object({ id: z.string() })).handler(async ({ context, input }) => {
    await db.delete(reportsTable).where(and(eq(reportsTable.id, input.id), eq(reportsTable.userId, context.user.id)));
    return { ok: true };
  }),
};
