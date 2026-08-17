import { createGateway } from "ai";
import { getReplicateKey } from "../routes/settings";

/**
 * Choisit le modèle selon les réglages utilisateur.
 *
 * - "platform"  → AI Gateway Runable (claude-sonnet-4.6). Défaut, aucune clé requise.
 * - "replicate" → propre clé Replicate du user.
 *
 * NOTE: Replicate n'héberge PAS Claude/GPT (modèles propriétaires). Les modèles
 * les plus capables pour le raisonnement + tool-use sur Replicate sont les LLMs
 * open-weight (Llama, DeepSeek, Qwen, Mistral). On utilise Llama-4-Maverick par
 * défaut — fort en instruction-following et appels d'outils.
 */
export async function resolveModel(userId: string) {
  const key = await getReplicateKey(userId).catch(() => null);

  // settings.modelProvider est lu dans la même table via la clé — si la clé
  // existe ET que le provider est "replicate", on l'utilise.
  const { db } = await import("../database");
  const { userSettings } = await import("../database/schema");
  const { eq } = await import("drizzle-orm");
  const [row] = await db.select().from(userSettings).where(eq(userSettings.userId, userId));

  if (row?.modelProvider === "replicate" && key) {
    // Replicate expose une API compatible OpenAI pour ses modèles de chat.
    const { createOpenAI } = await import("@ai-sdk/openai");
    const replicate = createOpenAI({
      baseURL: "https://api.replicate.com/v1",
      apiKey: key,
      name: "replicate",
    });
    return {
      model: replicate("meta/meta-llama-3.1-405b-instruct"),
      label: "Replicate · Llama 3.1 405B",
    };
  }

  // Défaut: gateway managée Runable — Opus pour le raisonnement offensif maximal
  const gateway = createGateway({
    baseURL: process.env.AI_GATEWAY_BASE_URL,
    apiKey: process.env.AI_GATEWAY_API_KEY,
  });
  return {
    model: gateway("anthropic/claude-opus-4.6"),
    label: "Runable · Claude Opus 4.6",
  };
}
