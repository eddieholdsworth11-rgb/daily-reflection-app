import type { AiPipeline, Clock, Transcriber } from "@/server/journal/ports";

export function fixedClock(iso: string): Clock {
  return { now: () => new Date(iso) };
}

// Returns fixed outputs, or fails every call when `failing` is set. `cleanup` capitalises the
// first letter and ends with a full stop, and says which mode it was asked for through `calls`.
// `reply` replaces what cleanup returns, e.g. to act like a model that summarised.
export function fakeAiPipeline({ failing = false, reply }: { failing?: boolean; reply?: string } = {}) {
  const fail = () => Promise.reject(new Error("Fake AI is down"));
  const calls: { rawText: string; mode: string }[] = [];
  const pipeline: AiPipeline & { calls: typeof calls } = {
    calls,
    cleanup: (rawText, mode) => {
      calls.push({ rawText, mode });
      if (failing) return fail();
      return Promise.resolve(reply ?? `${rawText.charAt(0).toUpperCase()}${rawText.slice(1).replace(/[.\s]*$/, "")}.`);
    },
    proposeTags: (_rawText, tagList) => (failing ? fail() : Promise.resolve(tagList.slice(0, 1))),
  };
  return pipeline;
}

export function fakeTranscriber({ failing = false } = {}): Transcriber {
  return {
    transcribe: () =>
      failing ? Promise.reject(new Error("Fake speech-to-text is down")) : Promise.resolve("Transcribed words"),
  };
}
