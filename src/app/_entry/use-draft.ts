"use client";

import { useEffect, useState } from "react";
import type { Scores } from "@/server/journal/entry";
import { drafts, type Draft } from "./drafts";

// Restores this Day's draft once on load, then keeps it in step with unsaved edits.
export function useDraft({
  userId,
  date,
  rawText,
  scores,
  tagIds,
  base,
  unsaved,
  restore,
}: {
  userId: string;
  date: string;
  rawText: string;
  scores: Scores;
  tagIds: string[];
  base: string;
  unsaved: boolean;
  restore: (draft: Draft) => void;
}) {
  // null until device storage has been read, which can only happen in the browser.
  const [stored, setStored] = useState<{ restored: boolean; leftOver: Draft[] } | null>(null);
  const loaded = stored !== null;

  useEffect(() => {
    const draft = drafts.read(userId, date);
    if (draft) restore(draft);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- syncing from device storage after mount
    setStored({ restored: draft !== null, leftOver: drafts.others(userId, date) });
    // Only on first load: later edits are written by the effect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, date]);

  useEffect(() => {
    if (!loaded) return;
    if (unsaved) drafts.write(userId, { date, rawText, scores, tagIds, basedOn: base });
    else drafts.remove(userId, date);
  }, [loaded, unsaved, userId, date, rawText, scores, tagIds, base]);

  function discard(draftDate: string) {
    drafts.remove(userId, draftDate);
    setStored((s) => s && { ...s, leftOver: s.leftOver.filter((d) => d.date !== draftDate) });
  }

  return { restored: !!stored?.restored && unsaved, leftOver: stored?.leftOver ?? [], discard };
}
