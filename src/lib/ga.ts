import { productionSiteUrl } from "@/lib/site";

export const GA_MEASUREMENT_ID = "G-XMPHCPEZWJ";

/** The production domain without `www.`, e.g. `reactinterviewer.com`. */
export const analyticsDomain = new URL(productionSiteUrl).hostname.replace(/^www\./, "");

const domainPattern = `(^|\\.)${analyticsDomain.replace(/\./g, "\\.")}$`;

/** Only the production site (and its subdomains) reports to Google Analytics, not localhost, Playwright runs or preview deployments. */
export function isAnalyticsHost(hostname: string): boolean {
  return new RegExp(domainPattern).test(hostname);
}

/**
 * Inline script for `<head>`: on a non-production host it does nothing, so `window.gtag` stays undefined and
 * `trackEvent` quietly skips Google Analytics. Otherwise it sets up gtag and loads the library.
 */
export const gaInitScript = `(function(){if(!/${domainPattern}/.test(location.hostname))return;window.dataLayer=window.dataLayer||[];var gtag=window.gtag=function(){window.dataLayer.push(arguments);};gtag('js',new Date());gtag('config','${GA_MEASUREMENT_ID}');var s=document.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}';document.head.appendChild(s);})();`;
