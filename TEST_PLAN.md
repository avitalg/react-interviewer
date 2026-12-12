# Test Plan: React Interviewer

Status: draft for review. Nothing in this plan has been implemented yet.
Items marked **[QUESTION]** are things I could not settle from the code alone.

---

## 1. App overview

**React Interviewer** is a practice site for React interviews. A user picks an exercise, writes JSX in a live editor, sees it run in a sandboxed iframe, and clicks **Submit**. Static AST rules and runtime UI tests produce a verdict (Pass / Partially correct / Not yet). If an AI key is configured, an AI reviewer adds notes and a suggested fix. Progress and drafts are stored in `localStorage`. There is also a blog of interview guides.

**Stack:** Next.js 16.4 (App Router, `cacheComponents`), React 19.3 for the host app, React 18.3 inside the sandbox, TypeScript, Tailwind 4, CodeMirror, `@babel/standalone`, `ai` + `zod`, `react-resizable-panels`, Vercel Analytics + GA.
**Not used:** React Router, Redux/Zustand, React Query, form libraries, UI kits. State is local `useState` plus `useSyncExternalStore` over `localStorage`.

### Routes and pages

| Route | File | Notes |
| --- | --- | --- |
| `/` | `src/app/page.tsx` | Topic grid, per-topic and overall progress, latest 3 articles |
| `/exercise/[id]` | `src/app/exercise/[id]/page.tsx` | Async server component; `notFound()` for unknown ids; renders `ExerciseLoader` |
| `/blog` | `src/app/blog/page.tsx` | Article list + JSON-LD |
| `/blog/[slug]` | `src/app/blog/[slug]/page.tsx` | Article, TOC, related exercises, related articles, JSON-LD (+FAQ) |
| `GET/POST /api/review` | `src/app/api/review/route.ts` | GET: `{enabled}`. POST: validates with zod, calls the AI reviewer |
| `GET /api/solution/[id]` | `src/app/api/solution/[id]/route.ts` | Returns reference solution + explanation, 404 for unknown id |
| `/sitemap.xml`, `/robots.txt`, `/manifest.webmanifest`, OG images | `src/app/*.ts(x)` | |
| `/sandbox/frame.html` | `public/sandbox/` | Iframe runtime, served with strict CSP headers (`next.config.ts`) |

### Components

| Component | File | Props / state | Side effects / conditional rendering |
| --- | --- | --- | --- |
| `Workspace` | `components/workspace/Workspace.tsx` | props `exercise`, `followingExercises`; state `code`, `tab`, `confirmReset`, `justSaved` | Debounced save (500 ms), save on `pagehide`/unmount, Ctrl/Cmd+S, `trackEvent`; wide (≥1024px) = resizable panels, narrow = stacked; hidden tabs use `invisible` |
| `ExerciseLoader` | `ExerciseLoader.tsx` | `exercise`, `followingExercises` | `next/dynamic`, `ssr:false`, skeleton while loading; `key={exercise.id}` |
| `TaskPanel` | `TaskPanel.tsx` | `exercise`, optional `statuses` | `<details open>`; per-requirement icon (pass / fail / unverified / not checked yet) |
| `CodeEditor` | `CodeEditor.tsx` | `value`, `onChange`, `onSave`, `onReady`, `readOnly`, `ariaLabel` | CodeMirror; light/dark theme; Mod-S; Tab indents |
| `Preview` + `PreviewStatusBadge` | `Preview.tsx` | `frames`, `visibleId`, `error`, `registerFrame` | Sandboxed iframes; blocking overlay (syntax/module/render) vs. bottom overlay (runtime) |
| `FeedbackPanel` | `FeedbackPanel.tsx` | `report`, `checking`, `currentCode`, `onApplyFix`, `suggestions`, `statuses` | States: checking / empty / report; stale banner; "Apply fix" disabled when stale or applied; AI chip states |
| `DiffView` | `DiffView.tsx` | `before`, `after`, `context` | Collapses unchanged runs into "⋯ N unchanged lines" |
| `SolutionPanel` | `SolutionPanel.tsx` | `exerciseId`, `userCode`, `unlocked`, `active` | Fetches `/api/solution/:id`; locked / loading / error / loaded; "Compare with my code" toggle |
| `SuggestedNext` | `SuggestedNext.tsx` (uncommitted) | `suggestions`, `statuses`, `currentTopic`, `fromExerciseId`, `variant` | Returns `null` when empty; shows topic label only for a different topic |
| `Modal`, `ConfirmDialog` | `components/Modal.tsx` | `title`, `onClose`, `footer`, `wide` | Focus on open, restore on close, Esc closes, backdrop click closes |
| `ThemeToggle` | `components/ThemeToggle.tsx` | none | Writes `localStorage`, toggles `html.dark` |
| `TopicExercises`, `OverallProgress`, `ProgressBar` | `components/home/TopicExercises.tsx` | `exercises`, `ids` | `role="progressbar"`; solved/total; "N in progress" or "Progress is saved in this browser." |
| `Markdown`, `ArticleToc`, `ArticleCard` | `components/blog/*` | `source`, etc. | Headings with ids, tables, code, images, internal vs. external links; TOC only with ≥3 headings |
| `ui.tsx` | `components/ui.tsx` | `Button`, `ButtonLink`, `DifficultyBadge`, `StatusPill`, `RichText`, `Inline`, `cx` | `Inline` parses `` `code` `` and `**bold**` |

### Hooks, context and stores

| Name | File | Purpose |
| --- | --- | --- |
| `useLivePreview` | `workspace/useLivePreview.ts` | Debounce 2000 ms → Babel compile → new iframe → `postMessage` run → status `updating/ready/error` |
| `useReview` | `workspace/useReview.ts` | Submit: compile + static + runtime checks, record progress, optional AI call, score the suggested fix. Ignores stale submissions via a token |
| `useProgress`, `useStatuses`, `loadCode`, `saveCode`, `recordSubmission`, `getStatus` | `lib/progress.ts` | `localStorage`-backed store (`rip:code:<id>`, `rip:progress:<id>`) with `useSyncExternalStore` |
| `useDebouncedValue`, `useMediaQuery`, `useAiEnabled` | `lib/hooks.ts` | `useAiEnabled` caches one module-level promise |
| `useTheme`, `setTheme` | `lib/theme.ts` | `useSyncExternalStore` over `<html class="dark">` |
| `pickSuggestions` | `lib/suggestions.ts` | Unsolved first (curriculum order), then solved, limit 3 |

No React Context is used in the host app (the Context exercises are *content* inside the sandbox).

### Pure logic (already partly tested)

`lib/checks/{analyze,static,verdict}.ts`, `lib/review/{evaluate,merge,ai}.ts`, `lib/fix.ts`, `lib/quickfix.ts`, `lib/compile.ts`, `exercises/serialize.ts`, `blog/markdown.ts`, `lib/sitemap.ts`, `sandbox/*`.

### Content

