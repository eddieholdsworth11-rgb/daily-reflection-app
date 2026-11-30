import type { AiPipeline, Clock, TagToPropose, Transcriber } from "@/server/journal/ports";

export function fixedClock(iso: string): Clock {
  return { now: () => new Date(iso) };
}

// Returns fixed outputs, or fails every call when `failing` is set.
// - cleanup capitalises the first letter and ends with a full stop. `reply` replaces what it
//   returns, e.g. to act like a model that summarised.
// - proposeTags suggests every Tag whose name appears in the words. `proposals` replaces the
//   ids it returns, e.g. to act like a model that made one up.
// `calls` and `tagCalls` record what the AI was asked.
export function fakeAiPipeline({ failing = false, reply, proposals }: { failing?: boolean; reply?: string; proposals?: string[] } = {}) {
  const fail = () => Promise.reject(new Error("Fake AI is down"));
  const calls: { rawText: string; mode: string }[] = [];
  const tagCalls: { rawText: string; tags: TagToPropose[] }[] = [];
  const pipeline: AiPipeline & { calls: typeof calls; tagCalls: typeof tagCalls } = {
    calls,
    tagCalls,
    cleanup: (rawText, mode) => {
      calls.push({ rawText, mode });
      if (failing) return fail();
      return Promise.resolve(reply ?? `${rawText.charAt(0).toUpperCase()}${rawText.slice(1).replace(/[.\s]*$/, "")}.`);
    },
    proposeTags: (rawText, tags) => {
      tagCalls.push({ rawText, tags });
      if (failing) return fail();
      const named = tags.filter((tag) => rawText.toLowerCase().includes(tag.name)).map((tag) => tag.id);
      return Promise.resolve(proposals ?? named);
    },
  };
  return pipeline;
}

// Hears `transcript` in every recording, or fails when `failing` is set. `received` keeps
// what it was given.
export function fakeTranscriber({ failing = false, transcript = "Went for a swim." } = {}) {
  const received: Blob[] = [];
  const transcriber: Transcriber & { received: Blob[] } = {
    received,
    transcribe: (audio) => {
      received.push(audio);
      return failing ? Promise.reject(new Error("Fake speech-to-text is down")) : Promise.resolve(transcript);
    },
  };
  return transcriber;
}
