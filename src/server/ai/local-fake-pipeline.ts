import type { AiPipeline } from "../journal/ports";

// A stand-in for the AI on a local machine with no ANTHROPIC_API_KEY, so the browser tests (and
// a quick look at the screens) work without calling anyone. Its proofread only capitalises the
// first letter and ends with a full stop, and it suggests a Tag when the words say its name.
// Switched on by LOCAL_FAKE_AI=on, which `npm run env:local` writes, and never used on Vercel.
export function localFakePipelineFromEnv(): AiPipeline | null {
  if (process.env.LOCAL_FAKE_AI !== "on" || process.env.VERCEL) return null;
  return {
    async cleanup(rawText) {
      const trimmed = rawText.trim().replace(/[.\s]*$/, "");
      return `${trimmed.charAt(0).toUpperCase()}${trimmed.slice(1)}.`;
    },
    async proposeTags(rawText, tags) {
      const words = rawText.toLowerCase();
      return tags.filter((tag) => words.includes(tag.name.toLowerCase())).map((tag) => tag.id);
    },
  };
}
