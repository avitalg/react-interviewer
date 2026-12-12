# Exercise submission test plan

How every exercise on the site is tested for **submission bugs**: a correct solution rejected (false negative), a wrong one accepted (false positive), or the submit flow itself misbehaving.

Scope: all 55 exercises, 204 requirements, 258 checks. Companion to [TEST_PLAN.md](TEST_PLAN.md), which covers the app itself.

## 1. How a submission works

`Submit` → `useReview.submit(code)` → Babel compile → static rules on the AST (`lib/checks/static.ts`) + runtime checks in a hidden sandbox iframe (`lib/sandbox-client.ts`) → `computeVerdict` → report. Verdict: **Pass** only when every check passes; **Partially correct** when at least half the checked requirements pass; otherwise **Not yet**. A compile error or a crash on first render blocks everything (all requirements fail). Progress (`recordSubmission`) never un-solves an exercise.

## 2. What is verified, and where

| ID | Check (for every exercise) | Where | Why it matters |
| --- | --- | --- | --- |
| EX-001 | The reference solution **passes**; the starter code **does not** | `tests/exercises.test.ts` | Basic contract of every exercise |
| EX-002 | The reference passes 3 times in a row | `tests/exercise-submissions.test.ts` | Catches timing-dependent (flaky) checks |
| EX-003 | Every requirement is `pass` for the reference; at least one is `fail` for the starter | same | Requirements map to checks correctly |
| EX-004 | Starter and reference **compile** | same | The preview and Submit work on first open |
| EX-005 | A correct solution still passes when written differently: CRLF line endings, tabs, leading comments / no trailing newline, `import React` + `React.useState`, function declaration with `export default Name` at the bottom | same | Real users don't format like the reference |
| EX-006 | Junk submissions never pass and never throw: empty, comment only, no default export, default export not a component, returns `null`, returns nothing, throws while rendering, syntax error, dynamic `import()` | same | Evaluator robustness |
| EX-007 | A compile error fails every requirement and reports line 1 | same | Error reporting |
| EX-008 | **Mutation tests**: remove one event handler at a time; remove a list `key`; remove an effect cleanup; remove a dependency array. The broken solution must not pass | same | Checks that don't actually check anything |
| EX-009 | Regression tests for the exact broken solutions that used to be accepted (see section 5) | same | Stops old gaps coming back |
| EX-010 | Data rules: every requirement has a check; a requirement naming `useMemo`, `useCallback`, `useRef`, `useReducer`, `useContext`, `React.memo`, `createContext`, a list `key` or a `key={…}` remount has a matching static check | same | Requirements can't silently go unchecked |
| EX-011 | Static-rule unit tests (cleanup detection, `componentHasKey`, …) | `tests/static.test.ts` | The rules themselves |
| EX-012 | Submit **every exercise in the real UI**: starter fails and unlocks the Solution tab; the reference passes and the status becomes *Solved*; a later failing attempt keeps it solved; progress survives a reload; no uncaught page errors | `e2e/all-exercises.spec.ts` | Real CodeMirror, real sandbox iframe, real Babel, real focus behaviour |
| EX-013 | Keyboard focus returns to **Submit** after checking | `e2e/exercise.spec.ts`, `tests/components/workspace.test.tsx` | Accessibility |

Run them: `npx vitest run tests/exercise-submissions.test.ts` (about 20 s) and `npx playwright test e2e/all-exercises.spec.ts` (about 1 min on 4 workers; build and start the app first, see section 7 of `TEST_PLAN.md`).

## 3. Exercise inventory

