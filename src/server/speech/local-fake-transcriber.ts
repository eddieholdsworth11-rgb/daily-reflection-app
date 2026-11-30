import type { Transcriber } from "../journal/ports";

// A stand-in for speech-to-text on a local machine with no GROQ_API_KEY, so browser tests can
// record without calling anyone. Whatever was said, it hears the same words. Switched on by
// LOCAL_FAKE_AI=on, like the AI stand-in, and never used on Vercel.
export const LOCAL_FAKE_TRANSCRIPT = "Um, this is what I said.";

export function localFakeTranscriberFromEnv(): Transcriber | null {
  if (process.env.LOCAL_FAKE_AI !== "on" || process.env.VERCEL) return null;
  return {
    async transcribe() {
      return LOCAL_FAKE_TRANSCRIPT;
    },
  };
}