47 exercises in 12 topics (`src/exercises/topics/*.ts`) and 14 blog posts (`src/blog/posts/`).
**[QUESTION]** README says 45 exercises. I count 47 by exercise id; confirm and update the README.

### What already exists

- Vitest 5, `environment: "node"`, `include: tests/**/*.test.ts` (`vitest.config.mts`).
- 8 files, 188 tests, all passing today: every exercise's reference solution passes and starter fails (`exercises.test.ts`), harness, static rules, review merge/evaluate, blog, sitemap, event bus, suggestions.
- CI (`.github/workflows/ci.yml`) and the Husky pre-commit hook both run `npm run check` (lint + typecheck + test).
- **Missing:** React Testing Library, a jsdom project, any component test, any E2E, any accessibility automation.

---

## 2. Testing approach

| Layer | What | Tool | Where |
| --- | --- | --- | --- |
| **Unit** | Pure functions and hooks with no DOM: `progress.ts` (with a fake `localStorage`), `suggestions`, `fix`, `compile`, `verdict`, `evaluate`, `merge`, `markdown`, `serialize`, route handlers (call `GET`/`POST` directly with a `Request`) | Vitest (node) | `tests/*.test.ts` (existing pattern) |
| **Hooks** | `useDebouncedValue`, `useMediaQuery`, `useAiEnabled`, `useProgress`, `useStatuses`, `useReview`, `useLivePreview` | Vitest + jsdom + `renderHook` from RTL, fake timers | `tests/components/hooks/*.test.tsx` |
| **Component** | Render with props, click/type, assert on what the user sees. `CodeEditor` and `Preview` are mocked (CodeMirror and iframes are not worth simulating in jsdom) | Vitest + jsdom + RTL + `user-event` | `tests/components/*.test.tsx` |
| **Integration** | `Workspace` with real `useProgress`/`useReview`, mocked `CodeEditor`, mocked runner and `fetch`; home page progress after a stored submission; Feedback → Solution unlock flow | same | `tests/components/workspace.integration.test.tsx` |
| **E2E** (optional, recommended for 6 flows) | Real Chrome: real CodeMirror, real sandbox iframe and CSP, real Babel, real routing and 404s | Playwright | `e2e/*.spec.ts` |

Guidelines:
- Query by role/label/text (`getByRole`, `getByLabelText`), never by class names or component internals.
- Mock only the edges: `@/lib/analytics`, `fetch`, `window.matchMedia`, `@/components/workspace/CodeEditor`, `@/lib/sandbox-client` (`runTestsInFrame`), and the AI route.
- Use `vi.useFakeTimers()` for the 500 ms save debounce, the 2 s preview debounce and the 1.2 s "Saved" flash.
- The Next.js docs note that Vitest cannot render **async server components**, so `/exercise/[id]` and `/blog/[slug]` pages are covered by route-level unit tests (helper functions) and E2E, not RTL.
- Already covered, so **don't duplicate**: the 47 reference-solution/starter checks, harness behaviour, static-rule behaviour.

---

## 3. Test cases per component

Priority: **H** = would break the core loop or lose user data; **M** = visible defect; **L** = polish.

### 3.1 `Workspace` (WORKSPACE)

Mock `CodeEditor` as a `<textarea aria-label="Code editor">` wired to `value/onChange`; mock `useLivePreview`/`useReview` for isolated tests, real ones for integration.

| ID | What to test | Steps | Expected | Pri |
| --- | --- | --- | --- | --- |
| WORKSPACE-001 | Default render, no saved code | Render with an exercise, empty `localStorage` | Title as `h1`, difficulty badge, "Not started" pill, editor shows `starterCode`, footer says "starter code", "Reset to starter code" is disabled, Preview tab selected | H |
| WORKSPACE-002 | Restores saved draft | Seed `rip:code:<id>` = "X", render | Editor shows "X"; footer says "saved locally"; Reset enabled; pill "In progress" | H |
| WORKSPACE-003 | Autosave debounce | Type, advance 499 ms, then 1 ms | Nothing stored before 500 ms; `rip:code:<id>` equals the text after | H |
| WORKSPACE-004 | Typing the starter code back clears the draft | Edit, wait, restore original text, wait | `rip:code:<id>` removed; pill back to "Not started" (no submissions) | M |
| WORKSPACE-005 | Ctrl+S / Cmd+S saves immediately | Type, press Ctrl+S (and Cmd+S) | Stored at once; footer shows "Saved" for ~1.2 s then "saved locally"; browser Save dialog not triggered (`preventDefault`) | M |
| WORKSPACE-006 | Other shortcuts ignored | Press Ctrl+Shift+S, Alt+Ctrl+S, plain `s` | No save; `justSaved` stays false | L |
| WORKSPACE-007 | Flush on unmount and `pagehide` | Type, immediately unmount (or fire `pagehide`) | Latest text is persisted without waiting 500 ms | H |
| WORKSPACE-008 | Reset flow: confirm | Edit, click Reset, click "Reset" in dialog | Dialog closes, editor shows starter code, draft removed, `reset_code` tracked | H |
| WORKSPACE-009 | Reset flow: cancel / Esc / backdrop | Open dialog; cancel / press Esc / click backdrop | Dialog closes, code unchanged, `reset_code` not tracked | M |
| WORKSPACE-010 | Submit while idle | Click Submit | Tab switches to Feedback, `submit` tracked, `review.submit(code)` called once | H |
| WORKSPACE-011 | Submit while checking | Make `checking` true | Button reads "Checking…" and is disabled; a second click does nothing | H |
| WORKSPACE-012 | Rapid double click on Submit | Double-click | Only one evaluation starts (or the older result is discarded by the token) | M |
| WORKSPACE-013 | Check failure surfaces | Make `review.submit` set `error` | Feedback tab shows "Couldn't run the checks: …" instead of the panel | H |
| WORKSPACE-014 | Tabs | Click Preview/Feedback/Solution | `aria-selected` moves; only the active panel is visible; `show_solution` tracked only when entering Solution, not when re-clicking it | M |
| WORKSPACE-015 | Solution lock | Fresh exercise | "locked" label on the tab; after a submission (stored progress or report) the label disappears | H |
| WORKSPACE-016 | Feedback tab badge | Report with each verdict | Badge text "Pass" / "Partially correct" / "Not yet" with matching colour class | M |
| WORKSPACE-017 | "Next exercise" link | Pass `followingExercises` with 1+ unsolved | Link to `/exercise/<first unsolved>`; `title` is its title; click tracks `exercise_select` with `from_exercise_id` | M |
| WORKSPACE-018 | "Next exercise" absent | `followingExercises = []` | No link, no "Try next" section | M |
| WORKSPACE-019 | Requirement icons follow the report | Submit with a mixed report | TaskPanel shows Passed / Not met per requirement; before any submit all show "Not checked yet" | M |
| WORKSPACE-020 | AI status chip | `/api/review` GET → `{enabled:true}` / `false` / network error / pending | "AI review on" / "off" / "off" / chip hidden while unknown | L |
| WORKSPACE-021 | Layout switch | `matchMedia` true then false | Wide: two panels + separator "Resize editor and output". Narrow: stacked editor and output | M |
| WORKSPACE-022 | Layout switch keeps the draft | Type, flip layout | Typed code is still there after the editor remounts (see BUG-04) | M |
| WORKSPACE-023 | Switching exercises | Re-render with a different `exercise` (as `ExerciseLoader` does with `key`) | Code, tab, report and dialog state reset; the previous draft is saved under the old id | H |
| WORKSPACE-024 | Very long code (≈20 000 chars, 2 000 lines) | Paste into the editor, Submit | No freeze; saved; if the AI is on, request body is under the route's 20 000-char limit or fails gracefully (see BUG-08) | M |
| WORKSPACE-025 | Storage unavailable | `localStorage.setItem` throws | App still works; draft just doesn't persist; no uncaught error | M |