| Topic | Exercise id | Title | Level | Req. | Checks (static / runtime) | Mock API |
| --- | --- | --- | --- | --- | --- | --- |
| JSX & Components | `jsx-profile-card` | Profile card | Easy | 4 | 6 (2 / 4) | – |
| JSX & Components | `jsx-split-components` | Split a page into components | Easy | 3 | 7 (6 / 1) | – |
| JSX & Components | `jsx-star-rating` | Star rating display | Medium | 4 | 6 (2 / 4) | – |
| JSX & Components | `jsx-error-boundary` | Error boundary | Medium | 3 | 4 (2 / 2) | – |
| Props & Composition | `props-button-variants` | Button with variants | Easy | 4 | 5 (2 / 3) | – |
| Props & Composition | `props-card-children` | Card with children and a footer slot | Medium | 4 | 4 (1 / 3) | – |
| Props & Composition | `props-compound-tabs` | Compound Tabs component | Hard | 4 | 5 (1 / 4) | – |
| State (useState) | `state-counter` | Counter | Easy | 5 | 5 (1 / 4) | – |
| State (useState) | `state-todo-list` | Todo list | Medium | 6 | 8 (3 / 5) | – |
| State (useState) | `state-undo-redo` | Counter with undo and redo | Hard | 5 | 5 (1 / 4) | – |
| State (useState) | `state-star-rating` | Interactive star rating | Easy | 3 | 3 (0 / 3) | – |
| State (useState) | `state-reset-key` | Reset state with a key | Easy | 3 | 6 (3 / 3) | – |
| Effects (useEffect) & Lifecycle | `effects-document-title` | Sync the document title | Easy | 3 | 4 (2 / 2) | – |
| Effects (useEffect) & Lifecycle | `effects-countdown` | Countdown timer | Medium | 5 | 7 (2 / 5) | – |
| Effects (useEffect) & Lifecycle | `effects-stopwatch` | Stopwatch with laps | Hard | 5 | 6 (1 / 5) | – |
| Effects (useEffect) & Lifecycle | `effects-stale-closure` | Fix a stale closure | Medium | 3 | 4 (1 / 3) | – |
| Effects (useEffect) & Lifecycle | `effects-polling` | Poll until it changes | Medium | 3 | 4 (1 / 3) | yes |
| Events & Forms | `forms-live-greeting` | Live greeting input | Easy | 5 | 5 (1 / 4) | – |
| Events & Forms | `forms-tip-calculator` | Live tip calculator | Easy | 3 | 4 (1 / 3) | – |
| Events & Forms | `forms-temperature` | Celsius / Fahrenheit converter | Medium | 3 | 4 (1 / 3) | – |
| Events & Forms | `forms-autosave` | Autosave as you type | Easy | 3 | 5 (1 / 4) | yes |
| Events & Forms | `forms-signup` | Sign-up form with validation | Medium | 4 | 4 (0 / 4) | – |
| Events & Forms | `forms-guest-list` | Dynamic guest list | Hard | 5 | 7 (3 / 4) | – |
| Lists & Keys | `lists-users` | Render a list of users | Easy | 3 | 4 (2 / 2) | – |
| Lists & Keys | `lists-toggle-selected` | Toggle selected items | Easy | 3 | 5 (3 / 2) | – |
| Lists & Keys | `lists-filter` | Filterable list | Medium | 4 | 4 (1 / 3) | – |
| Lists & Keys | `lists-keyed-notes` | Keys keep the right row | Medium | 3 | 4 (2 / 2) | – |
| Lists & Keys | `lists-sortable-table` | Sortable table | Hard | 4 | 5 (1 / 4) | – |
| Lists & Keys | `lists-paginate` | Client-side pagination | Easy | 3 | 3 (1 / 2) | – |
| Conditional Rendering | `cond-login` | Logged in / logged out | Easy | 4 | 4 (0 / 4) | – |
| Conditional Rendering | `cond-accordion` | Accordion (one open at a time) | Medium | 4 | 4 (0 / 4) | – |
| Conditional Rendering | `cond-modal` | Accessible modal | Hard | 4 | 5 (0 / 5) | – |
| Refs (useRef) | `refs-focus-input` | Focus an input | Easy | 3 | 4 (2 / 2) | – |
| Refs (useRef) | `refs-forward-ref` | Forward a ref through TextInput | Medium | 3 | 6 (4 / 2) | – |
| Refs (useRef) | `refs-previous-value` | usePrevious hook | Medium | 3 | 5 (3 / 2) | – |
| Refs (useRef) | `refs-dropdown-outside-click` | Dropdown that closes on outside click | Hard | 4 | 6 (2 / 4) | – |
| Context API | `ctx-theme` | Theme context instead of prop drilling | Easy | 4 | 4 (2 / 2) | – |
| Context API | `ctx-auth` | Auth provider and useAuth hook | Medium | 4 | 5 (0 / 5) | – |
| Context API | `ctx-cart-reducer` | Shopping cart with useReducer + context | Hard | 5 | 7 (3 / 4) | – |
| Custom Hooks | `hooks-use-toggle` | useToggle | Easy | 4 | 4 (0 / 4) | – |
| Custom Hooks | `hooks-use-hover` | useHover | Easy | 3 | 4 (1 / 3) | – |
| Custom Hooks | `hooks-event-bus` | Pub/sub event bus | Medium | 3 | 4 (1 / 3) | – |
| Custom Hooks | `hooks-use-local-storage` | useLocalStorage | Medium | 4 | 4 (0 / 4) | – |
| Custom Hooks | `hooks-use-fetch` | useFetch | Medium | 4 | 5 (0 / 5) | yes |
| Custom Hooks | `hooks-use-debounce` | useDebounce | Hard | 4 | 5 (1 / 4) | – |
| Custom Hooks | `hooks-use-window-size` | useWindowSize | Easy | 3 | 4 (1 / 3) | – |
| Custom Hooks | `hooks-use-interval` | useInterval | Medium | 4 | 5 (1 / 4) | – |
| Performance | `perf-memo-row` | Skip re-rendering rows with memo | Easy | 3 | 3 (1 / 2) | – |
| Performance | `perf-usememo-filter` | Memoize an expensive filter | Medium | 3 | 3 (1 / 2) | – |
| Performance | `perf-usecallback` | Stable callbacks for memoized children | Hard | 3 | 3 (1 / 2) | – |
| Data Fetching | `fetch-users` | Fetch with loading and error states | Easy | 4 | 4 (0 / 4) | yes |
| Data Fetching | `fetch-pagination` | Paginated posts | Medium | 4 | 5 (1 / 4) | yes |
| Data Fetching | `fetch-search-abort` | Search with request cancellation | Hard | 4 | 5 (0 / 5) | yes |
| Data Fetching | `fetch-infinite-scroll` | Infinite scroll | Medium | 3 | 4 (1 / 3) | yes |
| Data Fetching | `fetch-optimistic-like` | Optimistic like button | Medium | 3 | 3 (0 / 3) | yes |

