"use client";

import { useEffect, useRef, type MouseEvent, type ReactNode } from "react";
import { trackEvent } from "@/lib/analytics";

/** How far through the article body a reader has scrolled, in percent. Each is reported once per visit. */
export const SCROLL_MILESTONES = [25, 50, 75, 90] as const;

/**
 * Measures how people use a blog article, without touching the (server-rendered) markdown:
 *  - `blog_exercise_click`: a link to an exercise, with where on the page it was (`placement`).
 *  - `blog_link_click`: a link to another article or page.
 *  - `blog_outbound_click`: a link to another site.
 *  - `blog_toc_click`: a table-of-contents link.
 *  - `blog_scroll`: 25 / 50 / 75 / 90% of the article body reached.
 * Wrap the article in an element with `data-track="<placement>"` to label links inside it; unlabeled links count as "body".
 */
export function ArticleTracker({ slug, children }: { slug: string; children: ReactNode }) {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const body = rootRef.current?.querySelector("article");
    if (!body) return;
    const reached = new Set<number>();
    let frame = 0;

    const measure = () => {
      frame = 0;
      const rect = body.getBoundingClientRect();
      if (rect.height <= 0) return;
      const progress = ((window.innerHeight - rect.top) / rect.height) * 100;
      for (const milestone of SCROLL_MILESTONES) {
        if (progress >= milestone && !reached.has(milestone)) {
          reached.add(milestone);
          trackEvent("blog_scroll", { article_slug: slug, percent: milestone });
        }
      }
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(measure);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    measure();
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [slug]);

  const onClick = (event: MouseEvent<HTMLDivElement>) => {
    const anchor = event.target instanceof Element ? event.target.closest("a") : null;
    const href = anchor?.getAttribute("href");
    if (!anchor || !href) return;
    const placement = anchor.closest("[data-track]")?.getAttribute("data-track") ?? "body";
    const exercise = href.match(/^\/exercise\/([^/?#]+)/);

    if (exercise) {
      trackEvent("blog_exercise_click", { article_slug: slug, exercise_id: exercise[1], placement });
    } else if (href.startsWith("#")) {
      trackEvent("blog_toc_click", { article_slug: slug, section: href.slice(1) });
    } else if (/^https?:\/\//.test(href)) {
      trackEvent("blog_outbound_click", { article_slug: slug, href, placement });
    } else {
      trackEvent("blog_link_click", { article_slug: slug, href, placement });
    }
  };

  return (
    // Event delegation keeps the server-rendered article untouched. Clicks only observe; they never block navigation.
    <div ref={rootRef} onClick={onClick}>
      {children}
    </div>
  );
}