### 3.2 `useLivePreview` and `Preview` (PREVIEW)

| ID | What to test | Steps | Expected | Pri |
| --- | --- | --- | --- | --- |
| PREVIEW-001 | Initial state | Mount | Badge "Updating…" until the first render message, then "Up to date" | H |
| PREVIEW-002 | Debounce | Change code 3× within 1 s | One compile, 2000 ms after the last change; badge "Updating…" in between | H |
| PREVIEW-003 | Syntax error | Code with `<div>` unclosed | Overlay `role="alert"` titled "Syntax error", shows `line N, column M`, message and code frame; badge "Error" | H |
| PREVIEW-004 | Recovery | Fix the syntax error | Overlay disappears after the next successful render; badge "Up to date" | H |
| PREVIEW-005 | Last good frame stays visible | Break the code | Old iframe remains behind the overlay; no blank flash | M |
| PREVIEW-006 | Render error from the sandbox | Send `error` with `phase: "render"` | "Error while rendering" overlay | H |
| PREVIEW-007 | Runtime error (e.g. click handler throws) | Send `error` with `phase: "runtime"` | Bottom overlay "Runtime error"; preview stays; badge stays "Up to date" | M |
| PREVIEW-008 | Message from a foreign window | Dispatch `message` with the wrong `source` or `origin` | Ignored; no state change | H |
| PREVIEW-009 | Stale error from a replaced iframe | Old run posts `error` after a newer run is visible | Ignored | M |
| PREVIEW-010 | `mockApi` is forwarded | Exercise with `mockApi` | `run` message includes `mockApi` | M |
| PREVIEW-011 | Iframe attributes | Render a frame | `sandbox="allow-scripts allow-modals"` (no `allow-same-origin`), `referrerpolicy="no-referrer"`, `allow=""`, `title="Live preview"` | H |
| PREVIEW-012 | Unmount cleanup | Unmount mid-compile | No state update after unmount; `message` listener removed | M |
| PREVIEW-013 | Sandbox never answers (404, infinite loop in user code) | E2E: `while(true){}` in a component | Define the behaviour: badge should not say "Updating…" forever (see BUG-05) | M |
| PREVIEW-014 | Dynamic `import()` in user code | `import("x")` | Compile error "Dynamic import() is not allowed." | H |

### 3.3 `useReview` and `FeedbackPanel` (REVIEW / FEEDBACK)

| ID | What to test | Steps | Expected | Pri |
| --- | --- | --- | --- | --- |
| REVIEW-001 | Pass, AI off | Mock evaluator → pass | `recordSubmission` called (solved: true, submissions +1); report `ai.status = "off"` | H |
| REVIEW-002 | Fail then pass | Submit failing, then passing code | `submissions` = 2, `solved` true, `lastVerdict` "pass" | H |
| REVIEW-003 | Pass then fail | Submit passing, then failing | `solved` stays true (never un-solved), `lastVerdict` "not-yet" | H |
| REVIEW-004 | Compile error | Code `return <div>` | Verdict "Not yet", issue "Syntax error on line N…", all checks fail with "The code doesn't compile." | H |
| REVIEW-005 | Evaluator throws | Reject `loadBabel`/`evaluateCode` | `error` set, `checking` false, `submission_error` tracked, progress NOT recorded | H |
| REVIEW-006 | Overlapping submits | Submit A (slow), then B | A's result is discarded; only B's report shows | H |
| REVIEW-007 | AI success | `/api/review` → ok | `ai.status` "done", AI notes and fix merged, verdict unchanged | H |
| REVIEW-008 | AI 4xx/5xx with JSON error | → 429 `{error:"…"}` | Chip "AI review failed"; message "AI review unavailable: …"; deterministic feedback intact | H |
| REVIEW-009 | AI returns non-JSON | → 502 HTML | Falls back to "The review service returned 502." | M |
| REVIEW-010 | Network failure | `fetch` rejects | `ai.status` "error" with the error message | M |
| REVIEW-011 | Fix scoring | Report has a quick fix | After re-running checks, `fix.score` shows "this fix passes X/Y checks"; discarded if the fix changed meanwhile | M |
| FEEDBACK-001 | Empty state | `report=null`, `checking=false` | Text "Press **Submit** to check…" | M |
| FEEDBACK-002 | Checking state | `checking=true`, `report=null` | "Running checks…" with spinner | M |
| FEEDBACK-003 | Pass | Passing report | `role="status"` box with "Pass", "All requirements are met", `(n/n requirements)` | H |
| FEEDBACK-004 | Pass, with suggestions | Pass + 3 suggestions | Inline "Try next" list; with none, "Back to all exercises" link to `/` | M |
| FEEDBACK-005 | Partial / not-yet | Mixed report | Correct title and blurb; failing requirements listed as "Requirement N: …" with ✗ + label + message | H |
| FEEDBACK-006 | "What's good" hidden when empty | `good=[]` | Section not rendered | L |
| FEEDBACK-007 | Best-practice notes | Notes with and without `line` | Badge shows `L12` or severity; AI notes show an "AI" badge; count = both lists | M |
| FEEDBACK-008 | Stale banner | `currentCode !== submittedCode` | "Your code changed since this review…"; Apply fix disabled with tooltip | H |
| FEEDBACK-009 | Apply fix | Click "Apply fix" | `onApplyFix(fix.code)` once; `apply_fix` tracked with source; once code equals fix, button reads "Fix applied" and is disabled | H |
| FEEDBACK-010 | Fix absent | `fix` undefined: verdict pass / fail / AI loading | "Nothing to fix." / "No automatic fix…" / "The AI reviewer is preparing a minimal fix…" | M |
| FEEDBACK-011 | AI chip variants | `off/loading/done/error` | Label + dot colour per status | L |
| FEEDBACK-012 | Special characters in messages | Issue text with `<script>`, backticks, `**` unbalanced | Rendered as text (no HTML injection); unbalanced markers shown literally | H |
| FEEDBACK-013 | Many issues (50+) | Long report | Panel scrolls; nothing overflows the container | L |

### 3.4 `SolutionPanel` (SOLUTION)

