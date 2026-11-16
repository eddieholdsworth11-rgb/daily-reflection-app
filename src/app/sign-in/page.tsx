import { SignInForm } from "./sign-in-form";

// Static, so the form works before JavaScript loads.
export default function SignInPage() {
  return (
    <main className="screen">
      <h1>Daily Reflection</h1>
      <SignInForm linkError={false} />
    </main>
  );
}
