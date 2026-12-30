"use client";

import { useEffect } from "react";
import { useAuth } from "@clerk/nextjs";
import { setProgressSignedIn, syncAccountProgress } from "@/lib/account-progress";
import { stashAccountProgress } from "@/lib/progress";

/** Pulls account progress into this browser after sign-in. Renders nothing. */
export function ProgressSync() {
  const { isLoaded, userId } = useAuth();

  useEffect(() => {
    if (!isLoaded) return;
    if (!userId) {
      setProgressSignedIn(false);
      // Signed out: don't leave the account's progress for the next person on this browser.
      stashAccountProgress();
      return;
    }
    void syncAccountProgress(userId).catch(() => {
      setProgressSignedIn(true);
    });
  }, [isLoaded, userId]);

  return null;
}