| ID | What to test | Steps | Expected | Pri |
| --- | --- | --- | --- | --- |
| SOLUTION-001 | Locked | `unlocked=false` | Message "Press **Submit** at least once…"; **no** fetch | H |
| SOLUTION-002 | Fetch on activation | `unlocked`, `active=true` | One `GET /api/solution/<encoded id>`; "Loading solution…" then explanation + read-only editor labelled "Reference solution" | H |
| SOLUTION-003 | No fetch while hidden | `unlocked`, `active=false` | No request | M |
| SOLUTION-004 | Compare toggle | Click "Compare with my code" | Diff of `userCode` vs. solution; button reads "Show solution"; click again restores the editor | M |
| SOLUTION-005 | HTTP error | → 500 / 404 | "Couldn't load the solution: Request failed (500)"; no crash | H |
| SOLUTION-006 | Network error | `fetch` rejects | Same error line with the message | M |
| SOLUTION-007 | Unmount during fetch | Unmount before resolve | No "state update on unmounted" warning, no state set | M |
| SOLUTION-008 | Re-activation | Toggle tab away and back | Define behaviour: refetch each time or reuse data (see BUG-09) | L |
| SOLUTION-009 | Identical code | `userCode === solution` | Diff view shows "0 changes" / only unchanged-lines gap, no crash | L |

### 3.5 `SuggestedNext` and `pickSuggestions` (SUGGEST)

`tests/suggestions.test.ts` already covers the pure function (85 lines). Keep it; add:

| ID | What to test | Steps | Expected | Pri |
| --- | --- | --- | --- | --- |
| SUGGEST-001 | Empty list | `suggestions=[]` | Renders nothing (no heading) | M |
| SUGGEST-002 | One / three items | 1 and 3 suggestions | `<ul>` with matching `<li>`; each a link to `/exercise/<id>` | M |
| SUGGEST-003 | Topic label | Suggestion topic ≠ `currentTopic` | Topic title shown (`lg` breakpoint only); same topic → hidden | M |
| SUGGEST-004 | Status pill | `statuses[id]` undefined / solved | "Not started" / "Solved" | L |
| SUGGEST-005 | Click tracking | Click a link | `exercise_select` with `from_exercise_id` | L |
| SUGGEST-006 | Variant | `panel` vs. `inline` | Border/padding class differs; both keep `aria-label="Suggested next exercises"` | L |
| SUGGEST-007 | Wrong `currentTopic` from FeedbackPanel | Pass report with 3 suggestions from 2 topics | Topic labels reflect the *current exercise's* topic (currently fails, see BUG-01) | M |
| SUGGEST-008 | Wrap-around | Last exercise in the curriculum | Following list wraps to the start (`getFollowingExercises`); the current exercise is excluded | M |

### 3.6 `Modal` / `ConfirmDialog` (MODAL)

| ID | What to test | Steps | Expected | Pri |
| --- | --- | --- | --- | --- |
| MODAL-001 | Renders | Open `ConfirmDialog` | `role="dialog"`, `aria-modal`, `aria-label=title`; message shown | H |
| MODAL-002 | Initial focus | Open | Focus on the `data-autofocus` element ("Cancel"); else the panel | H |
| MODAL-003 | Focus restore | Close | Focus returns to the element that opened it | H |
| MODAL-004 | Esc | Press Escape | `onClose` once | H |
| MODAL-005 | Backdrop | mousedown on the backdrop closes; mousedown inside the panel does not | as described | M |
| MODAL-006 | Close button | Click "Close" | `onClose` | M |
| MODAL-007 | Confirm / Cancel | Click each | `onConfirm` / `onCancel` exactly once | H |
| MODAL-008 | Focus stays put across parent re-renders | Re-render the parent with a new inline `onClose` while the user has tabbed to "Reset" | Focus is not yanked back to "Cancel" (see BUG-03) | M |
| MODAL-009 | Tab trapping | Press Tab repeatedly | Focus stays inside the dialog (currently there is no trap, see A11Y-05) | M |
| MODAL-010 | Footer absent | `footer` undefined | No footer border/row | L |

### 3.7 `ThemeToggle` and `lib/theme` (THEME)

| ID | What to test | Steps | Expected | Pri |
| --- | --- | --- | --- | --- |
| THEME-001 | Default | Fresh visit | `<html class="dark">`; button label "Switch to light theme" | M |
| THEME-002 | Toggle | Click | `dark` class removed, `style.colorScheme="light"`, `localStorage` updated, label flips, `theme_change` tracked | H |
| THEME-003 | Persist | Reload | Saved theme applied before first paint (no flash, via `theme-script`) | M |
| THEME-004 | Storage blocked | `setItem` throws | Theme still changes for the session | L |
| THEME-005 | Editor follows theme | Toggle while the editor is open | CodeMirror switches between `oneDark` and light | M |
| THEME-006 | Two toggles in the tree | Toggle once | All `useTheme` consumers update (listener set) | L |

### 3.8 Home page: `TopicExercises`, `OverallProgress`, `ProgressBar` (HOME)

| ID | What to test | Steps | Expected | Pri |
| --- | --- | --- | --- | --- |
| HOME-001 | Default | Empty storage | Each topic `0/N`; overall `0/47 solved`; text "Progress is saved in this browser." | H |
| HOME-002 | Solved count | Seed 2 solved in a topic | Topic shows `2/N`, bar `aria-valuenow=2 aria-valuemax=N`; overall updates | H |
| HOME-003 | In progress | Seed one draft | Pill "In progress"; overall text "1 in progress" | M |
| HOME-004 | Corrupt progress | `rip:progress:x` = `not json` / `{"submissions":"abc"}` | Treated as not started; no crash | H |
| HOME-005 | Empty topic | `exercises=[]` | Bar at 0%, `0/0`, no NaN/division by zero | L |
| HOME-006 | Cross-tab update | Dispatch `storage` event with key `rip:…` | Pills and bars update; other keys ignored | M |
| HOME-007 | Link + tracking | Click an exercise | Navigates to `/exercise/<id>`; `exercise_select` tracked | M |
| HOME-008 | Topic nav anchors | Click a topic chip | URL hash = topic id; the section scrolls into view under the sticky header | L |
| HOME-009 | Hydration | Load with stored progress | No hydration warning in console (server snapshot is "not started") | M |
| HOME-010 | `localStorage.clear()` in another tab | Clear storage elsewhere | Page updates (currently may not; see BUG-06) | L |

### 3.9 `lib/progress.ts` (PROGRESS, unit)

| ID | What to test | Steps | Expected | Pri |
| --- | --- | --- | --- | --- |
| PROGRESS-001 | `saveCode` stores / clears | Save "x"; save the starter | Key set; then removed | H |
| PROGRESS-002 | `saveCode` no-op when unchanged | Save twice | One write, one emit | L |
| PROGRESS-003 | `recordSubmission` accumulates | Fail, fail, pass | `submissions=3`, `solved=true`, `lastVerdict="pass"` | H |
| PROGRESS-004 | `getStatus` | No data / draft only / submission only / solved | `not-started` / `in-progress` / `in-progress` / `solved` | H |
| PROGRESS-005 | Corrupt JSON | Bad value | `{solved:false, submissions:0}` | H |
| PROGRESS-006 | Storage throws on read/write | Stub `localStorage` to throw | No exception; returns defaults | H |
| PROGRESS-007 | `useStatuses` stable reference | Re-render without changes | Same object identity (no extra renders) | M |
| PROGRESS-008 | `useStatuses([])` / ids with duplicates | edge | No crash; sensible result | L |

