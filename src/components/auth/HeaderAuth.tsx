"use client";

import Link from "next/link";
import { UserButton, useAuth } from "@clerk/nextjs";
import { rememberAuthIntent } from "@/lib/auth-events";

/** Header sign-in control. Client-side so the layout does not read the session during prerender. */
export function HeaderAuth() {
  const { isLoaded, userId } = useAuth();
  if (!isLoaded) return <span className="inline-block h-7 w-14" aria-hidden />;
  if (!userId) {
    return (
      <Link
        href="/sign-in"
        className="text-sm text-muted transition hover:text-fg"
        onClick={() => rememberAuthIntent({ kind: "sign_in", source: "header" })}
      >
        Sign in
      </Link>
    );
  }
  return <UserButton />;
}
