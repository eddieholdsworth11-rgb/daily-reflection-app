import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import type { AiPipeline } from "../journal/ports";
import { PROOFREAD_SCHEMA, proofreadSystemPrompt, proofreadUserMessage } from "./proofread-prompt";

// Chosen in docs/decisions/0002-ai-providers.md: Anthropic does not train on API data.
const PROOFREAD_MODEL = "claude-haiku-5-5";

// Null until ANTHROPIC_API_KEY is set, so the app runs (without Tidy up) before it is.
export function anthropicPipelineFromEnv(): AiPipeline | null {
  if (!process.env.ANTHROPIC_API_KEY) return null;
  // A tidy-up is a button press, so give up rather than keep Eddie waiting.
  const client = new Anthropic({ timeout: 30_000, maxRetries: 1 });

  return {
    async cleanup(rawText, mode) {
      const response = await client.messages.create({
        model: PROOFREAD_MODEL,
        max_tokens: 16000,
        system: proofreadSystemPrompt(mode),
        messages: [{ role: "user", content: proofreadUserMessage(rawText) }],
        output_config: { effort: "low", format: { type: "json_schema", schema: PROOFREAD_SCHEMA } },
      });
      if (response.stop_reason !== "end_turn") throw new Error(`The proofread stopped early (${response.stop_reason}).`);
      const text = response.content.find((block) => block.type === "text");
      if (!text || text.type !== "text") throw new Error("The proofread came back empty.");
      const { proofread } = JSON.parse(text.text) as { proofread: unknown };
      if (typeof proofread !== "string") throw new Error("The proofread came back in the wrong shape.");
      return proofread;
    },

    async proposeTags() {
      throw new Error("Tag proposals arrive in ticket 12.");
    },
  };
}