### 3.10 `lib/hooks.ts` (HOOKS)

| ID | What to test | Steps | Expected | Pri |
| --- | --- | --- | --- | --- |
| HOOKS-001 | `useDebouncedValue` | Update 3× quickly, advance timers | Only the final value after `delay`; earlier timers cleared | H |
| HOOKS-002 | `useDebouncedValue` unmount | Unmount before the delay | No update, no warning | M |
| HOOKS-003 | `useMediaQuery` | Mock `matchMedia`, fire `change` | Re-renders with the new value; listener removed on unmount; server value = `true` by default | M |
| HOOKS-004 | `useAiEnabled` success | GET → `{enabled:true}` | `null` → `true`; one network call across multiple mounts (cached promise) | M |
| HOOKS-005 | `useAiEnabled` failure | GET → 500 / reject | Resolves `false` | M |
| HOOKS-006 | Cached failure | First call fails, remount later | Document the behaviour (a transient failure sticks until reload, see BUG-07) | L |

### 3.11 API routes (API)

Call the exported handlers directly with `new Request(...)`. For `reviewWithAi`, mock `@/lib/review/ai` (`isAiConfigured`, `reviewWithAi`, `describeAiError`).

| ID | What to test | Steps | Expected | Pri |
| --- | --- | --- | --- | --- |
| API-001 | `GET /api/review`, AI configured / not | Set / unset `AI_GATEWAY_API_KEY` and `VERCEL_OIDC_TOKEN` | `{enabled:true}` / `{enabled:false}` | H |
| API-002 | `POST` not configured | No key | 503 `AI review is not configured.` | H |
| API-003 | `POST` invalid JSON / empty body | Send `"{"` | 400 `Invalid review request.` | H |
| API-004 | `POST` schema violations | `code` of 20 001 chars; `verdict:"maybe"`; 51 checks; 31 notes; missing fields | 400 each | H |
| API-005 | `POST` boundary values | `code` exactly 20 000 chars; 50 checks | 200 | M |
| API-006 | `POST` unknown exercise | `exerciseId:"nope"` | 404 `Unknown exercise.` | H |
| API-007 | `POST` success | Valid body, mocked reviewer | 200 with the reviewer's JSON | H |
| API-008 | `POST` provider errors | 401/403, 402, 429, abort/timeout, other | 503, 503, 429, 504, 502 with the documented messages; `console.error` called, no stack in the body | H |
| API-009 | `GET /api/solution/:id` | Known id | 200 `{solution, explanation}` | H |
| API-010 | `GET /api/solution/:id` unknown | `nope`, `""`, `../x`, very long id | 404 `Exercise not found`, no exception | M |
| API-011 | Abuse | 100 rapid POSTs | **[QUESTION]** no rate limit exists; decide whether one is needed (see BUG-10) | M |

### 3.12 Blog (BLOG)

`tests/blog.test.ts` and `tests/sitemap.test.ts` already cover the data. Add:

| ID | What to test | Steps | Expected | Pri |
| --- | --- | --- | --- | --- |
| BLOG-001 | `/blog` lists all articles, newest first | Open page | 14 cards, dates descending; each links to `/blog/<slug>` | M |
| BLOG-002 | `/blog/[slug]` content | Open an article | `h1` = `headline ?? title`; "Last updated" with `<time>`; body renders headings, lists, tables, code, images | M |
| BLOG-003 | TOC | Article with ≥3 headings / <3 | "On this page" nav with working `#id` anchors / no TOC | L |
| BLOG-004 | Unknown slug | `/blog/does-not-exist` | 404 page (both page and `generateMetadata`) | H |
| BLOG-005 | Related exercises | Article with `relatedExercises` including an invalid id | Invalid ids silently skipped; valid ones link to `/exercise/<id>` | M |
| BLOG-006 | Markdown parser edge cases | Empty string; unterminated code fence; table without separator; `**` unbalanced; `[x](javascript:alert(1))` | No crash; unterminated blocks handled; see BUG-12 for the link | M |
| BLOG-007 | JSON-LD | View source | Valid JSON in `<script type="application/ld+json">`; FAQ schema only when `faq` is set; titles with `</script>` or quotes are escaped | M |
| BLOG-008 | Images in articles | Load an article | Every `public/blog/*` image referenced resolves (no 404), has `alt` | M |
| BLOG-009 | External links | Click an external link | `rel="noreferrer"`; internal links use `next/link` | L |

### 3.13 Exercise route and metadata (EXERCISE-PAGE, E2E-oriented)

| ID | What to test | Steps | Expected | Pri |
| --- | --- | --- | --- | --- |
| EXPAGE-001 | Valid id | Open `/exercise/state-counter` | Skeleton, then the workspace; title in the tab: "Counter · React Interviewer" (see the actual exercise title) | H |
| EXPAGE-002 | Unknown id | `/exercise/nope` | 404; tab title "Exercise not found" | H |
| EXPAGE-003 | Every id in the sitemap resolves | Fetch each `/exercise/<id>` | All 200 | M |
| EXPAGE-004 | Reference solution never reaches the client | View page source and RSC payload for an exercise | No `referenceSolution` or `solutionExplanation` text (see `toClientExercise`) | H |
| EXPAGE-005 | Canonical + description | Inspect `<head>` | `canonical = /exercise/<id>`; description = first paragraph without backticks/asterisks | L |
| EXPAGE-006 | Browser back/forward | Exercise A → B → back | Draft for A restored; no stale report from B | M |

---

## 3b. End-to-end flows (Playwright, optional)

| ID | Flow | Expected | Pri |
| --- | --- | --- | --- |
| E2E-001 | Solve an exercise: home → open "Counter" → paste the reference solution → Submit | Feedback "Pass"; Solution tab unlocks; home shows "1 solved" after navigating back | H |
| E2E-002 | Live preview: type valid JSX | After ~2 s the preview iframe shows the new UI and the badge reads "Up to date" | H |
| E2E-003 | Syntax error → fix | Overlay with line/column appears and then clears | H |
| E2E-004 | Draft persistence | Type, reload | Same code; "saved locally" | H |
| E2E-005 | Reset with confirmation and `Ctrl/Cmd+Z` undo in the editor | Starter restored; undo brings the draft back | M |
| E2E-006 | Sandbox isolation | Put `fetch("/api/solution/state-counter")`, `window.parent.document`, `localStorage` in user code | Blocked by CSP / opaque origin; host page unaffected | H |
| E2E-007 | Infinite loop in user code | `while(true){}` in render | Host tab still responsive enough to edit and fix; or define the expected limitation (see BUG-05) | M |
| E2E-008 | AI review path with `page.route("/api/review")` mocked | Chip goes "AI reviewing…" → "AI reviewed", fix appears, Apply fix updates the editor in one undo step | M |
| E2E-009 | Resize across 1024 px | Draft and tab preserved | M |
| E2E-010 | Theme persists across reload with no flash | | L |
| E2E-011 | 404 pages | `/exercise/nope`, `/blog/nope`, `/nope` | 404 | M |

