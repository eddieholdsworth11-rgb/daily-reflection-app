// A last check on what the model returns. A proofread fixes spelling and punctuation, drops
// speech fillers and, if allowed, adds a few small words, so the number of words barely moves.
// A summary or a rewrite moves it a lot, and is refused rather than stored.
const FILLERS = new Set(["um", "umm", "uh", "er", "erm", "ah", "ahh", "hmm"]);

function words(text: string) {
  return text
    .toLowerCase()
    .split(/[^\p{L}\p{N}']+/u)
    .filter((word) => word && !FILLERS.has(word));
}

export function looksLikeProofread(rawText: string, journalVersion: string) {
  const before = words(rawText).length;
  const after = words(journalVersion).length;
  if (after === 0) return false;
  // Room for a handful of added small words, and for joined or split words on short Entries.
  const slack = Math.max(3, Math.ceil(before * 0.15));
  return Math.abs(after - before) <= slack;
}
