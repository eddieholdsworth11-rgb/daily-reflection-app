"use client";

import { useActionState } from "react";
import type { Tag } from "@/server/journal/entry";
import { addTag, renameTag, setTagRetired, type TagFormState } from "./actions";

const none: TagFormState = {};

export function TagSettings({ tags }: { tags: Tag[] }) {
  const active = tags.filter((tag) => !tag.isRetired);
  const retired = tags.filter((tag) => tag.isRetired);
  return (
    <section className="stack" aria-labelledby="tags-heading">
      <h2 id="tags-heading">Tags</h2>
      <ul className="tag-list">
        {active.map((tag) => (
          <TagRow key={tag.id} tag={tag} />
        ))}
      </ul>
      <AddTag />
      {retired.length > 0 && (
        <>
          <h3>Retired</h3>
          <p className="muted">Hidden from the Entry screen, but kept on the Days that have them.</p>
          <ul className="tag-list">
            {retired.map((tag) => (
              <TagRow key={tag.id} tag={tag} />
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function TagRow({ tag }: { tag: Tag }) {
  const [renameState, rename, renaming] = useActionState(renameTag, none);
  const [retireState, retire, retiring] = useActionState(setTagRetired, none);
  const error = renameState.error ?? retireState.error;
  return (
    <li className="tag-row">
      <form action={rename} className="tag-rename">
        <input type="hidden" name="id" value={tag.id} />
        <input name="name" defaultValue={tag.name} aria-label={`Name of ${tag.name}`} maxLength={40} required />
        <button type="submit" className="secondary" disabled={renaming}>Rename</button>
      </form>
      <form action={retire}>
        <input type="hidden" name="id" value={tag.id} />
        <input type="hidden" name="retire" value={String(!tag.isRetired)} />
        <button
          type="submit"
          className="link"
          disabled={retiring}
          aria-label={tag.isRetired ? `Bring back ${tag.name}` : `Retire ${tag.name}`}
        >
          {tag.isRetired ? "Bring back" : "Retire"}
        </button>
      </form>
      {error && <p role="alert" className="error">{error}</p>}
    </li>
  );
}

function AddTag() {
  const [state, add, adding] = useActionState(addTag, none);
  return (
    <form action={add} className="tag-rename">
      <input name="name" aria-label="New Tag" placeholder="New Tag" maxLength={40} required />
      <button type="submit" disabled={adding}>Add</button>
      {state.error && <p role="alert" className="error">{state.error}</p>}
    </form>
  );
}
