import { Suspense } from "react";
import { SignIn } from "@clerk/nextjs";

export const metadata = {
  title: "Sign in",
  robots: { index: false, follow: false },
};

export default function SignInPage() {
  return (
    <main className="flex flex-1 items-start justify-center px-4 py-12">
      <Suspense>
        <SignIn />
      </Suspense>
    </main>
  );
}
