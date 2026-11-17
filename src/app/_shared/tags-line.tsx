import type { Tag } from "@/server/journal/entry";

// "exercise · reading", including Tags retired since.
export function TagsLine({ tags }: { tags: Tag[] }) {
  return <p className="tags-line">{tags.map((tag) => tag.name).join(" · ")}</p>;
}
