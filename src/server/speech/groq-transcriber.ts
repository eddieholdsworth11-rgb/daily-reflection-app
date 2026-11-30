import "server-only";
import type { Transcriber } from "../journal/ports";

// Chosen in docs/decisions/0002-ai-providers.md: Groq is barred from training on what it is sent,
// and keeps nothing with Zero Data Retention on. Null until GROQ_API_KEY is set.
const MODEL = "whisper-large-v3-turbo";
// Shows Whisper that filler sounds are written as fillers, so they aren't misheard as words.
// The journal then takes them out. It holds only fillers, so if Whisper ever echoes it back
// on a silent recording, nothing is left.
const FILLER_HINT = "Um, uh, hmm, er, ah.";

export function groqTranscriberFromEnv(): Transcriber | null {
  const key = process.env.GROQ_API_KEY;
  if (!key) return null;
  return {
    async transcribe(audio) {
      const form = new FormData();
      form.append("file", audio, fileNameFor(audio.type));
      form.append("model", MODEL);
      form.append("language", "en");
      form.append("prompt", FILLER_HINT);
      form.append("temperature", "0");
      form.append("response_format", "json");
      const response = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}` },
        body: form,
        signal: AbortSignal.timeout(60_000),
      });
      if (!response.ok) throw new Error(`Groq transcription failed (${response.status}).`);
      const { text } = (await response.json()) as { text?: unknown };
      if (typeof text !== "string") throw new Error("The transcription came back in the wrong shape.");
      return text;
    },
  };
}

// Groq reads the audio format from the file name: iPhones record MP4, Chrome WebM.
function fileNameFor(type: string) {
  if (type.includes("mp4") || type.includes("m4a") || type.includes("aac")) return "entry.m4a";
  if (type.includes("ogg")) return "entry.ogg";
  return "entry.webm";
}
