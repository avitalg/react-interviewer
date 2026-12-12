import { describe, expect, it } from "vitest";
import { GA_MEASUREMENT_ID, gaInitScript, isAnalyticsHost } from "@/lib/ga";

/** Runs the inline <head> script against a fake page on `hostname` and reports what it did. */
function runInitScript(hostname: string) {
  const window: { dataLayer?: unknown[][]; gtag?: unknown } = {};
  const appended: { src?: string; async?: boolean }[] = [];
  const document = {
    createElement: () => ({}) as { src?: string; async?: boolean },
    head: { appendChild: (el: { src?: string; async?: boolean }) => appended.push(el) },
  };
  new Function("window", "document", "location", gaInitScript)(window, document, { hostname });
  return { window, scripts: appended };
}

describe("isAnalyticsHost", () => {
  it.each(["reactinterviewer.com", "www.reactinterviewer.com", "blog.reactinterviewer.com"])("reports from %s", (host) => {
    expect(isAnalyticsHost(host)).toBe(true);
  });

  it.each([
    "localhost",
    "127.0.0.1",
    "react-interviewer-git-branch-team.vercel.app",
    "reactinterviewer.com.evil.example",
    "notreactinterviewer.com",
    "reactinterviewer.co",
    "",
  ])("does not report from %s", (host) => {
    expect(isAnalyticsHost(host)).toBe(false);
  });
});

describe("GA init script", () => {
  it("sets up gtag and loads the library on the production site", () => {
    const { window, scripts } = runInitScript("www.reactinterviewer.com");
    expect(typeof window.gtag).toBe("function");
    expect(window.dataLayer?.map((entry) => entry[0])).toEqual(["js", "config"]);
    expect(window.dataLayer?.[1][1]).toBe(GA_MEASUREMENT_ID);
    expect(scripts).toEqual([{ async: true, src: `https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}` }]);
  });

  it.each(["localhost", "127.0.0.1", "my-preview.vercel.app", "reactinterviewer.com.evil.example"])(
    "does nothing on %s: no gtag, no data layer, no request",
    (host) => {
      const { window, scripts } = runInitScript(host);
      expect(window.gtag).toBeUndefined();
      expect(window.dataLayer).toBeUndefined();
      expect(scripts).toEqual([]);
    },
  );

  it("is valid on its own (no stray template syntax)", () => {
    expect(gaInitScript).not.toContain("${");
    expect(() => new Function(gaInitScript)).not.toThrow();
  });
});
