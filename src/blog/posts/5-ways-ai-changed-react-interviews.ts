import type { Article } from "../types";

export const post: Article = {
  slug: "5-ways-ai-changed-react-interviews",
  title: "5 ways AI changed React interviews",
  description:
    "Five ways AI changed React interviews: review generated code, skip syntax drills, treat races and keys as the bar, expect shorter take-homes, and judge a draft.",
  date: "2026-12-12",
  tags: ["AI", "interview", "interview prep"],
  relatedExercises: [
    "lists-users",
    "lists-filter",
    "fetch-search-abort",
    "effects-countdown",
    "forms-signup",
    "perf-usememo-filter",
  ],
  faq: [
    {
      question: "Did AI make React interviews easier?",
      answer:
        "The blank-file syntax round got easier to fake and harder to justify, so many loops got harder in a different way. Interviewers now ask you to review a component that already compiles, catch index keys, stale effects, and fetch races, and explain which generated lines you would refuse.",
    },
    {
      question: "Do React interviews allow ChatGPT or Copilot?",
      answer:
        "Some do, some ban them for the live hour. When the tool is allowed, you are graded on which suggestions you keep and which bugs you remove. When it is banned, you still have to type the pattern yourself: immutable updates, effect cleanup, list keys, forms, and a fetch with loading and error.",
    },
    {
      question: "What replaced the 'build a component from scratch' React interview?",
      answer:
        "A review. The interviewer pastes a draft and asks what you would change before it ships: the key, the state update, the effect that copies props into state, and the request that can resolve out of order. Take-homes got shorter for the same reason.",
    },
    {
      question: "How should I practice React interviews if I already use AI every day?",
      answer:
        "Solve a small exercise yourself on a timer, then ask a model for its version and diff them. Keep a clearer structure. Reject a missing loading state, an index key, a mutation, or an effect that only copies state. Redo it the next day from a blank file.",
    },
  ],
  body: `A model can write a filtered list, a form, and a fetch in the time it used to take to open the editor. React interviews stayed. The hour changed jobs.

The old hour proved you could produce React. The current hour proves you can tell when the React is wrong. These five shifts show up in live rounds, take-homes, and the follow-ups interviewers actually ask.

| Then | Now |
| --- | --- |
| Write a component from a blank file | Review a component that already compiles |
| Name the hook | Say when you would refuse it |
| Happy-path fetch | Loading, error, abort, and the race |
| A weekend CRUD app | A short bug fix, or a diff to accept |
| Memorize APIs | Write it yourself, then judge a draft |

## 1. The task is "what's wrong with this?"

Plenty of loops still start from a blank file. More of them start from a component that already looks finished. The interviewer pastes a draft — sometimes labeled as model output, sometimes not — and asks what you would change before it ships.

The draft usually compiles. The bugs are the ones a fluent generator still ships:

- The list uses the array index as \`key\`.
- An update mutates the array, then passes that same reference to the setter.
- A search \`fetch\` has no cleanup, so a slow response can paint over a newer query.
- A filtered list lives in state and is copied there with an effect, instead of being derived during render.

You are scored on the review. Point at one line, say what breaks, and write the replacement.

\`\`\`jsx
{users.map((user, index) => (
  <li key={index}>{user.name}</li>
))}
\`\`\`

\`\`\`jsx
{users.map((user) => (
  <li key={user.id}>{user.name}</li>
))}
\`\`\`

The index looks fine until the list is filtered, sorted, or a row holds an input. React then reuses the wrong component for the wrong person. That follow-up is in [why index as key fails interviews](/blog/react-list-keys).

Practice the review on [a list of users](/exercise/lists-users), a [filterable list](/exercise/lists-filter), and [search that cancels the previous request](/exercise/fetch-search-abort).

## 2. Syntax got cheap. Judgment got expensive.

"What does \`useMemo\` return?" is a weak question when anyone in the room can ask a model the same thing. Interviewers moved to decisions a model will get wrong in either direction:

- Wrapping a ten-item list in \`useMemo\` and \`useCallback\` because it "might be slow."
- Putting one value in Context when a prop would do, then re-rendering the whole tree.
- Extracting a hook that is used once, or leaving a 200-line component that should have been three.
- Copying props into state with an effect, so the UI renders twice and can go stale.

A strong answer names the cost. Memoization has a cost. Context re-renders every subscriber when the value changes. An effect that only derives state is the wrong tool. You do not need every API. You need to refuse the ones that do not earn their place.

Read the tradeoffs in [useMemo, useCallback, and React.memo](/blog/react-memo-usememo-usecallback), [when Context is the wrong tool](/blog/react-context-api-interview), and [custom hooks](/blog/custom-hooks-interview-questions). The "do not use an effect for this" cases are in [useEffect interview questions](/blog/useeffect-interview-questions).

Practice by deciding, not by reciting: [memoize an expensive filter](/exercise/perf-usememo-filter), [extract useToggle](/exercise/hooks-use-toggle), and [a theme in Context](/exercise/ctx-theme). On the filter, be ready to say what you would delete if the list had twenty rows.

## 3. Time and identity are the filter

Models are fluent on the happy path. They are weaker at identity and time: which row is which after a reorder, which response belongs to which keystroke, which interval is still running after unmount.

Senior screens linger there on purpose.

**Keys.** Take the key from the data. Be ready to walk through a list of inputs, remove the first row, and show why index keys attach the wrong value to the wrong person.

**Cleanup.** If the effect starts a timer, a listener, or a request, it returns a function that stops it. React Strict Mode runs the effect twice in development, so a missing cleanup shows up before anyone asks.

**Races.** Check \`res.ok\`, because \`fetch\` does not reject on a 404. Abort the previous request when the query changes, and ignore \`AbortError\` so a cancelled call does not look like a failure. Without that, a slow response for "re" can arrive after "react" and overwrite it.

\`\`\`jsx
useEffect(() => {
  const controller = new AbortController();
  fetch(\`/api/search?q=\${query}\`, { signal: controller.signal })
    .then((res) => {
      if (!res.ok) throw new Error(\`HTTP \${res.status}\`);
      return res.json();
    })
    .then(setResults)
    .catch((err) => {
      if (err.name !== "AbortError") setError(err.message);
    });
  return () => controller.abort();
}, [query]);
\`\`\`

Write those three without notes and you are ahead of a generated first draft. Interviewers know that.

Practice: [countdown with cleanup](/exercise/effects-countdown), [search with cancellation](/exercise/fetch-search-abort), [users with real keys](/exercise/lists-users). The longer versions are [the useEffect cleanup function](/blog/react-useeffect-cleanup-function) and [data fetching in interviews](/blog/react-data-fetching-interview).

## 4. Take-homes shrank into reviews

A weekend CRUD app used to be a signal. It is a weak signal when a model can scaffold the routes, the form, and the list before lunch. Companies shortened the assignment.

What shows up instead:

- A small bug in an existing component, plus a short note on why your change is the one.
- A diff to accept or reject line by line, including a suggestion you should turn down.
- A pairing session where the interviewer pastes model output and you decide what to keep.
- A short exercise with the tool left on, graded on the questions you asked and the bugs you removed.

Some teams ban the tool for the live hour. Some leave it open. The score moved from how much code landed to whether the code that landed is the right model of state. If the laptop is locked, you still type the pattern. If the tool is open, you still defend every line you accept.

A take-home that still means something is one of the five in [what React coding interviews actually test](/blog/top-5-react-interview): an immutable update, an effect with cleanup, a keyed list, a controlled form, and a fetch with loading and error. [Sign-up with validation](/exercise/forms-signup) is the form version. Finish it, then read the diff as if you were the interviewer.

## 5. Practice is: write it, then review a draft

Prompting through a syllabus trains the wrong muscle. You will not have the pattern when you have to type it, and you will not see the bug when the draft is formatted and confident.

Use a loop that matches the hour:

1. Set a timer and solve one exercise yourself. Say the state, the effect, and the edge cases out loud.
2. Ask a model for its version only after yours runs.
3. Diff them. Keep a clearer name or a smaller component. Reject a missing error state, an index key, a mutation, or an effect that only copies state.
4. Redo it the next day from a blank file.

That judgment is the interview. The editor on this site is the first step: submit, see which requirement failed, and apply a minimal fix you can explain.

Start with one of each:

1. [Filter a list](/exercise/lists-filter) and derive the visible rows during render.
2. [Cancel a search request](/exercise/fetch-search-abort) when the query changes.
3. [Clear a countdown](/exercise/effects-countdown) on unmount.
4. [Validate a sign-up form](/exercise/forms-signup) on submit.
5. [Memoize an expensive filter](/exercise/perf-usememo-filter), and say when you would skip the memo.

For the reason the fundamentals still matter once the draft is free, read [why learn React in the AI era](/blog/react-interview-in-the-ai-era). For a week-by-week plan, use [how to prepare for a React coding interview](/blog/react-coding-interview-prep).

Last updated December 12, 2026.

Part of the [React interview questions guide](/blog/react-interview-questions): the topics interviewers ask about, each with a live coding exercise.
`,
};
