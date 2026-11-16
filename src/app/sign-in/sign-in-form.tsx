"use client";

import { useActionState } from "react";
import { signInStep, type SignInState } from "./actions";

const initial: SignInState = { step: "email" };

export function SignInForm({ linkError }: { linkError: boolean }) {
  const [state, action, pending] = useActionState(signInStep, initial);

  if (state.step === "code") {
    return (
      <form action={action} className="stack">
        <p>
          We sent a sign-in link to <strong>{state.email}</strong>. Open it on
          this device, or enter the 6-digit code from the email.
        </p>
        <label className="field">
          <span>Code</span>
          <input
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9 ]*"
            required
          />
        </label>
        <input type="hidden" name="intent" value="code" />
        <input type="hidden" name="email" value={state.email} />
        {state.error && <p role="alert" className="error">{state.error}</p>}
        <button type="submit" disabled={pending}>
          {pending ? "Checking…" : "Sign in"}
        </button>
      </form>
    );
  }

  return (
    <form action={action} className="stack">
      <label className="field">
        <span>Email</span>
        <input name="email" type="email" autoComplete="email" required />
      </label>
      <input type="hidden" name="intent" value="email" />
      {linkError && !state.error && (
        <p role="alert" className="error">
          That sign-in link has expired or was already used. Send a new one.
        </p>
      )}
      {state.error && <p role="alert" className="error">{state.error}</p>}
      <button type="submit" disabled={pending}>
        {pending ? "Sending…" : "Email me a sign-in link"}
      </button>
    </form>
  );
}
