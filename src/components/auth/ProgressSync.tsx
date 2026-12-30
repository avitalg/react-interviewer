"use client";

import { useEffect } from "react";
import { useAuth } from "@clerk/nextjs";
import { setProgressSignedIn, syncAccountProgress } from "@/lib/account-progress";

/** Pulls account progress into this browser after sign-in. Renders nothing. */
export function ProgressSync() {
  const { isLoaded, userId } = useAuth();

  useEffect(() => {
    if (!isLoaded) return;
    if (!userId) {
      setProgressSignedIn(false);
      return;
    }
    void syncAccountProgress(userId).catch(() => {
      setProgressSignedIn(true);
    });
  }, [isLoaded, userId]);

  return null;
}
