import { Suspense } from "react";
import { SignInForm } from "./sign-in-form";

export default function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  return (
    <main className="screen">
      <h1>Daily Reflection</h1>
      <Suspense fallback={null}>
        <SignInFormWithParams searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function SignInFormWithParams({
  searchParams,
}: Pick<PageProps<"/sign-in">, "searchParams">) {
  const { error } = await searchParams;
  return <SignInForm linkError={error === "link"} />;
}
