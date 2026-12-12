import Link from "next/link";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ArticleTracker } from "@/components/blog/ArticleTracker";
import { trackEvent } from "@/lib/analytics";

const tracked = vi.mocked(trackEvent);

function setup() {
  return render(
    <ArticleTracker slug="react-interview-questions">
      <div data-track="header_cta">
        <Link href="/exercise/state-counter">Try the counter</Link>
      </div>
      <nav>
        <a href="#state-questions">State questions</a>
      </nav>
      <article>
        <Link href="/exercise/lists-users">Users list</Link>
        <Link href="/blog/react-list-keys">Why index as key fails</Link>
        <a href="https://react.dev/learn">React docs</a>
        <p>
          Some <strong>bold</strong> text <Link href="/exercise/hooks-use-toggle"><code>useToggle</code></Link>
        </p>
      </article>
      <section data-track="practice_list">
        <Link href="/exercise/fetch-users">Fetch users</Link>
      </section>
    </ArticleTracker>,
  );
}

/** Pretend the article body is `height` px tall and its top edge is at `top` px in a 1000px-high window. */
async function scrollTo(top: number, height = 2000, article = document.querySelector("article")!) {
  article.getBoundingClientRect = () => ({ top, height, bottom: top + height, left: 0, right: 0, width: 0, x: 0, y: top, toJSON: () => ({}) });
  await act(async () => {
    window.dispatchEvent(new Event("scroll"));
  });
}

beforeEach(() => {
  tracked.mockClear();
  vi.stubGlobal("innerHeight", 1000);
  // Like a browser, run the frame callback after the scroll handler has returned.
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    queueMicrotask(() => callback(0));
    return 1;
  });
  vi.stubGlobal("cancelAnimationFrame", () => {});
});

describe("link clicks", () => {
  it("reports an exercise click with where on the page it happened", () => {
    setup();
    fireEvent.click(screen.getByRole("link", { name: "Try the counter" }));
    fireEvent.click(screen.getByRole("link", { name: "Fetch users" }));
    fireEvent.click(screen.getByRole("link", { name: "Users list" }));
    expect(tracked.mock.calls).toEqual([
      ["blog_exercise_click", { article_slug: "react-interview-questions", exercise_id: "state-counter", placement: "header_cta" }],
      ["blog_exercise_click", { article_slug: "react-interview-questions", exercise_id: "fetch-users", placement: "practice_list" }],
      ["blog_exercise_click", { article_slug: "react-interview-questions", exercise_id: "lists-users", placement: "body" }],
    ]);
  });

  it("reports clicks on elements inside a link", () => {
    setup();
    fireEvent.click(screen.getByText("useToggle"));
    expect(tracked).toHaveBeenCalledWith("blog_exercise_click", expect.objectContaining({ exercise_id: "hooks-use-toggle" }));
  });

  it("tells articles, outbound links and the table of contents apart", () => {
    setup();
    fireEvent.click(screen.getByRole("link", { name: "Why index as key fails" }));
    fireEvent.click(screen.getByRole("link", { name: "React docs" }));
    fireEvent.click(screen.getByRole("link", { name: "State questions" }));
    expect(tracked.mock.calls).toEqual([
      ["blog_link_click", { article_slug: "react-interview-questions", href: "/blog/react-list-keys", placement: "body" }],
      ["blog_outbound_click", { article_slug: "react-interview-questions", href: "https://react.dev/learn", placement: "body" }],
      ["blog_toc_click", { article_slug: "react-interview-questions", section: "state-questions" }],
    ]);
  });

  it("ignores clicks that are not on a link", () => {
    setup();
    fireEvent.click(screen.getByText("bold"));
    expect(tracked).not.toHaveBeenCalled();
  });

  it("does not stop the link from navigating", () => {
    setup();
    const notPrevented = fireEvent.click(screen.getByRole("link", { name: "Users list" }));
    expect(notPrevented).toBe(true);
  });
});

describe("scroll depth", () => {
  it("reports nothing before the article is reached", async () => {
    setup();
    await scrollTo(1500);
    expect(tracked).not.toHaveBeenCalled();
  });

  it("reports each milestone once, in order, however often the user scrolls", async () => {
    setup();
    await scrollTo(500); // 25%
    await scrollTo(500);
    await scrollTo(0); // 50%
    await scrollTo(-500); // 75%
    await scrollTo(-800); // 90%
    await scrollTo(-1000); // 100%, still 90 only
    await scrollTo(0);
    expect(tracked.mock.calls.map((call) => call[1]?.percent)).toEqual([25, 50, 75, 90]);
    expect(tracked.mock.calls.every(([name]) => name === "blog_scroll")).toBe(true);
  });

  it("reports several milestones at once when a short article is already on screen", async () => {
    setup();
    await scrollTo(-2000, 600);
    expect(tracked.mock.calls.map((call) => call[1]?.percent)).toEqual([25, 50, 75, 90]);
  });

  it("stops listening when unmounted", async () => {
    const { unmount } = setup();
    const article = document.querySelector("article")!;
    unmount();
    await scrollTo(-1000, 2000, article);
    expect(tracked).not.toHaveBeenCalled();
  });
});
