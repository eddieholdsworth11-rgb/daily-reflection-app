import type { AiPipeline, Clock, Transcriber } from "@/server/journal/ports";

export function fixedClock(iso: string): Clock {
  return { now: () => new Date(iso) };
}

// Returns fixed outputs, or fails every call when `failing` is set.
export function fakeAiPipeline({ failing = false } = {}): AiPipeline {
  const fail = () => Promise.reject(new Error("Fake AI is down"));
  return {
    cleanup: (rawText) => (failing ? fail() : Promise.resolve(`Journal version of: ${rawText}`)),
    proposeTags: (_rawText, tagList) => (failing ? fail() : Promise.resolve(tagList.slice(0, 1))),
  };
}

export function fakeTranscriber({ failing = false } = {}): Transcriber {
  return {
    transcribe: () =>
      failing ? Promise.reject(new Error("Fake speech-to-text is down")) : Promise.resolve("Transcribed words"),
  };
}
