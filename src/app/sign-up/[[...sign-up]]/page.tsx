import { Suspense } from "react";
import { SignUp } from "@clerk/nextjs";

export const metadata = {
  title: "Create an account",
  robots: { index: false, follow: false },
};

export default function SignUpPage() {
  return (
    <main className="flex flex-1 items-start justify-center px-4 py-12">
      <Suspense>
        <SignUp />
      </Suspense>
    </main>
  );
}
