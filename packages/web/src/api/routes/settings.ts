import { z } from "zod";
import { eq } from "drizzle-orm";
import { createCipheriv, createDecipheriv, randomBytes, createHash } from "node:crypto";
import { authed } from "../middleware/auth";
import { db } from "../database";
import { userSettings } from "../database/schema";

// --- Chiffrement symétrique AES-256-GCM de la clé Replicate au repos ---
// Dérive une clé 32o depuis BETTER_AUTH_SECRET (déjà requis par l'app).
function encKey(): Buffer {
  return createHash("sha256").update(process.env.BETTER_AUTH_SECRET ?? "bughunter-fallback-secret").digest();
}
export function encryptSecret(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encKey(), iv);
  const enc = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1.${iv.toString("base64")}.${tag.toString("base64")}.${enc.toString("base64")}`;
}
export function decryptSecret(payload: string): string {
  const [v, ivb, tagb, encb] = payload.split(".");
  if (v !== "v1" || !ivb || !tagb || !encb) throw new Error("format invalide");
  const decipher = createDecipheriv("aes-256-gcm", encKey(), Buffer.from(ivb, "base64"));
  decipher.setAuthTag(Buffer.from(tagb, "base64"));
  return Buffer.concat([decipher.update(Buffer.from(encb, "base64")), decipher.final()]).toString("utf8");
}

async function getOrCreate(userId: string) {
  const [row] = await db.select().from(userSettings).where(eq(userSettings.userId, userId));
  if (row) return row;
  const [created] = await db.insert(userSettings).values({ userId }).returning();
  return created!;
}

export const settings = {
  /** Renvoie les réglages sans jamais exposer la clé en clair. */
  get: authed.handler(async ({ context }) => {
    const row = await getOrCreate(context.user.id);
    return {
      modelProvider: row.modelProvider,
      hasReplicateKey: !!row.replicateApiKey,
      replicateKeyPreview: row.replicateApiKey ? mask(decryptSecret(row.replicateApiKey)) : null,
    };
  }),

  setReplicateKey: authed
    .input(z.object({ apiKey: z.string().min(10).startsWith("r8_", "La clé Replicate commence par r8_") }))
    .handler(async ({ context, input }) => {
      await getOrCreate(context.user.id);
      const [row] = await db
        .update(userSettings)
        .set({ replicateApiKey: encryptSecret(input.apiKey), updatedAt: new Date() })
        .where(eq(userSettings.userId, context.user.id))
        .returning();
      return { ok: true, replicateKeyPreview: mask(input.apiKey) };
    }),

  clearReplicateKey: authed.handler(async ({ context }) => {
    await db
      .update(userSettings)
      .set({ replicateApiKey: null, modelProvider: "platform", updatedAt: new Date() })
      .where(eq(userSettings.userId, context.user.id));
    return { ok: true };
  }),

  setModelProvider: authed
    .input(z.object({ provider: z.enum(["platform", "replicate"]) }))
    .handler(async ({ context, input }) => {
      const row = await getOrCreate(context.user.id);
      // Interdit d'activer Replicate sans clé
      if (input.provider === "replicate" && !row.replicateApiKey) {
        throw new Error("Ajoute d'abord ta clé API Replicate.");
      }
      const [updated] = await db
        .update(userSettings)
        .set({ modelProvider: input.provider, updatedAt: new Date() })
        .where(eq(userSettings.userId, context.user.id))
        .returning();
      return { modelProvider: updated!.modelProvider };
    }),
};

function mask(key: string): string {
  if (key.length <= 6) return "•••";
  return key.slice(0, 3) + "•".repeat(8) + key.slice(-3);
}

/** Récupère la clé Replicate déchiffrée d'un user (usage serveur uniquement). */
export async function getReplicateKey(userId: string): Promise<string | null> {
  const [row] = await db.select().from(userSettings).where(eq(userSettings.userId, userId));
  if (!row?.replicateApiKey) return null;
  try {
    return decryptSecret(row.replicateApiKey);
  } catch {
    return null;
  }
}
