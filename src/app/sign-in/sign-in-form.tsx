"use client";

import { useActionState } from "react";
import { sendSignInEmail, verifySignInCode, type SignInState } from "./actions";

const initial: SignInState = { step: "email" };

export function SignInForm({ linkError }: { linkError: boolean }) {
  const [state, setState] = useActionState(
    async (prev: SignInState, formData: FormData) =>
      formData.get("intent") === "code"
        ? verifySignInCode(prev, formData)
        : sendSignInEmail(prev, formData),
    initial,
  );

  if (state.step === "code") {
    return (
      <form action={setState} className="stack">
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
        {state.error && <p role="alert" className="error">{state.error}</p>}
        <button type="submit">Sign in</button>
      </form>
    );
  }

  return (
    <form action={setState} className="stack">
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
      <button type="submit">Email me a sign-in link</button>
    </form>
  );
}
