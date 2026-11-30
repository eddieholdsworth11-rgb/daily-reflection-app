"use client";

import { useRef, useState } from "react";
import { suggestTags } from "./actions";

// Asks the AI which Tags fit, once Eddie finishes writing: when he leaves the text box, or
// when a recording's words land. Only the newest answer counts.
export function useTagSuggestions(available: boolean) {
  // Shown on the chips: the latest suggestions.
  const [suggested, setSuggested] = useState<string[]>([]);
  // Every Tag suggested on this screen, so one chosen from an earlier suggestion still counts
  // as proposed and confirmed when saved.
  const [offered, setOffered] = useState<string[]>([]);
  const askedFor = useRef("");
  const latestRequest = useRef(0);

  function suggestFor(rawText: string) {
    const words = rawText.trim();
    if (!available || !words || words === askedFor.current) return;
    askedFor.current = words;
    const request = ++latestRequest.current;
    suggestTags(words)
      .then((ids) => {
        if (request !== latestRequest.current) return;
        setSuggested(ids);
        setOffered((before) => [...new Set([...before, ...ids])]);
      })
      // No signal or no answer: no suggestions, and Tags still work by hand.
      .catch(() => {});
  }

  return { suggested, offered, suggestFor };
}
