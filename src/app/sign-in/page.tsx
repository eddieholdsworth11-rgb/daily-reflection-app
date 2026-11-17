import { ForgetCachedPages } from "../_shared/service-worker";
import { TimezoneSync } from "../_shared/timezone-sync";
import { SignInForm } from "./sign-in-form";

// Static, so the form works before JavaScript loads.
export default function SignInPage() {
  return (
    <main className="screen">
      <TimezoneSync />
      <ForgetCachedPages />
      <h1>Daily Reflection</h1>
      <SignInForm linkError={false} />
    </main>
  );
}
