import { z } from "zod";
import { eq, and, desc } from "drizzle-orm";
import { ORPCError } from "@orpc/server";
import { authed } from "../middleware/auth";
import { db } from "../database";
import { scans as scansTable, programs as programsTable } from "../database/schema";

export const scans = {
  list: authed.input(z.object({ programId: z.string().optional() })).handler(async ({ context, input }) => {
    const cond = input.programId
      ? and(eq(scansTable.userId, context.user.id), eq(scansTable.programId, input.programId))
      : eq(scansTable.userId, context.user.id);
    return db.select().from(scansTable).where(cond).orderBy(desc(scansTable.createdAt));
  }),

  get: authed.input(z.object({ id: z.string() })).handler(async ({ context, input }) => {
    const [s] = await db.select().from(scansTable).where(and(eq(scansTable.id, input.id), eq(scansTable.userId, context.user.id)));
    if (!s) throw new ORPCError("NOT_FOUND", { message: "Session introuvable" });
    return s;
  }),

  create: authed
    .input(z.object({ programId: z.string(), title: z.string().default("Nouvelle chasse") }))
    .handler(async ({ context, input }) => {
      const [prog] = await db
        .select()
        .from(programsTable)
        .where(and(eq(programsTable.id, input.programId), eq(programsTable.userId, context.user.id)));
      if (!prog) throw new ORPCError("NOT_FOUND", { message: "Programme introuvable" });
      const [s] = await db
        .insert(scansTable)
        .values({ programId: input.programId, userId: context.user.id, title: input.title })
        .returning();
      return s;
    }),

  /** Persist the conversation messages (called from the client after each turn). */
  saveMessages: authed
    .input(z.object({ id: z.string(), messages: z.array(z.unknown()) }))
    .handler(async ({ context, input }) => {
      const [s] = await db
        .update(scansTable)
        .set({ messages: input.messages })
        .where(and(eq(scansTable.id, input.id), eq(scansTable.userId, context.user.id)))
        .returning();
      if (!s) throw new ORPCError("NOT_FOUND");
      return { ok: true };
    }),

  finish: authed.input(z.object({ id: z.string() })).handler(async ({ context, input }) => {
    const [s] = await db
      .update(scansTable)
      .set({ status: "finished" })
      .where(and(eq(scansTable.id, input.id), eq(scansTable.userId, context.user.id)))
      .returning();
    if (!s) throw new ORPCError("NOT_FOUND");
    return s;
  }),

  remove: authed.input(z.object({ id: z.string() })).handler(async ({ context, input }) => {
    await db.delete(scansTable).where(and(eq(scansTable.id, input.id), eq(scansTable.userId, context.user.id)));
    return { ok: true };
  }),
};
