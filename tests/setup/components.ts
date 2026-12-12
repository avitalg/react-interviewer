import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";

// Node 25+ ships its own global `localStorage`, which can shadow jsdom's and lack methods like `clear`
// (without --localstorage-file). Always use jsdom's real Storage so tests behave the same on every Node.
function ensureJsdomStorage() {
  if (typeof globalThis.localStorage?.clear === "function") return;
  const real = (globalThis as { jsdom?: { window: Window } }).jsdom?.window.localStorage;
  if (!real) throw new Error("Neither Node's nor jsdom's localStorage is usable");
  Object.defineProperty(globalThis, "localStorage", { value: real, configurable: true, writable: true });
}
ensureJsdomStorage();

// Analytics is a side effect we never want in tests.
vi.mock("@/lib/analytics", () => ({ trackEvent: vi.fn() }));

beforeEach(() => {
  localStorage.clear();
  document.documentElement.className = "dark";
  // Wide by default; override with `window.matchMedia = ...` in a test.
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      matches: query.includes("min-width: 1024px"),
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
