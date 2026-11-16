import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "./sign-in/actions";

// Placeholder home. Ticket 02 replaces this with today's Entry screen.
export default function Home() {
  return (
    <main className="screen">
      <h1>Today</h1>
      <p>Today&apos;s Entry screen arrives in ticket 02.</p>
      <Suspense fallback={null}>
        <SignedInAs />
      </Suspense>
    </main>
  );
}

async function SignedInAs() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const email = data?.claims?.email;
  return (
    <form action={signOut} className="stack">
      <p className="muted" data-testid="signed-in-as">
        Signed in as {email}
      </p>
      <button type="submit" className="secondary">Sign out</button>
    </form>
  );
}