---

## 4. Accessibility checks

Manual (keyboard + VoiceOver/NVDA) plus automated `axe` in the Playwright run.

| ID | Check | Expected | Pri |
| --- | --- | --- | --- |
| A11Y-01 | Landmarks and headings | Each page has one `h1`; header nav `aria-label="Primary"`; `main` on home/blog. **[QUESTION]** the workspace route has no `<main>` landmark | M |
| A11Y-02 | Keyboard-only workflow | Tab reaches: nav links, theme toggle, Reset, Submit, Next, task `summary`, editor, tabs, panels. Logical order, visible focus ring everywhere | H |
| A11Y-03 | Escaping the editor | Tab inserts indentation (`indentWithTab`). Confirm there is a documented way out (Esc then Tab) | H |
| A11Y-04 | Tabs pattern | `role="tab"`/`tablist`/`tabpanel` are present, but tabs have no `aria-controls`, panels aren't labelled by tabs, and arrow-key navigation doesn't exist (see BUG-11) | M |
| A11Y-05 | Modal | Focus moves in, Esc closes, focus returns. Missing: focus trap and `inert` background | M |
| A11Y-06 | Live regions | "Saved", the preview badge and the verdict box are announced once, without chatter | M |
| A11Y-07 | Status not colour-only | Pass/fail/partial and Easy/Medium/Hard include text; requirement icons have `aria-label`s | M |
| A11Y-08 | Diff view | Added/removed lines have `sr-only` prefixes; line numbers not read as noise | L |
| A11Y-09 | Iframe | `title="Live preview"`; hidden test runner iframe `aria-hidden` and not focusable | M |
| A11Y-10 | Images | Blog images have meaningful `alt`; decorative SVGs `aria-hidden` | M |
| A11Y-11 | Contrast | Muted text, badges and the accent in both themes meet 4.5:1 | M |
| A11Y-12 | Zoom / text size | 200% zoom and 400% reflow: nothing clipped; Task panel remains scrollable | M |
| A11Y-13 | Reduced motion | `prefers-reduced-motion`: spinners and the progress transition tone down | L |
| A11Y-14 | Resizer | Panel separator reachable and adjustable by keyboard | L |
| A11Y-15 | Progress bars | `role="progressbar"` with label, min, max, now | L |

---

## 5. Responsive / UI checks (manual)

Test in Chrome, Firefox and Safari. Widths: **375** (phone), **768** (tablet), **1024** (breakpoint), **1440** (desktop). Both themes.

| ID | Check | Expected |
| --- | --- | --- |
| UI-01 | Home at 375 / 768 / 1440 | 1 / 2 / 3 columns (`md`, `xl`); topic chips wrap; progress card doesn't overflow |
| UI-02 | Workspace ≥1024 | Two resizable panels with min 25%; drag the separator; header fits on one line or wraps cleanly |
| UI-03 | Workspace <1024 | Editor and output are stacked at 75vh each; the page scrolls; sticky header doesn't cover the Submit button |
| UI-04 | Resize across 1024 | No loss of code or tab; no console errors; preview reloads once |
| UI-05 | Header buttons wrap | Long exercise titles truncate; buttons wrap without overlap at 375 |
| UI-06 | "AI review on/off" chip | Hidden below `sm` (by design) |
| UI-07 | Task panel | Collapses and expands; max height 38vh with scroll for long descriptions |
| UI-08 | Mobile keyboard | Editing in CodeMirror on iOS/Android: no zoom on focus, viewport doesn't jump; **[QUESTION]** is mobile editing a supported scenario? |
| UI-09 | Feedback panel with long messages and code frames | No horizontal page scroll; code frames scroll internally |
| UI-10 | Diff view with long lines | Scrolls horizontally inside its box |
| UI-11 | Blog tables and code blocks at 375 | Scroll inside their containers |
| UI-12 | Dark/light parity | Every status colour, overlay and the editor readable in both |
| UI-13 | Print / OG images | `/opengraph-image` and `/blog/[slug]/opengraph-image` render (200, correct size) |
| UI-14 | Slow network (3G) and no-JS | Skeleton shows, no layout jump; blog and home are readable without JS |

---

## 6. Bugs and issues found while reading the code

Confidence: **Confirmed** = visible directly in the code; **Likely** = depends on runtime behaviour I haven't reproduced; **Question** = may be intentional.

