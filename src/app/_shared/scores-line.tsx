import type { Scores } from "@/server/journal/entry";

const SHORT = [
  ["happiness", "Happiness"],
  ["contentment", "Contentment"],
  ["productivity", "Productivity"],
] as const;

// "Happiness 7 · Productivity 3", leaving out unset Scores.
export function ScoresLine({ scores }: { scores: Scores }) {
  const set = SHORT.filter(([name]) => scores[name] !== null);
  if (!set.length) return null;
  return <p className="scores-line">{set.map(([name, label]) => `${label} ${scores[name]}`).join(" · ")}</p>;
}
