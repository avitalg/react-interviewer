"use client";

import { Analytics, type BeforeSendEvent } from "@vercel/analytics/next";
import { reportsOnProduction } from "@/lib/analytics";

function productionOnly(event: BeforeSendEvent): BeforeSendEvent | null {
  return reportsOnProduction() ? event : null;
}

/** Page views are sent only from the production site. */
export function SiteAnalytics() {
  return <Analytics beforeSend={productionOnly} />;
}