| ID | Severity | Where | Issue | Confidence |
| --- | --- | --- | --- | --- |
| BUG-01 | Medium | `FeedbackPanel.tsx:117` | `currentTopic={report.requirements.length >= 0 ? suggestions[0]?.topic ?? "jsx" : "jsx"}`: the condition is always true, so the "current topic" is the **first suggestion's** topic, not the exercise's. The topic label then hides/shows on the wrong rows. It also falls back to `"jsx"` for no reason. Should pass the real topic (add an `exerciseTopic` prop). The new `SuggestedNext` is uncommitted, so this is cheap to fix now. | Confirmed |
| BUG-02 | Low | `README.md` | Says "45 exercises"; the code has 47. Topic table is also out of date (missing e.g. `effects-stale-closure`, `effects-polling`, `lists-toggle-selected`, `forms-tip-calculator`, `forms-temperature`, `hooks-use-hover`, `hooks-use-fetch`, `refs-forward-ref`). | Confirmed (**[QUESTION]** exact count) |
| BUG-03 | Medium | `Modal.tsx` effect `[onClose]` | `Workspace` passes a new inline `onCancel` each render, so while the dialog is open every parent re-render (e.g. the preview badge, the "Saved" flash) re-runs the effect: cleanup refocuses the opener, then focus is forced back to "Cancel". A keyboard user who tabbed to "Reset" can lose their position. Fix: keep `onClose` in a ref, run the effect once. | Likely |
| BUG-04 | Medium | `Workspace.tsx:289-304` | Wide and narrow layouts are different React trees, so crossing 1024 px unmounts and remounts the editor (new `EditorView`, undo history lost, `viewRef` replaced) and all preview iframes. The draft survives only because `code` lives above, but the undo history and the Task panel open/closed state do not. | Likely |
| BUG-05 | Medium | `useLivePreview.ts` | No timeout. If the iframe never sends `ready`/`rendered` (infinite loop in user code, `frame.html` 404, blocked by an extension), status stays "Updating…" forever with no error. A `while(true)` in a sandboxed iframe may also freeze the host tab in browsers that put same-site sandboxed frames in the same process. | **Reproduced** in Playwright (headless Chromium): the host tab freezes and the editor stops responding. `e2e/exercise.spec.ts` E2E-007 is `fixme` |
| BUG-06 | Low | `progress.ts:22-25` | `storage` handler checks `event.key?.startsWith("rip:")`. `localStorage.clear()` in another tab fires an event with `key === null`, so this tab never refreshes. | Confirmed |
| BUG-07 | Low | `hooks.ts:21-27` | `aiStatusPromise` is cached forever, including a failure converted to `false`. One failed `GET /api/review` (offline blip, cold start) shows "AI review off" until a full reload, and `Workspace` then submits without AI. | Confirmed |
| BUG-08 | Medium | `useReview.ts` + `api/review/route.ts` | Client sends `code` without a length check; the route rejects `code > 20 000` with 400 "Invalid review request.", which the user sees as a vague AI failure. Pasting a large file also costs a round trip. Check on the client and show a clear message. | Confirmed |
| BUG-09 | Low | `SolutionPanel.tsx:340-354` | Effect depends on `active`, so every switch to the Solution tab refetches. `error` is never cleared on retry, so one failure leaves the error visible even if a later fetch would succeed. No retry button. | Confirmed |
| BUG-10 | Medium | `api/review/route.ts`, `api/solution/[id]/route.ts` | No rate limit or auth on `POST /api/review` (each call spends AI Gateway credit; up to 60 s and 2 model calls). `GET /api/solution/:id` is public too, so the "locked until you submit" rule is client-side only. **[QUESTION]** is that acceptable for a free practice site? | Question |
| BUG-11 | Low | `Workspace.tsx` `TabButton` | ARIA tabs without `aria-controls`/`id` pairing and without arrow-key support. | Confirmed |
| BUG-12 | Low | `components/blog/Markdown.tsx` | Link `href` that isn't `/…` becomes `<a href>` unfiltered, so `javascript:` would pass. Content is first-party, so risk is low, but a scheme allow-list (`http`, `https`, `mailto`) is cheap. | Confirmed (low risk) |
| BUG-13 | Low | `ui.tsx` `Inline` and `Markdown` `Inline` | Regex `**[^*]+**` fails on bold text containing `*` and on `` ` `` inside bold; unbalanced markers are rendered literally. Exercise and AI text goes through this. Cosmetic. | Confirmed |
| BUG-14 | Low | `progress.ts` `useStatuses` | The snapshot function runs `JSON.parse` for every id on every store read (React calls it on each render and on each store change). Fine at 47 ids, wasteful on `/`. | Confirmed (perf only) |
| BUG-15 | Medium | `app/layout.tsx` | Google Analytics script is injected unconditionally, with no consent banner. **[QUESTION]** are EU/UK users in scope? If yes this needs a consent step. | Question |
| BUG-16 | Low | `Workspace.tsx:62-66` | `latestCode.current = code` is assigned inside an effect, so a flush that runs in the same commit (rare) could read the previous value. Assign during render or in `onChange` instead. | Likely (rare) |
| BUG-17 | Low | `FeedbackPanel.tsx` keys | `key={index}` on `good`, `ai-note-*`, `reasons` lists. Safe today (lists aren't reordered or edited) but flag if they become interactive. | Confirmed (benign) |
| BUG-18 | Low | `layout.tsx` | `<html className="… dark …">` is hard-coded and `getServerSnapshot` returns `"dark"`. Light-theme users get a hydration swap handled by `suppressHydrationWarning` and `themeInitScript`; verify there is no flash (THEME-003). | Question |
| BUG-19 | Info | working tree | `Workspace.tsx`, `FeedbackPanel.tsx`, `ExerciseLoader.tsx`, `exercises/index.ts`, `types.ts`, `SuggestedNext.tsx`, `lib/suggestions.ts` and `tests/suggestions.test.ts` are uncommitted. Test the working tree, not `HEAD`. | n/a |
| BUG-20 | Low | `components/blog/Markdown.tsx` table header | `<th key={header}>` collides when two headers have the same text, so React warns about duplicate keys and may drop or duplicate cells on update. Use the index (or index + text). Pinned by a test in `tests/components/blog.test.tsx`. | Confirmed |
| BUG-21 | Low | `blog/markdown.ts` `isTableSeparator` | The separator regex needs at least two columns, so in a one-column table the `---` row is rendered as a body row. Pinned in `tests/markdown.test.ts`. Allow one column, or avoid one-column tables. | Confirmed |
| BUG-22 | Low | `blog/markdown.ts` `splitTableRow` | Splits on every `\|`, including inside code spans, so `` `a|b` `` becomes two cells. Pinned in `tests/markdown.test.ts`. No article hits it today. | Confirmed (latent) |
| BUG-23 | Medium | `/exercise/[id]`, `/blog/[slug]` (Cache Components + PPR) | The **first** request to an unseen unknown URL after a server start (e.g. `/blog/zzz`, `/exercise/zzz`) returns HTTP **200** with the not-found page (`noindex`); later requests return 404. Reproduced with `curl` on `next start`. Crawlers and monitors can see a soft 404. Check whether `dynamicParams = false` or moving the lookup before the first streamed byte fixes it. | Confirmed (E2E-011 warms up the route first) |
| BUG-24 | Medium | `Workspace.tsx` Output `role="tablist"` | The `PreviewStatusBadge` (`role="status"`) is a child of the tablist, which axe reports as **critical** (`aria-required-children`): a tablist may only contain tabs. Move the badge outside the tablist element. | **Fixed**: the badge now sits beside the tablist, not inside it. |
| BUG-25 | Medium | `ThemeToggle` | Its `aria-label` ("Switch to light theme") doesn't contain the visible text, so voice-control users saying the visible label can't activate it (`label-content-name-mismatch`, WCAG 2.5.3). | **Fixed**: `aria-label` is now "Dark theme, switch to light", which starts with the visible text. |
| BUG-26 | Medium | `TaskPanel` requirement icons | `aria-label` ("Passed", "Not met", "Not checked yet") on a plain `<span>` is prohibited (`aria-prohibited-attr`), so screen readers may ignore it and the status is lost. Use `role="img"` or visually-hidden text. | **Fixed**: icons have `role="img"` (`tests/components/a11y.test.tsx`). |
| BUG-27 | Medium | Task panel (`max-h-[38vh]`) and CodeMirror `.cm-scroller` | Scrollable regions that keyboard users can't focus (`scrollable-region-focusable`). Give the Task panel `tabIndex={0}` and a label. CodeMirror's scroller is reachable via the editor itself, so check whether this one is a false positive. | **Fixed**: the Task details and Feedback scroll areas are `role="region"` with `tabIndex=0`; the editor content gets `tabindex="0"` (it was not a false positive for read-only editors). |
| BUG-28 | Medium | Light theme + CodeMirror theme | Contrast below 4.5:1: status pills (emerald-600 on tint is 3.31), white text on the sky-600 accent buttons (4.09), accent links in blog articles (3.92), and `oneDark` keywords on the active line (4.43). | **Fixed**: light accent `#0369a1`, muted `#5f5f69`, status text `-700/-800` in light, and flatter CodeMirror backgrounds so token colors reach 4.5:1. |
| BUG-29 | Medium | `useLivePreview.ts` `rendered` handler | Race: an older frame that finishes rendering **after** a newer compile failed called `setError(null)`, so the syntax-error overlay vanished and the badge stayed on "Updating…" with no error shown. Found as a flaky E2E-003 under CPU load. **Fixed**: a late `rendered` no longer clears the error unless it is for the latest code (`preview.test.tsx`, "race under load"). | Confirmed, fixed |
| BUG-30 | High | `lib/sandbox-client.ts` | The hidden test frame was `visibility: hidden` and unfocused, so focus-based exercise checks failed for correct solutions in real browsers (`refs-focus-input`, `refs-forward-ref`). See `EXERCISE_TEST_PLAN.md` EXBUG-01. **Fixed.** | Confirmed, fixed |
| BUG-31 | Medium | `Workspace.tsx` | Keyboard focus dropped to `<body>` after Submit because the button is disabled while checking. **Fixed** (focus returns to Submit). | Confirmed, fixed |
| BUG-32 | Medium | `lib/checks/analyze.ts` | `return undefined;` counted as an effect cleanup. **Fixed.** | Confirmed, fixed |
| BUG-33 | Medium | Exercise checks | Five exercises accepted broken solutions (missing key, dead input, `useEffect` reset, no cleanup, loading not reset). **Fixed**, see `EXERCISE_TEST_PLAN.md` EXBUG-04 to 07. | Confirmed, fixed |

