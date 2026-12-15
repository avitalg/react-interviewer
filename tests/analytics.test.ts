import { beforeEach, describe, expect, it, vi } from "vitest";

const { track } = vi.hoisted(() => ({ track: vi.fn() }));

vi.mock("@vercel/analytics", () => ({ track }));

import { reportsOnProduction, trackEvent } from "@/lib/analytics";

function setHost(hostname: string, gtag?: ReturnType<typeof vi.fn>) {
  vi.stubGlobal("window", { location: { hostname }, gtag });
}

describe("reportsOnProduction", () => {
  it("is true on the production site", () => {
    setHost("www.reactinterviewer.com");
    expect(reportsOnProduction()).toBe(true);
  });

  it.each(["localhost", "127.0.0.1", "my-preview.vercel.app"])("is false on %s", (hostname) => {
    setHost(hostname);
    expect(reportsOnProduction()).toBe(false);
  });
});

describe("trackEvent", () => {
  beforeEach(() => {
    track.mockClear();
  });

  it("reports to Vercel Analytics and Google Analytics on the production site", () => {
    const gtag = vi.fn();
    setHost("www.reactinterviewer.com", gtag);
    trackEvent("exercise_open", { exercise_id: "ex" });
    expect(track).toHaveBeenCalledWith("exercise_open", { exercise_id: "ex" });
    expect(gtag).toHaveBeenCalledWith("event", "exercise_open", { exercise_id: "ex" });
  });

  it.each(["localhost", "my-preview.vercel.app"])("does not report from %s", (hostname) => {
    const gtag = vi.fn();
    setHost(hostname, gtag);
    trackEvent("exercise_open", { exercise_id: "ex" });
    expect(track).not.toHaveBeenCalled();
    expect(gtag).not.toHaveBeenCalled();
  });
});
