"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type SignInState =
  | { step: "email"; error?: string }
  | { step: "code"; email: string; error?: string };

// Given straight to the form, so it also posts before JavaScript has loaded.
export async function signInStep(
  _prev: SignInState,
  formData: FormData,
): Promise<SignInState> {
  return formData.get("intent") === "code"
    ? verifySignInCode(formData)
    : sendSignInEmail(formData);
}

async function sendSignInEmail(formData: FormData): Promise<SignInState> {
  const email = String(formData.get("email") ?? "").trim();
  if (!email) return { step: "email", error: "Enter your email address." };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({ email });
  if (error) {
    console.error("Sign-in email failed:", error.status, error.code, error.message);
    return { step: "email", error: `Could not send the email: ${error.message}` };
  }
  return { step: "code", email };
}

// The iPhone home-screen app signs in with the code: links open in Safari instead.
async function verifySignInCode(formData: FormData): Promise<SignInState> {
  const email = String(formData.get("email") ?? "");
  const token = String(formData.get("code") ?? "").replace(/\s/g, "");

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ email, token, type: "email" });
  if (error) {
    return {
      step: "code",
      email,
      error: "That code did not work. Check the latest email and try again.",
    };
  }
  redirect("/");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/sign-in");
}