No missing `key` on dynamic lists (BUG-20 is a duplicate key, not a missing one), no state mutation, and no missing cleanup were found in the host app. Effects in `Workspace`, `useLivePreview`, `Modal`, `useAiEnabled` and `SolutionPanel` all clean up their listeners and timers.

---

## 7. Tooling setup

The project already uses **Vitest 5** (node environment) with `jsdom` installed. The Next.js 16 testing guide (`node_modules/next/dist/docs/01-app/02-guides/testing/vitest.md`) uses Vitest + RTL + `@vitejs/plugin-react`. Keep the existing node tests untouched and add a second, jsdom project for components.

### 7.1 Install

```bash
npm install -D @testing-library/react @testing-library/dom @testing-library/user-event \
  @testing-library/jest-dom @vitejs/plugin-react

# E2E (optional)
npm install -D @playwright/test @axe-core/playwright
npx playwright install chromium
```

`jsdom`, `vitest` and `vite` are already in `devDependencies`. `vite-tsconfig-paths` is not needed because `@` is aliased manually.

### 7.2 `vitest.config.mts`

```ts
import path from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

const alias = { "@": path.resolve(import.meta.dirname, "src") };

export default defineConfig({
  test: {
    testTimeout: 30_000,
    projects: [
      {
        // Existing tests: unchanged behaviour
        resolve: { alias },
        test: { name: "unit", environment: "node", include: ["tests/**/*.test.ts"] },
      },
      {
        plugins: [react()],
        resolve: { alias },
        test: {
          name: "components",
          environment: "jsdom",
          include: ["tests/components/**/*.test.tsx"],
          setupFiles: ["tests/setup/components.ts"],
          css: false,
          restoreMocks: true,
        },
      },
    ],
  },
});
```

**[QUESTION]** `test.projects` is the current Vitest multi-environment mechanism, but confirm against the installed Vitest 5 docs before relying on it. Fallback: add `// @vitest-environment jsdom` at the top of each component test file and widen `include`.

### 7.3 `tests/setup/components.ts`

```ts
import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";

// Analytics is a side effect we never want in tests
vi.mock("@/lib/analytics", () => ({ trackEvent: vi.fn() }));

// CodeMirror needs layout APIs jsdom lacks; swap it for a textarea
vi.mock("@/components/workspace/CodeEditor", () => ({
  CodeEditor: ({ value, onChange, readOnly, ariaLabel = "Code editor" }: {
    value: string; onChange?: (v: string) => void; readOnly?: boolean; ariaLabel?: string;
  }) => (
    <textarea aria-label={ariaLabel} value={value} readOnly={readOnly}
      onChange={(e) => onChange?.(e.target.value)} />
  ),
}));

beforeEach(() => {
  localStorage.clear();
  document.documentElement.className = "dark";
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: query.includes("min-width: 1024px"), // wide by default; override per test
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
```

The mock factory above contains JSX, so rename the file to `tests/setup/components.tsx` (and update `setupFiles`) or write it with `React.createElement`.

### 7.4 Helpers worth writing once

- `tests/components/helpers/exercise.ts`: `makeExercise(overrides)` returning a minimal `ClientExercise`, and `makeReport(overrides)` returning a `ReviewReport`.
- `tests/components/helpers/storage.ts`: `seedProgress(id, {solved, submissions})`, `seedCode(id, code)`.
- Mock `@/lib/sandbox-client` → `runTestsInFrame` for integration tests so no real iframe is needed. The existing `tests/helpers/sandbox.ts` (`jsdomRunner`) can also be reused to run **real** checks against typed code in jsdom.
- Alias `server-only` to an empty module in the components project if a test imports `@/exercises` (it throws outside the server). Prefer importing `@/exercises/all`, as the existing tests do.

### 7.5 `package.json` scripts

```json
{
  "scripts": {
    "test": "vitest run",
    "test:unit": "vitest run --project unit",
    "test:components": "vitest run --project components",
    "test:watch": "vitest --project components",
    "test:coverage": "vitest run --coverage",
    "e2e": "playwright test",
    "check": "npm run lint && npm run typecheck && npm test"
  }
}
```

`npm run check` (used by CI, Husky and Vercel's `buildCommand`) keeps working because `npm test` now runs both projects. Add `@vitest/coverage-v8` only if you want coverage.

### 7.6 Playwright (optional): `playwright.config.ts`

```ts
import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  use: { baseURL: "http://localhost:3000", trace: "on-first-retry" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  webServer: {
    command: "npm run build && npm run start",
    url: "http://localhost:3000",
    reuseExistingServer: !process.env.CI,
    timeout: 240_000,
    // leave AI_GATEWAY_API_KEY unset so AI is off; mock /api/review with page.route when testing it
  },
});
```

Add `e2e/` and `test-results/` / `playwright-report/` to `.gitignore` and exclude `e2e/**` from the ESLint and Vitest globs if needed.

### 7.7 Suggested order of work

1. Install + config + setup file, with one smoke test (`ProgressBar` or `SuggestedNext`).
2. Unit/hook tests: PROGRESS, HOOKS, API (cheap, high value).
3. Component tests: FEEDBACK, SOLUTION, MODAL, WORKSPACE (the core loop).
4. Fix BUG-01, 03, 06, 07, 08 with a failing test first.
5. Playwright E2E-001 to E2E-007.
6. Axe scan and the manual UI/A11y checklists before release.
