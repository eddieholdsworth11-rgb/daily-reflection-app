import type { Scores } from "@/server/journal/entry";

// An unsaved Entry kept in this device's storage, one per user per Day.
export type Draft = {
  date: string;
  rawText: string;
  scores: Scores;
  tagIds: string[];
  basedOn: string; // updatedAt of the saved Entry it was edited from, "" if none
};

const prefix = (userId: string) => `entry-draft:${userId}:`;

// Storage can be unavailable (private browsing, full disk); drafts then simply aren't kept.
export const drafts = {
  read(userId: string, date: string): Draft | null {
    try {
      const raw = localStorage.getItem(prefix(userId) + date);
      if (!raw) return null;
      // Drafts saved before Tags existed have no tagIds.
      const draft = JSON.parse(raw) as Omit<Draft, "tagIds"> & { tagIds?: string[] };
      return { ...draft, tagIds: draft.tagIds ?? [] };
    } catch {
      return null;
    }
  },

  write(userId: string, draft: Draft) {
    try {
      localStorage.setItem(prefix(userId) + draft.date, JSON.stringify(draft));
    } catch {}
  },

  remove(userId: string, date: string) {
    try {
      localStorage.removeItem(prefix(userId) + date);
    } catch {}
  },

  // Drafts left over from Days other than `today`.
  others(userId: string, today: string): Draft[] {
    try {
      return Object.keys(localStorage)
        .filter((key) => key.startsWith(prefix(userId)) && key !== prefix(userId) + today)
        .map((key) => JSON.parse(localStorage.getItem(key)!) as Draft)
        .sort((a, b) => a.date.localeCompare(b.date));
    } catch {
      return [];
    }
  },
};
