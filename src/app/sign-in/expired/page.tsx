import { TimezoneSync } from "../../_shared/timezone-sync";
import { SignInForm } from "../sign-in-form";

export default function SignInLinkExpiredPage() {
  return (
    <main className="screen">
      <TimezoneSync />
      <h1>Daily Reflection</h1>
      <SignInForm linkError />
    </main>
  );
}
