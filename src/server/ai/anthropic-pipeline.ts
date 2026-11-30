import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import type { AiPipeline } from "../journal/ports";
import { PROOFREAD_MODEL, TAG_MODEL } from "./models";
import { PROOFREAD_SCHEMA, proofreadSystemPrompt, proofreadUserMessage } from "./proofread-prompt";
import { TAG_SCHEMA, tagSystemPrompt, tagUserMessage } from "./tag-prompt";

// Chosen in docs/decisions/0002-ai-providers.md: Anthropic does not train on API data.
// Null until ANTHROPIC_API_KEY is set, so the app runs (without Tidy up or Tag suggestions) before it is.
export function anthropicPipelineFromEnv(): AiPipeline | null {
  if (!process.env.ANTHROPIC_API_KEY) return null;
  // Both run while Eddie is on the Entry screen, so give up rather than keep him waiting.
  const client = new Anthropic({ timeout: 30_000, maxRetries: 1 });

  return {
    async cleanup(rawText, mode) {
      const response = await client.messages.create({
        model: PROOFREAD_MODEL.id,
        max_tokens: 16000,
        system: proofreadSystemPrompt(mode),
        messages: [{ role: "user", content: proofreadUserMessage(rawText) }],
        output_config: { effort: PROOFREAD_MODEL.effort, format: { type: "json_schema", schema: PROOFREAD_SCHEMA } },
      });
      const { proofread } = jsonReply(response, "proofread") as { proofread: unknown };
      if (typeof proofread !== "string") throw new Error("The proofread came back in the wrong shape.");
      return proofread;
    },

    async proposeTags(rawText, tags) {
      const response = await client.beta.messages.create({
        model: TAG_MODEL.id,
        max_tokens: 4000,
        system: tagSystemPrompt(tags),
        messages: [{ role: "user", content: tagUserMessage(rawText) }],
        output_config: { effort: TAG_MODEL.effort, format: { type: "json_schema", schema: TAG_SCHEMA } },
        // If Sonnet declines an Entry on safety grounds, Anthropic retries it on its default
        // substitute model rather than returning nothing.
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
      });
      const { tagIds } = jsonReply(response, "Tag suggestion") as { tagIds: unknown };
      if (!Array.isArray(tagIds) || !tagIds.every((id) => typeof id === "string")) {
        throw new Error("The Tag suggestions came back in the wrong shape.");
      }
      return tagIds;
    },
  };
}

// The model's JSON answer, once it is known to have finished normally.
function jsonReply(response: { stop_reason: string | null; content: { type: string; text?: string }[] }, job: string): unknown {
  if (response.stop_reason !== "end_turn") throw new Error(`The ${job} stopped early (${response.stop_reason}).`);
  const text = response.content.find((block) => block.type === "text")?.text;
  if (!text) throw new Error(`The ${job} came back empty.`);
  return JSON.parse(text);
}
