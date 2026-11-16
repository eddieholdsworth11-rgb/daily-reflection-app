"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type SignInState =
  | { step: "email"; error?: string }
  | { step: "code"; email: string; error?: string };

// Step 1: email a magic link (and a 6-digit code) to the address.
export async function sendSignInEmail(
  _prev: SignInState,
  formData: FormData,
): Promise<SignInState> {
  const email = String(formData.get("email") ?? "").trim();
  if (!email) return { step: "email", error: "Enter your email address." };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({ email });
  if (error) {
    return { step: "email", error: "Could not send the email. Try again in a minute." };
  }
  return { step: "code", email };
}

// Step 2 (optional): sign in with the code from the email. This is the path for
// the iPhone home-screen app, where tapping the link would open Safari instead.
export async function verifySignInCode(
  prev: SignInState,
  formData: FormData,
): Promise<SignInState> {
  if (prev.step !== "code") return prev;
  const token = String(formData.get("code") ?? "").replace(/\s/g, "");

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({
    email: prev.email,
    token,
    type: "email",
  });
  if (error) {
    return { ...prev, error: "That code did not work. Check the latest email and try again." };
  }
  redirect("/");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/sign-in");
}
