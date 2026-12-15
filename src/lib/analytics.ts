"use client";

import { track } from "@vercel/analytics";
import { isAnalyticsHost } from "@/lib/ga";

type Gtag = (...args: unknown[]) => void;

/** True only on the production site, so localhost and preview deployments do not report. */
export function reportsOnProduction(): boolean {
  return typeof window !== "undefined" && isAnalyticsHost(window.location.hostname);
}

export function trackEvent(
  name: string,
  properties?: Record<string, string | number | boolean | null>,
) {
  if (!reportsOnProduction()) return;
  track(name, properties);
  const gtag = (window as Window & { gtag?: Gtag }).gtag;
  gtag?.("event", name, properties ?? {});
}
