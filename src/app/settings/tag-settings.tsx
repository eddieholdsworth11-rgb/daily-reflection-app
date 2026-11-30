"use client";

import { useActionState } from "react";
import { MAX_TAG_DESCRIPTION, type Tag } from "@/server/journal/entry";
import { addTag, saveTag, setTagRetired, type TagFormState } from "./actions";

const none: TagFormState = {};

export function TagSettings({ tags }: { tags: Tag[] }) {
  const active = tags.filter((tag) => !tag.isRetired);
  const retired = tags.filter((tag) => tag.isRetired);
  return (
    <section className="stack" aria-labelledby="tags-heading">
      <h2 id="tags-heading">Tags</h2>
      <p className="muted">
        Each Tag&apos;s description says what counts as it. Only this page shows it; Tag suggestions read it to decide
        whether a Tag fits your Day.
      </p>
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
  const [saveState, save, saving] = useActionState(saveTag, none);
  const [retireState, retire, retiring] = useActionState(setTagRetired, none);
  const error = saveState.error ?? retireState.error;
  return (
    <li className="tag-row">
      <form action={save} className="tag-edit">
        <input type="hidden" name="id" value={tag.id} />
        <div className="tag-rename">
          <input name="name" defaultValue={tag.name} aria-label={`Name of ${tag.name}`} maxLength={40} required />
          <button type="submit" className="secondary" disabled={saving}>Save</button>
        </div>
        <input
          name="description"
          defaultValue={tag.description}
          aria-label={`What counts as ${tag.name}`}
          placeholder="What counts? Helps Tag suggestions."
          maxLength={MAX_TAG_DESCRIPTION}
        />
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
