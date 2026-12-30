import type { Exercise } from "../types";
import type { MockResponse, TestApi } from "@/sandbox/types";

export const fetchingExercises: Exercise[] = [
  {
    id: "fetch-users",
    topic: "fetching",
    title: "Fetch with loading and error states",
    difficulty: "Easy",
    solutionExplanation: `Fetch once on mount in an effect. Track \`loading\`, \`error\`, and the list as three pieces of state, and check \`res.ok\` because \`fetch\` doesn't throw on 404/500. Retry clears the error and runs the request again.`,

    description: `Load a list of users from \`/api/users\` (a fake API that runs inside the preview). Real requests can be slow or fail, so handle all three states: **loading**, **error** and **success**.

Note that \`fetch\` only rejects on network errors. A \`500\` response resolves normally, so check \`response.ok\`.`,
    requirements: [
      { id: "fetch", text: "Fetch `/api/users` once when the component mounts and render each user's `name` in an `<li>`." },
      { id: "loading", text: "Show `Loading…` while the request is in flight." },
      { id: "error", text: "If the request fails or the response isn't OK, show `Something went wrong` instead of the list." },
      { id: "retry", text: "The error state has a **Retry** button that fetches again." },
    ],
    mockApi: (url) => {
      if (url.pathname !== "/api/users") return { status: 404, body: { error: "Not found" } };
      return {
        delay: 400,
        body: [
          { id: 1, name: "Ada Lovelace" },
          { id: 2, name: "Alan Turing" },
          { id: 3, name: "Grace Hopper" },
        ],
      };
    },
    starterCode: `import { useEffect, useState } from 'react';

export default function App() {
  const [users, setUsers] = useState([]);

  useEffect(() => {
    fetch('/api/users')
      .then((response) => response.json())
      .then((data) => setUsers(data));
  }, []);

  return (
    <ul>
      {users.map((user) => (
        <li key={user.id}>{user.name}</li>
      ))}
    </ul>
  );
}
`,
    referenceSolution: `import { useEffect, useState } from 'react';

export default function App() {
  const [users, setUsers] = useState([]);
  const [status, setStatus] = useState('loading');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let ignore = false;
    setStatus('loading');
    fetch('/api/users')
      .then((response) => {
        if (!response.ok) throw new Error('Request failed with status ' + response.status);
        return response.json();
      })
      .then((data) => {
        if (ignore) return;
        setUsers(data);
        setStatus('success');
      })
      .catch(() => {
        if (!ignore) setStatus('error');
      });
    return () => {
      ignore = true;
    };
  }, [attempt]);

  if (status === 'loading') return <p>Loading…</p>;

  if (status === 'error') {
    return (
      <div>
        <p>Something went wrong</p>
        <button onClick={() => setAttempt(attempt + 1)}>Retry</button>
      </div>
    );
  }

  return (
    <ul>
      {users.map((user) => (
        <li key={user.id}>{user.name}</li>
      ))}
    </ul>
  );
}
`,
    checks: [
      {
        id: "fetch",
        requirementId: "fetch",
        label: "Fetches /api/users once and shows names",
        kind: "runtime",
        async run(t: TestApi) {
          const users = [
            { id: 1, name: "Ada Lovelace" },
            { id: 2, name: "Alan Turing" },
          ];
          t.mockFetch(() => ({ body: users, delay: 20 }));
          await t.render();
          await t.waitFor(() => t.expect(t.screen.$$("li").length, "Users rendered").toBe(2));
          t.expect(t.screen.$$("li").map((li) => li.textContent?.trim()), "User names").toEqual(["Ada Lovelace", "Alan Turing"]);
          await t.sleep(50);
          t.expect(t.fetchCalls.map((call) => call.url), "Requests made").toEqual(["/api/users"]);
        },
      },
      {
        id: "loading",
        requirementId: "loading",
        label: "Shows Loading… while fetching",
        kind: "runtime",
        async run(t: TestApi) {
          t.mockFetch(() => ({ body: [{ id: 1, name: "Ada Lovelace" }], delay: 150 }));
          await t.render();
          t.assert(t.screen.queryByText(/Loading/), 'Show "Loading…" while the request is in flight.');
          await t.waitFor(() => t.assert(t.screen.queryByText("Ada Lovelace"), "The user list should appear once loaded."));
          t.assert(!t.screen.queryByText(/Loading/), 'Hide "Loading…" once the data has arrived.');
        },
      },
      {
        id: "error",
        requirementId: "error",
        label: "Shows an error for a failed response",
        kind: "runtime",
        async run(t: TestApi) {
          t.mockFetch(() => ({ status: 500, body: { error: "Internal error" } }));
          await t.render();
          await t.waitFor(() => t.assert(t.screen.queryByText("Something went wrong"), 'A 500 response should show "Something went wrong" (check response.ok).'));
          t.assert(!t.screen.queryByText(/Loading/), 'Hide "Loading…" once the request has failed.');
        },
      },
      {
        id: "retry",
        requirementId: "retry",
        label: "Retry fetches again",
        kind: "runtime",
        async run(t: TestApi) {
          let failing = true;
          t.mockFetch(() => (failing ? { status: 503 } : { body: [{ id: 1, name: "Ada Lovelace" }] }));
          await t.render();
          const retry = await t.waitFor(() => t.screen.getByRole("button", { name: "Retry" }), {
            message: 'After a failed request, show a "Retry" button.',
          });
          failing = false;
          await t.click(retry);
          await t.waitFor(() => t.assert(t.screen.queryByText("Ada Lovelace"), "After Retry succeeds, show the users."));
          t.expect(t.fetchCalls.length, "Requests made").toBe(2);
        },
      },
    ],
  },
  {
    id: "fetch-pagination",
    topic: "fetching",
    title: "Paginated posts",
    difficulty: "Medium",
    solutionExplanation: `Keep \`page\` in state and fetch \`/api/posts?page=\${page}\` in an effect that depends on it. Disable Previous on page 1 and Next on the last page using \`totalPages\` from the response, and show a loading state while a page is in flight.`,

    description: `Show posts from \`/api/posts?page=N\`, which responds with \`{ posts: [{ id, title }], totalPages }\`.

The starter code fetches only once, because its effect has an empty dependency array even though it uses \`page\`.`,
    requirements: [
      { id: "fetch", text: "Fetch `/api/posts?page=<page>` for the current page and render the post titles in `<li>` elements." },
      { id: "navigate", text: "**Next** and **Previous** change the page, and the posts update to match. Show `Page N of M` using `totalPages` from the response." },
      { id: "bounds", text: "**Previous** is disabled on the first page and **Next** on the last page." },
      { id: "loading", text: "Show `Loading…` while a page is loading." },
    ],
    mockApi: (url) => {
      if (url.pathname !== "/api/posts") return { status: 404, body: { error: "Not found" } };
      const page = Number(url.searchParams.get("page") ?? "1");
      if (!(page >= 1 && page <= 3)) return { status: 400, body: { error: "Invalid page" } };
      const posts = [1, 2, 3].map((i) => {
        const id = (page - 1) * 3 + i;
        return { id, title: "Post " + id };
      });
      return { delay: 120, body: { posts, totalPages: 3 } };
    },
    starterCode: `import { useEffect, useState } from 'react';

export default function App() {
  const [page, setPage] = useState(1);
  const [posts, setPosts] = useState([]);

  useEffect(() => {
    fetch('/api/posts?page=' + page)
      .then((response) => response.json())
      .then((data) => setPosts(data.posts));
  }, []);

  return (
    <div>
      <ul>
        {posts.map((post) => (
          <li key={post.id}>{post.title}</li>
        ))}
      </ul>
      <button onClick={() => setPage(page - 1)}>Previous</button>
      <span> Page {page} of 3 </span>
      <button onClick={() => setPage(page + 1)}>Next</button>
    </div>
  );
}
`,
    referenceSolution: `import { useEffect, useState } from 'react';

export default function App() {
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ posts: [], totalPages: 1 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let ignore = false;
    setLoading(true);
    fetch('/api/posts?page=' + page)
      .then((response) => response.json())
      .then((result) => {
        if (ignore) return;
        setData(result);
        setLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, [page]);

  return (
    <div>
      {loading ? (
        <p>Loading…</p>
      ) : (
        <ul>
          {data.posts.map((post) => (
            <li key={post.id}>{post.title}</li>
          ))}
        </ul>
      )}
      <button onClick={() => setPage(page - 1)} disabled={page === 1}>Previous</button>
      <span> Page {page} of {data.totalPages} </span>
      <button onClick={() => setPage(page + 1)} disabled={page === data.totalPages}>Next</button>
    </div>
  );
}
`,
    checks: [
      {
        id: "fetch",
        requirementId: "fetch",
        label: "Loads the first page",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          await t.waitFor(() => t.expect(t.screen.$$("li").map((li) => li.textContent?.trim()), "Posts on page 1").toEqual(["Post 1", "Post 2", "Post 3"]));
          t.expect(t.fetchCalls[0]?.url, "First request").toBe("/api/posts?page=1");
        },
      },
      {
        id: "navigate",
        requirementId: "navigate",
        label: "Next and Previous load the right page",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          await t.waitFor(() => t.assert(t.screen.queryByText("Post 1"), "Page 1 should load."));
          await t.click(t.screen.getByRole("button", { name: "Next" }));
          await t.waitFor(() => t.expect(t.screen.$$("li").map((li) => li.textContent?.trim()), "Posts after clicking Next").toEqual(["Post 4", "Post 5", "Post 6"]));
          t.assert(t.screen.queryByText("Page 2 of 3"), 'Show "Page 2 of 3" on the second page.');
          await t.click(t.screen.getByRole("button", { name: "Previous" }));
          await t.waitFor(() => t.expect(t.screen.$$("li").map((li) => li.textContent?.trim()), "Posts after clicking Previous").toEqual(["Post 1", "Post 2", "Post 3"]));
        },
      },
      {
        id: "bounds",
        requirementId: "bounds",
        label: "Buttons are disabled at the ends",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          await t.waitFor(() => t.assert(t.screen.queryByText("Post 1"), "Page 1 should load."));
          const previous = () => t.screen.getByRole("button", { name: "Previous" }) as HTMLButtonElement;
          const next = () => t.screen.getByRole("button", { name: "Next" }) as HTMLButtonElement;
          t.assert(previous().disabled, "Previous should be disabled on page 1.");
          await t.click(next());
          await t.waitFor(() => t.assert(t.screen.queryByText("Post 4"), "Page 2 should load."));
          await t.click(next());
          await t.waitFor(() => t.assert(t.screen.queryByText("Post 7"), "Page 3 should load."));
          t.assert(next().disabled, "Next should be disabled on the last page (3 of 3).");
          t.assert(!previous().disabled, "Previous should be enabled on the last page.");
        },
      },
      {
        id: "loading",
        requirementId: "loading",
        label: "Shows Loading… between pages",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          t.assert(t.screen.queryByText(/Loading/), 'Show "Loading…" while the first page loads.');
          await t.waitFor(() => t.assert(t.screen.queryByText("Post 1"), "Page 1 should load."));
          await t.click(t.screen.getByRole("button", { name: "Next" }));
          t.assert(t.screen.queryByText(/Loading/), 'Show "Loading…" while the next page loads.');
          await t.waitFor(() => t.assert(t.screen.queryByText("Post 4"), "Page 2 should load."));
        },
      },
      { id: "deps", requirementId: "fetch", label: "Effect dependencies are complete", kind: "static", rule: { rule: "effectDepsComplete" } },
    ],
  },
  {
    id: "fetch-search-abort",
    topic: "fetching",
    title: "Search with request cancellation",
    difficulty: "Hard",
    solutionExplanation: `Fetch in an effect that depends on the query, and skip empty input. Create an \`AbortController\` and abort it in the cleanup so a slow earlier response can't overwrite newer results. Ignore \`AbortError\` in the catch so cancelled requests don't look like failures.`,

    description: `Search \`/api/search?q=…\` (responds with \`{ results: string[] }\`) as the user types.

This fake API answers **shorter queries more slowly**, like a real search over more results. Without cancellation, the response for \`r\` can arrive after the one for \`rea\` and overwrite it: a **race condition**. Cancel stale requests with an \`AbortController\`.`,
    requirements: [
      { id: "search", text: "Typing in the input (placeholder `Search frameworks`) fetches `/api/search?q=<query>` and renders the results as `<li>` elements." },
      { id: "empty", text: "Don't send a request for an empty query." },
      { id: "abort", text: "Abort the previous request in the effect cleanup with `AbortController`, so only the latest query's results are shown." },
      { id: "states", text: "Show `No results` for an empty result list and `Something went wrong` for a failed request, but never show an error for an aborted request." },
    ],
    mockApi: (url): MockResponse => {
      if (url.pathname !== "/api/search") return { status: 404, body: { error: "Not found" } };
      const query = (url.searchParams.get("q") ?? "").toLowerCase();
      const names = ["React", "Redux", "Remix", "Svelte", "Angular", "Vue", "Preact", "Ember"];
      return {
        delay: Math.max(60, 360 - query.length * 100),
        body: { results: names.filter((name) => name.toLowerCase().includes(query)) },
      };
    },
    starterCode: `import { useEffect, useState } from 'react';

export default function App() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);

  useEffect(() => {
    fetch('/api/search?q=' + query)
      .then((response) => response.json())
      .then((data) => setResults(data.results));
  }, [query]);

  return (
    <div>
      <input placeholder="Search frameworks" value={query} onChange={(e) => setQuery(e.target.value)} />
      <ul>
        {results.map((name) => (
          <li key={name}>{name}</li>
        ))}
      </ul>
    </div>
  );
}
`,
    referenceSolution: `import { useEffect, useState } from 'react';

export default function App() {
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState({ status: 'idle', results: [] });
  const trimmed = query.trim();

  useEffect(() => {
    if (!trimmed) return;
    const controller = new AbortController();
    setSearch((current) => ({ ...current, status: 'loading' }));

    fetch('/api/search?q=' + encodeURIComponent(trimmed), { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error('Request failed with status ' + response.status);
        return response.json();
      })
      .then((data) => setSearch({ status: 'success', results: data.results }))
      .catch((error) => {
        if (error.name !== 'AbortError') setSearch({ status: 'error', results: [] });
      });

    return () => controller.abort();
  }, [trimmed]);

  return (
    <div>
      <input placeholder="Search frameworks" value={query} onChange={(e) => setQuery(e.target.value)} />
      {trimmed && search.status === 'loading' && <p>Searching…</p>}
      {trimmed && search.status === 'error' && <p>Something went wrong</p>}
      {trimmed && search.status === 'success' && search.results.length === 0 && <p>No results</p>}
      {trimmed && search.status === 'success' && (
        <ul>
          {search.results.map((name) => (
            <li key={name}>{name}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
`,
    checks: [
      {
        id: "search",
        requirementId: "search",
        label: "Shows results for the query",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          await t.type(t.screen.getByPlaceholderText("Search frameworks"), "re");
          await t.waitFor(() =>
            t.expect(t.screen.$$("li").map((li) => li.textContent?.trim()), 'Results for "re"').toEqual(["React", "Redux", "Remix", "Preact"]),
          );
          t.assert(t.fetchCalls.some((call) => call.url === "/api/search?q=re"), 'Expected a request to "/api/search?q=re".');
        },
      },
      {
        id: "empty",
        requirementId: "empty",
        label: "No request for an empty query",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          await t.sleep(50);
          t.expect(t.fetchCalls.length, "Requests sent with an empty query").toBe(0);
        },
      },
      {
        id: "race",
        requirementId: "abort",
        label: "Only the latest query's results are shown",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          await t.type(t.screen.getByPlaceholderText("Search frameworks"), "rea");
          await t.sleep(500);
          t.expect(t.screen.$$("li").map((li) => li.textContent?.trim()), 'Results after typing "rea" (a slower, older response overwrote them)').toEqual(["React", "Preact"]);
          t.assert(!t.screen.queryByText("Something went wrong"), "Aborted requests must not show an error. Ignore AbortError.");
        },
      },
      {
        id: "aborted",
        requirementId: "abort",
        label: "Stale requests are aborted",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          await t.type(t.screen.getByPlaceholderText("Search frameworks"), "re");
          t.assert(t.fetchCalls.length >= 2, "Typing two characters should start a request for each query.");
          t.assert(t.fetchCalls[0].signal, "Pass `{ signal: controller.signal }` to fetch.");
          t.assert(t.fetchCalls[0].signal.aborted, 'The request for "r" should be aborted once the query changes to "re".');
        },
      },
      {
        id: "states",
        requirementId: "states",
        label: "Shows No results and errors",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          const input = t.screen.getByPlaceholderText("Search frameworks");
          await t.type(input, "zzz");
          await t.waitFor(() => t.assert(t.screen.queryByText("No results"), 'Show "No results" when nothing matches.'));
          t.mockFetch(() => ({ status: 500, body: { error: "Internal error" } }));
          await t.clear(input);
          await t.type(input, "vue");
          await t.waitFor(() => t.assert(t.screen.queryByText("Something went wrong"), 'Show "Something went wrong" when the request fails.'));
        },
      },
    ],
  },
  {
    id: "fetch-infinite-scroll",
    topic: "fetching",
    title: "Infinite scroll",
    difficulty: "Medium",
    solutionExplanation: `Load page 1 on mount, then the next page from **Load more** or when a sentinel enters view. \`IntersectionObserver\` is the usual interview answer — observe \`data-testid="sentinel"\` and \`disconnect\` in the effect cleanup so the observer doesn't outlive the list.`,
    description: `\`GET /api/feed?page=\` returns \`{ items: string[], hasMore }\`. Page 1 has 3 items, page 2 has 3 more, then \`hasMore\` is false.

Load more as the user scrolls (IntersectionObserver on a sentinel) and with a **Load more** button.`,
    requirements: [
      { id: "page1", text: "Fetch page 1 on mount and render each item as an `<li>`. Show `Loading…` while a request is in flight." },
      { id: "more", text: "**Load more** fetches the next page and appends its items." },
      { id: "observer", text: "Observe `data-testid=\"sentinel\"` with `IntersectionObserver`. Disconnect the observer on unmount." },
    ],
    mockApi: (url) => {
      if (url.pathname !== "/api/feed") return { status: 404, body: { error: "Not found" } };
      const page = Number(url.searchParams.get("page") ?? "1");
      if (page === 1) return { delay: 80, body: { items: ["Item 1", "Item 2", "Item 3"], hasMore: true } };
      if (page === 2) return { delay: 80, body: { items: ["Item 4", "Item 5", "Item 6"], hasMore: false } };
      return { delay: 40, body: { items: [], hasMore: false } };
    },
    starterCode: `import { useEffect, useState } from 'react';

export default function App() {
  const [items, setItems] = useState([]);

  useEffect(() => {
    fetch('/api/feed?page=1')
      .then((res) => res.json())
      .then((data) => setItems(data.items));
  }, []);

  return (
    <div>
      <ul>
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
      <div data-testid="sentinel" />
      <button>Load more</button>
    </div>
  );
}
`,
    referenceSolution: `import { useEffect, useRef, useState } from 'react';

export default function App() {
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(false);
  const sentinelRef = useRef(null);
  const loadingRef = useRef(false);

  function loadPage(nextPage) {
    if (loadingRef.current) return;
    if (nextPage > 1 && !hasMore) return;
    loadingRef.current = true;
    setLoading(true);
    fetch('/api/feed?page=' + nextPage)
      .then((res) => res.json())
      .then((data) => {
        setItems((prev) => [...prev, ...data.items]);
        setHasMore(data.hasMore);
        setPage(nextPage);
        setLoading(false);
        loadingRef.current = false;
      });
  }

  useEffect(() => {
    loadPage(1);
  }, []);

  useEffect(() => {
    const node = sentinelRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) loadPage(page + 1);
    });
    io.observe(node);
    return () => io.disconnect();
  }, [page, hasMore]);

  return (
    <div>
      <ul>
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
      {loading && <p>Loading…</p>}
      <div ref={sentinelRef} data-testid="sentinel" />
      <button onClick={() => loadPage(page + 1)} disabled={loading || !hasMore}>
        Load more
      </button>
    </div>
  );
}
`,
    checks: [
      {
        id: "page1",
        requirementId: "page1",
        label: "Loads the first page",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          t.assert(t.screen.queryByText(/Loading/), 'Show "Loading…" while the first page loads.');
          await t.waitFor(() =>
            t.expect(t.screen.$$("li").map((li) => li.textContent?.trim()), "Items on page 1").toEqual(["Item 1", "Item 2", "Item 3"]),
          );
        },
      },
      {
        id: "more",
        requirementId: "more",
        label: "Load more appends the next page",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          await t.waitFor(() => t.expect(t.screen.$$("li").length, "Items after page 1").toBe(3));
          await t.click(t.screen.getByRole("button", { name: "Load more" }));
          t.assert(t.screen.queryByText(/Loading/), 'Show "Loading…" while the next page loads.');
          await t.waitFor(() =>
            t.expect(t.screen.$$("li").map((li) => li.textContent?.trim()), "Items after Load more").toEqual([
              "Item 1",
              "Item 2",
              "Item 3",
              "Item 4",
              "Item 5",
              "Item 6",
            ]),
          );
        },
      },
      {
        id: "observer",
        requirementId: "observer",
        label: "Observes the sentinel and disconnects",
        kind: "runtime",
        async run(t: TestApi) {
          let constructed = 0;
          let disconnected = 0;
          const Win = t.window as unknown as { IntersectionObserver: new (cb: unknown) => { observe: (n: unknown) => void; disconnect: () => void; unobserve: () => void } };
          Win.IntersectionObserver = class {
            constructor() {
              constructed += 1;
            }
            observe() {}
            unobserve() {}
            disconnect() {
              disconnected += 1;
            }
          };
          await t.render();
          await t.waitFor(() => t.expect(t.screen.$$("li").length, "Items").toBe(3));
          t.assert(constructed >= 1, "Construct an IntersectionObserver for the sentinel.");
          t.assert(t.screen.queryByTestId("sentinel"), 'Render an element with data-testid="sentinel".');
          await t.unmount();
          t.assert(disconnected >= 1, "Call observer.disconnect() in the effect cleanup.");
        },
      },
      { id: "has-cleanup", requirementId: "observer", label: "The observer effect returns a cleanup", kind: "static", rule: { rule: "effectHasCleanup" } },
    ],
  },
  {
    id: "fetch-optimistic-like",
    topic: "fetching",
    title: "Optimistic like button",
    difficulty: "Medium",
    solutionExplanation: `Flip \`aria-pressed\` immediately, then \`POST /api/like\`. If the response is ok, keep it; if it fails, roll back and show \`Could not save\`. That's the \`useOptimistic\` pattern with local state, which is what you need in React 18.`,
    description: `A **Like** button should feel instant. Update the UI first, then confirm with the server — and undo if the save fails.`,
    requirements: [
      { id: "toggle", text: "**Like** starts with `aria-pressed=\"false\"`. Clicking it immediately shows pressed and `POST`s `/api/like`." },
      { id: "keep", text: "A 200 response keeps the pressed state." },
      { id: "rollback", text: "A 500 response rolls back to not pressed and shows `Could not save`." },
    ],
    mockApi: (url) => {
      if (url.pathname !== "/api/like") return { status: 404, body: { error: "Not found" } };
      return { delay: 80, status: 200, body: { ok: true } };
    },
    starterCode: `import { useState } from 'react';

export default function App() {
  const [liked, setLiked] = useState(false);
  const [error, setError] = useState(null);

  async function like() {
    const res = await fetch('/api/like', { method: 'POST' });
    if (res.ok) setLiked(true);
    else setError('Could not save');
  }

  return (
    <div>
      <button aria-pressed={liked} onClick={like}>Like</button>
      {error && <p>{error}</p>}
    </div>
  );
}
`,
    referenceSolution: `import { useState } from 'react';

export default function App() {
  const [liked, setLiked] = useState(false);
  const [error, setError] = useState(null);

  async function like() {
    if (liked) return;
    setError(null);
    setLiked(true);
    const res = await fetch('/api/like', { method: 'POST' });
    if (!res.ok) {
      setLiked(false);
      setError('Could not save');
    }
  }

  return (
    <div>
      <button aria-pressed={liked} onClick={like}>Like</button>
      {error && <p>{error}</p>}
    </div>
  );
}
`,
    checks: [
      {
        id: "toggle",
        requirementId: "toggle",
        label: "Clicking Like is optimistic",
        kind: "runtime",
        async run(t: TestApi) {
          t.mockFetch(() => ({ delay: 80, status: 200, body: { ok: true } }));
          await t.render();
          const button = t.screen.getByRole("button", { name: "Like" });
          t.expect(button.getAttribute("aria-pressed"), "aria-pressed before click").toBe("false");
          await t.click(button);
          t.expect(button.getAttribute("aria-pressed"), "aria-pressed right after click").toBe("true");
          t.assert(
            t.fetchCalls.some((call) => call.url === "/api/like" && (call.init?.method ?? "GET").toUpperCase() === "POST"),
            "POST /api/like after clicking Like.",
          );
        },
      },
      {
        id: "keep",
        requirementId: "keep",
        label: "A 200 keeps it pressed",
        kind: "runtime",
        async run(t: TestApi) {
          t.mockFetch(() => ({ delay: 40, status: 200, body: { ok: true } }));
          await t.render();
          const button = t.screen.getByRole("button", { name: "Like" });
          await t.click(button);
          await t.waitFor(() => t.expect(button.getAttribute("aria-pressed"), "aria-pressed after 200").toBe("true"));
        },
      },
      {
        id: "rollback",
        requirementId: "rollback",
        label: "A 500 rolls back and shows an error",
        kind: "runtime",
        async run(t: TestApi) {
          t.mockFetch(() => ({ delay: 40, status: 500, body: { error: "nope" } }));
          await t.render();
          const button = t.screen.getByRole("button", { name: "Like" });
          await t.click(button);
          await t.waitFor(() => {
            t.expect(button.getAttribute("aria-pressed"), "aria-pressed after 500").toBe("false");
            t.assert(t.screen.queryByText("Could not save"), 'Show "Could not save" when the request fails.');
          });
        },
      },
    ],
  },
  {
    id: "fetch-user-posts",
    topic: "fetching",
    title: "Dependent fetch for a user's posts",
    difficulty: "Hard",
    solutionExplanation: `Fetch the user list once. When \`userId\` changes, fetch that user's posts in an effect that depends on \`userId\`, and ignore a response that arrives after the selection changed. Clear the previous posts so you never show the wrong user's list.`,
    description: `Load users from \`/api/users\`, then load the selected user's posts from \`/api/users/:id/posts\`.

The posts request **depends** on the selected user. If the user switches quickly, a slow earlier response must not overwrite the newer list.`,
    requirements: [
      { id: "users", text: "On mount, fetch `/api/users` and render a button per user name. The first user starts selected." },
      { id: "posts", text: "Fetch `/api/users/<id>/posts` for the selected user and render each post title in an `<li>`." },
      { id: "switch", text: "Choosing another user loads that user's posts. Show `Loading posts…` while the posts request is in flight." },
      { id: "stale", text: "If the selection changes before the previous posts response arrives, ignore the stale response." },
    ],
    mockApi: (url): MockResponse => {
      if (url.pathname === "/api/users") {
        return {
          delay: 20,
          body: [
            { id: "ada", name: "Ada" },
            { id: "grace", name: "Grace" },
          ],
        };
      }
      if (url.pathname === "/api/users/ada/posts") {
        return { delay: 80, body: [{ id: 1, title: "Notes on the engine" }] };
      }
      if (url.pathname === "/api/users/grace/posts") {
        return { delay: 20, body: [{ id: 2, title: "Compiler notes" }] };
      }
      return { status: 404, body: { error: "Not found" } };
    },
    starterCode: `import { useEffect, useState } from 'react';

export default function App() {
  const [users, setUsers] = useState([]);

  useEffect(() => {
    fetch('/api/users')
      .then((response) => response.json())
      .then(setUsers);
  }, []);

  return (
    <div>
      {users.map((user) => (
        <button key={user.id}>{user.name}</button>
      ))}
    </div>
  );
}
`,
    referenceSolution: `import { useEffect, useState } from 'react';

export default function App() {
  const [users, setUsers] = useState([]);
  const [userId, setUserId] = useState(null);
  const [posts, setPosts] = useState([]);
  const [loadingPosts, setLoadingPosts] = useState(false);

  useEffect(() => {
    fetch('/api/users')
      .then((response) => response.json())
      .then((data) => {
        setUsers(data);
        setUserId(data[0]?.id ?? null);
      });
  }, []);

  useEffect(() => {
    if (!userId) return;
    let ignore = false;
    setLoadingPosts(true);
    setPosts([]);
    fetch('/api/users/' + userId + '/posts')
      .then((response) => response.json())
      .then((data) => {
        if (!ignore) {
          setPosts(data);
          setLoadingPosts(false);
        }
      });
    return () => {
      ignore = true;
    };
  }, [userId]);

  return (
    <div>
      {users.map((user) => (
        <button key={user.id} onClick={() => setUserId(user.id)}>
          {user.name}
        </button>
      ))}
      {loadingPosts && <p>Loading posts…</p>}
      <ul>
        {posts.map((post) => (
          <li key={post.id}>{post.title}</li>
        ))}
      </ul>
    </div>
  );
}
`,
    checks: [
      {
        id: "users",
        requirementId: "users",
        label: "Loads users and selects the first",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          await t.waitFor(() => t.assert(t.screen.queryByRole("button", { name: "Ada" }), "Ada should appear after users load."));
          t.assert(t.screen.queryByRole("button", { name: "Grace" }), "Grace should appear after users load.");
          t.assert(t.fetchCalls.some((call) => call.url === "/api/users"), 'Expected a request to "/api/users".');
        },
      },
      {
        id: "posts",
        requirementId: "posts",
        label: "Loads the first user's posts",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          await t.waitFor(() =>
            t.expect(t.screen.$$("li").map((li) => li.textContent?.trim()), "Ada's posts").toEqual(["Notes on the engine"]),
          );
          t.assert(
            t.fetchCalls.some((call) => call.url === "/api/users/ada/posts"),
            'Expected a request to "/api/users/ada/posts".',
          );
        },
      },
      {
        id: "switch",
        requirementId: "switch",
        label: "Switching users loads the new posts",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          await t.waitFor(() => t.assert(t.screen.queryByText("Notes on the engine"), "Ada's post should load first."));
          await t.click(t.screen.getByRole("button", { name: "Grace" }));
          t.assert(t.screen.queryByText("Loading posts…"), 'Show "Loading posts…" after switching users.');
          await t.waitFor(() =>
            t.expect(t.screen.$$("li").map((li) => li.textContent?.trim()), "Grace's posts").toEqual(["Compiler notes"]),
          );
        },
      },
      {
        id: "stale",
        requirementId: "stale",
        label: "A slow previous response is ignored",
        kind: "runtime",
        async run(t: TestApi) {
          t.mockFetch((url) => {
            if (url.pathname === "/api/users") {
              return {
                delay: 10,
                body: [
                  { id: "ada", name: "Ada" },
                  { id: "grace", name: "Grace" },
                ],
              };
            }
            if (url.pathname === "/api/users/ada/posts") {
              return { delay: 120, body: [{ id: 1, title: "Notes on the engine" }] };
            }
            if (url.pathname === "/api/users/grace/posts") {
              return { delay: 20, body: [{ id: 2, title: "Compiler notes" }] };
            }
            return { status: 404, body: { error: "Not found" } };
          });
          await t.render();
          await t.waitFor(() => t.assert(t.screen.queryByRole("button", { name: "Grace" }), "Users should load."));
          await t.click(t.screen.getByRole("button", { name: "Grace" }));
          await t.sleep(180);
          t.expect(t.screen.$$("li").map((li) => li.textContent?.trim()), "Posts after a stale Ada response").toEqual(["Compiler notes"]);
        },
      },
      { id: "effect", requirementId: "posts", label: "Fetches posts in an effect", kind: "static", rule: { rule: "usesHook", hook: "useEffect", min: 1 } },
    ],
  },
];
