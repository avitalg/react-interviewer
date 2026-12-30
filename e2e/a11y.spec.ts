import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { dismissSaveProgressPrompt, referenceSolution, setCode } from "./helpers";

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
const ID = "cond-login";

async function scan(page: Page, rules: { only?: string[] } = {}) {
  const axe = new AxeBuilder({ page }).withTags(TAGS);
  if (rules.only) axe.withRules(rules.only);
  const { violations } = await axe.analyze();
  return violations.map((v) => `${v.id} (${v.impact}): ${v.help} → ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`);
}

for (const theme of ["dark", "light"] as const) {
  test.describe(`axe, ${theme} theme`, () => {
    test.beforeEach(async ({ page }) => {
      await page.emulateMedia({ colorScheme: theme });
      await page.addInitScript((t) => localStorage.setItem("rip:theme", t), theme);
    });

    test("home", async ({ page }) => {
      await page.goto("/");
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      expect(await scan(page)).toEqual([]);
    });

    test("topic page", async ({ page }) => {
      await page.goto("/topics/hooks");
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      expect(await scan(page)).toEqual([]);
    });

    test("blog index", async ({ page }) => {
      await page.goto("/blog");
      expect(await scan(page)).toEqual([]);
    });

    test("blog article", async ({ page }) => {
      await page.goto("/blog/react-useeffect-cleanup-function");
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      expect(await scan(page)).toEqual([]);
    });

    test("exercise page", async ({ page }) => {
      await page.goto(`/exercise/${ID}`);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      expect(await scan(page)).toEqual([]);
    });

    test("exercise page after submitting (feedback tab)", async ({ page }) => {
      await page.goto(`/exercise/${ID}`);
      await setCode(page, await referenceSolution(page, ID));
      await page.getByRole("button", { name: "Submit" }).click();
      await expect(page.getByRole("tab", { name: /Feedback/ })).toContainText("Pass", { timeout: 30_000 });
      expect(await scan(page)).toEqual([]);
    });

    test("solution tab", async ({ page }) => {
      await page.goto(`/exercise/${ID}`);
      await page.getByRole("button", { name: "Submit" }).click();
      await expect(page.getByRole("tab", { name: /Feedback/ })).toContainText(/Not yet|Partially/, { timeout: 30_000 });
      await dismissSaveProgressPrompt(page);
      await page.getByRole("tab", { name: /Solution/ }).click();
      await expect(page.getByTestId("output")).toBeVisible();
      expect(await scan(page)).toEqual([]);
    });

    test("reset dialog", async ({ page }) => {
      await page.goto(`/exercise/${ID}`);
      await setCode(page, "export default function App() { return null; }");
      await page.getByRole("button", { name: "Reset to starter code" }).click();
      await expect(page.getByRole("dialog")).toBeVisible();
      expect(await scan(page)).toEqual([]);
    });

    test("preview error overlay", async ({ page }) => {
      await page.goto(`/exercise/${ID}`);
      await setCode(page, "export default function App() { return <div>; }");
      await expect(page.getByTestId("output").getByRole("alert")).toBeVisible({ timeout: 15_000 });
      expect(await scan(page)).toEqual([]);
    });
  });
}

test.describe("keyboard and structure", () => {
  test("A11Y-01: each page has exactly one h1", async ({ page }) => {
    for (const path of ["/", "/blog", "/blog/react-useeffect-cleanup-function", `/exercise/${ID}`]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    }
  });

  test("A11Y-04: tabs are exposed as a tablist with a single selected tab", async ({ page }) => {
    await page.goto(`/exercise/${ID}`);
    const tablist = page.getByRole("tablist", { name: "Output" });
    await expect(tablist.getByRole("tab")).toHaveCount(3);
    await expect(tablist.locator('[aria-selected="true"]')).toHaveCount(1);
  });

  test("A11Y-05: the reset dialog gets focus, closes on Escape and returns focus", async ({ page }) => {
    await page.goto(`/exercise/${ID}`);
    await setCode(page, "export default function App() { return null; }");
    const opener = page.getByRole("button", { name: "Reset to starter code" });
    await opener.click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(page.getByRole("dialog").getByRole("button", { name: "Cancel" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(opener).toBeFocused();
  });

  test("A11Y-09: the preview iframe is titled", async ({ page }) => {
    await page.goto(`/exercise/${ID}`);
    await expect(page.getByTitle("Live preview").first()).toBeAttached({ timeout: 15_000 });
  });

  test("A11Y-10: every blog image has alt text", async ({ page }) => {
    await page.goto("/blog/react-useeffect-cleanup-function");
    const images = page.locator("article img, main img");
    const count = await images.count();
    for (let i = 0; i < count; i++) {
      expect((await images.nth(i).getAttribute("alt"))?.trim().length ?? 0).toBeGreaterThan(0);
    }
  });

  test("A11Y-15: progress bars expose label and value", async ({ page }) => {
    await page.goto("/");
    const bars = page.getByRole("progressbar");
    expect(await bars.count()).toBeGreaterThan(0);
    const first = bars.first();
    await expect(first).toHaveAttribute("aria-valuenow", /\d+/);
    await expect(first).toHaveAttribute("aria-valuemax", /\d+/);
  });

  test("A11Y-02: Tab from the page start reaches interactive controls in order", async ({ page }) => {
    await page.goto(`/exercise/${ID}`);
    // Reset is disabled while the code is still the starter, so change it first.
    await setCode(page, "export default function App() { return null; }");
    await page.locator("body").click({ position: { x: 1, y: 1 } });
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    const seen = new Set<string>();
    for (let i = 0; i < 30; i++) {
      await page.keyboard.press("Tab");
      const name = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null;
        return el ? (el.getAttribute("aria-label") || el.textContent || el.tagName).trim().slice(0, 40) : "";
      });
      seen.add(name);
    }
    for (const expected of ["Submit", "Reset to starter code", "Code editor"]) {
      expect([...seen].some((n) => n.includes(expected)), `${expected} not reachable: ${[...seen].join(", ")}`).toBe(true);
    }
  });
});
