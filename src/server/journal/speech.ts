// Voice Entries (ticket 13): the limits on a recording, and tidying what speech-to-text writes.

// About 2.4 MB at the recorder's 32 kbit/s, inside what one request may carry to the server.
export const MAX_RECORDING_SECONDS = 10 * 60;
export const MAX_RECORDING_BYTES = 4 * 1024 * 1024;

// Sounds that speech-to-text writes down but nobody means.
export const FILLERS = new Set(["um", "umm", "uh", "uhh", "er", "erm", "ah", "ahh", "hmm", "hm", "mm"]);

const SENTENCE_END = /[.!?…]+$/;
// A word made only of letters, with any punctuation after it, such as "Um," or "hmm...".
const PLAIN_WORD = /^\p{L}+[,.!?…]*$/u;

// Takes filler sounds out of a transcript, with the comma that came with them, and starts a
// sentence with a capital again where it began with a filler. Line breaks are kept.
export function withoutFillers(transcript: string): string {
  return transcript.split("\n").map(withoutFillersInLine).join("\n").trim();
}

function withoutFillersInLine(line: string) {
  const kept: string[] = [];
  let capitaliseNext = false;
  for (const token of line.split(/\s+/).filter(Boolean)) {
    const isFiller = PLAIN_WORD.test(token) && FILLERS.has(token.toLowerCase().replace(/[^\p{L}]/gu, ""));
    if (!isFiller) {
      kept.push(capitaliseNext ? token.charAt(0).toUpperCase() + token.slice(1) : token);
      capitaliseNext = false;
      continue;
    }
    const previous = kept.at(-1);
    const startsSentence = previous === undefined || SENTENCE_END.test(previous);
    const ending = token.match(SENTENCE_END)?.[0];
    if (previous !== undefined && ending && !startsSentence) {
      // "It was good, um." keeps the full stop: "It was good."
      kept[kept.length - 1] = previous.replace(/,$/, "") + ending;
    } else if (previous?.endsWith(",") && token.endsWith(",")) {
      // "It was, ah, fine" becomes "It was fine".
      kept[kept.length - 1] = previous.slice(0, -1);
    }
    if (startsSentence) capitaliseNext = true;
  }
  return kept.join(" ");
}