## 4. Known limits of these tests

- **Mutation coverage is partial.** Removing handlers, keys, cleanups and dependency arrays is automatic. Mutants that change data, strings or numbers produce mostly equivalent code, so they were reviewed once by hand instead of being asserted. Removing a state setter was probed once: the survivors were reviewed and only `useFetch` needed a new check (the rest are not required by the exercise text).
- **A check can only test what the requirement says.** If a requirement is vague, a loosely matching solution passes; that is a content question, not a harness bug.
- **Infinite loops:** a `while (true) {}` in a submission freezes the host tab (BUG-05, still open), so it is not in the junk list.
- **Browser only:** focus, layout and real event timing differ from jsdom. Behaviour that depends on them is covered only by EX-012.
- **AI review is off** in these runs. The AI path is covered by `tests/components/use-review.test.tsx` and E2E-008.

## 5. Bugs found by this pass

| ID | Severity | Where | What was wrong | Status |
| --- | --- | --- | --- | --- |
| EXBUG-01 | **High** | `lib/sandbox-client.ts` (hidden test frame) | Correct solutions to **`refs-focus-input`** and **`refs-forward-ref`** could **never pass in a real browser**. Their checks read `document.activeElement`, but a frame styled `visibility: hidden` cannot take focus, and a sandboxed frame without `allow-same-origin` ignores `element.focus()` unless the frame itself has focus. jsdom tests passed, so only the all-exercises E2E found it. | **Fixed**: the frame is transparent and off-screen instead of hidden, and is focused before the checks run (user focus is restored afterwards) |
| EXBUG-02 | Medium | `Workspace.tsx` Submit button | The button is `disabled` while checking, so keyboard focus fell to `<body>` after every submit. | **Fixed**: focus returns to Submit if the user hasn't moved it |
| EXBUG-03 | Medium | `lib/checks/analyze.ts` | `effectHasCleanup` counted an early-exit `return undefined;` as a cleanup, so `hooks-use-hover` accepted code that never removes its listeners. | **Fixed** (+ unit tests) |
| EXBUG-04 | Medium | `state-reset-key` | Only checked that the input clears; a `useEffect` reset (which the requirement forbids) passed, and so did a dead **Ada** button. | **Fixed**: new `componentHasKey` rule, no-`useEffect` rule, and the check also switches back to Ada |
| EXBUG-05 | Medium | `lists-toggle-selected`, `forms-guest-list` | The requirement says "use `id` as the `key`", but only `noIndexAsKey` ran, which passes when there is **no key at all**. | **Fixed**: added `listItemsHaveKeys` |
| EXBUG-06 | Medium | `perf-usecallback`, `perf-usememo-filter` | Removing the `onChange` of the Note input / Dark-mode checkbox still passed: typing did nothing, so "doesn't re-render" was trivially true. | **Fixed**: the checks now assert the input shows what was typed and the checkbox toggles |
| EXBUG-07 | Low | `hooks-use-fetch` | `loading` going back to `true` when the `url` changes was not checked. | **Fixed**: new `refetch` check |

Reviewed and left alone (equivalent to the reference as far as the requirements go): `forms-autosave` clearing "Saved" on the next edit, `fetch-users` / `fetch-search-abort` setting a loading status that is already the default or isn't required, `fetch-infinite-scroll` `hasMore`, `fetch-optimistic-like` clearing the error on retry.
