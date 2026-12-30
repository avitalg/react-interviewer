import type { Exercise } from "../types";
import type { TestApi } from "@/sandbox/types";

export const stateExercises: Exercise[] = [
  {
    id: "state-counter",
    topic: "state",
    title: "Counter",
    difficulty: "Easy",
    solutionExplanation: `Keep the count in \`useState\`, not a plain variable — only a setter triggers a re-render. Use the updater form (\`c => c + 1\`) so each click is based on the latest value, and disable Decrement when the count is 0.`,
    description: `The classic warm-up. The starter code keeps the count in a plain variable, so clicking does nothing visible. Fix it with state.`,
    requirements: [
      { id: "display", text: "Show the count (starting at `0`) in an element with `data-testid=\"count\"`." },
      { id: "inc-dec", text: "**Increment** adds 1 and **Decrement** subtracts 1." },
      { id: "min", text: "The count never goes below 0: **Decrement** is `disabled` when the count is 0." },
      { id: "reset", text: "**Reset** sets the count back to 0." },
      { id: "state", text: "Keep the count in React state with `useState`." },
    ],
    starterCode: `export default function App() {
  let count = 0;

  // TODO: this doesn't re-render. Use state instead.
  return (
    <div>
      <p data-testid="count">{count}</p>
      <button onClick={() => { count = count + 1; }}>Increment</button>
      <button onClick={() => { count = count - 1; }}>Decrement</button>
      <button>Reset</button>
    </div>
  );
}
`,
    referenceSolution: `import { useState } from 'react';

export default function App() {
  const [count, setCount] = useState(0);

  return (
    <div>
      <p data-testid="count">{count}</p>
      <button onClick={() => setCount((c) => c + 1)}>Increment</button>
      <button onClick={() => setCount((c) => c - 1)} disabled={count === 0}>
        Decrement
      </button>
      <button onClick={() => setCount(0)}>Reset</button>
    </div>
  );
}
`,
    checks: [
      {
        id: "starts-at-zero",
        requirementId: "display",
        label: "The count starts at 0",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          t.expect(t.screen.getByTestId("count").textContent?.trim(), 'data-testid="count"').toBe("0");
        },
      },
      {
        id: "increment-decrement",
        requirementId: "inc-dec",
        label: "Increment and Decrement update the count",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          const increment = t.screen.getByRole("button", { name: "Increment" });
          await t.click(increment);
          await t.click(increment);
          await t.click(increment);
          t.expect(t.screen.getByTestId("count").textContent?.trim(), "After 3 increments").toBe("3");
          await t.click(t.screen.getByRole("button", { name: "Decrement" }));
          t.expect(t.screen.getByTestId("count").textContent?.trim(), "After decrementing").toBe("2");
        },
      },
      {
        id: "never-negative",
        requirementId: "min",
        label: "Decrement is disabled at 0",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          const decrement = t.screen.getByRole("button", { name: "Decrement" }) as HTMLButtonElement;
          t.assert(decrement.disabled, "Decrement should be disabled when the count is 0.");
          await t.click(decrement);
          t.expect(t.screen.getByTestId("count").textContent?.trim(), "The count").toBe("0");
          await t.click(t.screen.getByRole("button", { name: "Increment" }));
          t.assert(!decrement.disabled, "Decrement should be enabled once the count is above 0.");
        },
      },
      {
        id: "reset",
        requirementId: "reset",
        label: "Reset sets the count to 0",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          const increment = t.screen.getByRole("button", { name: "Increment" });
          await t.click(increment);
          await t.click(increment);
          await t.click(t.screen.getByRole("button", { name: "Reset" }));
          t.expect(t.screen.getByTestId("count").textContent?.trim(), "After Reset").toBe("0");
        },
      },
      { id: "use-state", requirementId: "state", label: "Uses useState", kind: "static", rule: { rule: "usesHook", hook: "useState" } },
    ],
  },
  {
    id: "state-todo-list",
    topic: "state",
    title: "Todo list",
    difficulty: "Medium",
    solutionExplanation: `Store todos as \`{id, text, done}[]\`. Add with spread, toggle with \`map\`, and delete with \`filter\` — never mutate the array. The remaining count is derived from the list during render, not stored separately.`,

    description: `Build a small todo list. The starter code has a bug that interviewers love: it **mutates state**, so React doesn't re-render. Fix it and add the missing features.`,
    requirements: [
      { id: "add", text: "Typing in the input (placeholder `Add a todo`) and clicking **Add** (or pressing Enter) adds the todo to the list, then clears the input." },
      { id: "empty", text: "Empty or whitespace-only todos are not added." },
      { id: "toggle", text: "Each todo has a checkbox that toggles whether it's done." },
      { id: "delete", text: "Each todo has a **Delete** button that removes it." },
      { id: "remaining", text: "Show `N left` (todos not done) in an element with `data-testid=\"remaining\"`." },
      { id: "immutable", text: "Update state immutably (no `push`/`splice` on state) and give each `<li>` a stable `key` (not the index)." },
    ],
    starterCode: `import { useState } from 'react';

export default function App() {
  const [todos, setTodos] = useState([]);
  const [text, setText] = useState('');

  function addTodo() {
    todos.push({ text: text, done: false });
    setTodos(todos);
  }

  return (
    <div>
      <input placeholder="Add a todo" value={text} onChange={(e) => setText(e.target.value)} />
      <button onClick={addTodo}>Add</button>
      <ul>
        {todos.map((todo, index) => (
          <li key={index}>{todo.text}</li>
        ))}
      </ul>
    </div>
  );
}
`,
    referenceSolution: `import { useState } from 'react';

let nextId = 1;

export default function App() {
  const [todos, setTodos] = useState([]);
  const [text, setText] = useState('');

  function addTodo() {
    const trimmed = text.trim();
    if (!trimmed) return;
    setTodos([...todos, { id: nextId++, text: trimmed, done: false }]);
    setText('');
  }

  function toggleTodo(id) {
    setTodos(todos.map((todo) => (todo.id === id ? { ...todo, done: !todo.done } : todo)));
  }

  function deleteTodo(id) {
    setTodos(todos.filter((todo) => todo.id !== id));
  }

  const remaining = todos.filter((todo) => !todo.done).length;

  return (
    <div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          addTodo();
        }}
      >
        <input placeholder="Add a todo" value={text} onChange={(e) => setText(e.target.value)} />
        <button type="submit">Add</button>
      </form>
      <ul>
        {todos.map((todo) => (
          <li key={todo.id}>
            <label style={{ textDecoration: todo.done ? 'line-through' : 'none' }}>
              <input type="checkbox" checked={todo.done} onChange={() => toggleTodo(todo.id)} />
              {todo.text}
            </label>
            <button onClick={() => deleteTodo(todo.id)}>Delete</button>
          </li>
        ))}
      </ul>
      <p data-testid="remaining">{remaining} left</p>
    </div>
  );
}
`,
    checks: [
      {
        id: "adds",
        requirementId: "add",
        label: "Adding a todo shows it and clears the input",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          const input = t.screen.getByPlaceholderText("Add a todo") as HTMLInputElement;
          await t.type(input, "Buy milk");
          await t.click(t.screen.getByRole("button", { name: "Add" }));
          t.assert(t.screen.queryByText(/Buy milk/), 'After adding "Buy milk" it should appear in the list.');
          t.expect(input.value, "The input should be cleared after adding").toBe("");
          await t.type(input, "Walk dog");
          await t.keyDown(input, "Enter");
          t.assert(t.screen.queryByText(/Walk dog/), "Pressing Enter in the input should add the todo too.");
          t.expect(t.screen.$$("li").length, "Number of todos").toBe(2);
        },
      },
      {
        id: "no-empty",
        requirementId: "empty",
        label: "Blank todos are ignored",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          const input = t.screen.getByPlaceholderText("Add a todo");
          await t.type(input, "   ");
          await t.click(t.screen.getByRole("button", { name: "Add" }));
          t.expect(t.screen.$$("li").length, "A whitespace-only todo should not be added; list length").toBe(0);
        },
      },
      {
        id: "toggle",
        requirementId: "toggle",
        label: "A checkbox toggles a todo",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          await t.type(t.screen.getByPlaceholderText("Add a todo"), "Buy milk");
          await t.click(t.screen.getByRole("button", { name: "Add" }));
          const item = t.screen.getByText(/Buy milk/).closest("li");
          t.assert(item, "Each todo should be an <li>.");
          const checkbox = t.within(item).getByRole("checkbox") as HTMLInputElement;
          t.assert(!checkbox.checked, "New todos should start not done.");
          await t.click(checkbox);
          t.assert((t.within(t.screen.getByText(/Buy milk/).closest("li")!).getByRole("checkbox") as HTMLInputElement).checked, "Clicking the checkbox should mark the todo done.");
        },
      },
      {
        id: "delete",
        requirementId: "delete",
        label: "Delete removes a todo",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          const input = t.screen.getByPlaceholderText("Add a todo");
          for (const text of ["One", "Two", "Three"]) {
            await t.type(input, text);
            await t.click(t.screen.getByRole("button", { name: "Add" }));
          }
          const two = t.screen.getByText(/Two/).closest("li");
          t.assert(two, "Each todo should be an <li>.");
          await t.click(t.within(two).getByRole("button", { name: "Delete" }));
          t.assert(!t.screen.queryByText(/Two/), '"Two" should be removed.');
          t.expect(t.screen.$$("li").length, "Remaining todos").toBe(2);
        },
      },
      {
        id: "remaining",
        requirementId: "remaining",
        label: "Shows how many todos are left",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          const input = t.screen.getByPlaceholderText("Add a todo");
          for (const text of ["One", "Two"]) {
            await t.type(input, text);
            await t.click(t.screen.getByRole("button", { name: "Add" }));
          }
          t.expect(t.screen.getByTestId("remaining").textContent?.trim(), "remaining").toBe("2 left");
          const one = t.screen.getByText(/One/).closest("li")!;
          await t.click(t.within(one).getByRole("checkbox"));
          t.expect(t.screen.getByTestId("remaining").textContent?.trim(), "remaining after completing one").toBe("1 left");
        },
      },
      { id: "no-mutation", requirementId: "immutable", label: "State is not mutated", kind: "static", rule: { rule: "noStateMutation" } },
      { id: "keys", requirementId: "immutable", label: "List items have keys", kind: "static", rule: { rule: "listItemsHaveKeys" } },
      { id: "stable-keys", requirementId: "immutable", label: "Keys are not array indexes", kind: "static", rule: { rule: "noIndexAsKey" } },
    ],
  },
  {
    id: "state-undo-redo",
    topic: "state",
    title: "Counter with undo and redo",
    difficulty: "Hard",
    solutionExplanation: `Keep a history array and an index into it. A new edit slices off anything after the index (so redo is discarded), then undo/redo only move the index. The current count is \`history[index]\`.`,

    description: `Add **undo/redo** to a counter. A common approach keeps three pieces of state: the \`past\` values, the \`present\` value and the \`future\` values (or one object holding all three).`,
    requirements: [
      { id: "change", text: "**+1** and **-1** change the count (starting at `0`), shown in `data-testid=\"count\"`." },
      { id: "undo", text: "**Undo** restores the previous value and can be pressed repeatedly back to the start. It's `disabled` when there's nothing to undo." },
      { id: "redo", text: "**Redo** re-applies an undone change. It's `disabled` when there's nothing to redo." },
      { id: "branch", text: "Making a new change after undoing clears the redo history." },
      { id: "immutable", text: "Keep history in state and update it immutably." },
    ],
    starterCode: `import { useState } from 'react';

export default function App() {
  const [count, setCount] = useState(0);

  // TODO: track history so Undo and Redo work
  return (
    <div>
      <p data-testid="count">{count}</p>
      <button onClick={() => setCount(count - 1)}>-1</button>
      <button onClick={() => setCount(count + 1)}>+1</button>
      <button>Undo</button>
      <button>Redo</button>
    </div>
  );
}
`,
    referenceSolution: `import { useState } from 'react';

export default function App() {
  const [history, setHistory] = useState({ past: [], present: 0, future: [] });
  const { past, present, future } = history;

  function change(delta) {
    setHistory({ past: [...past, present], present: present + delta, future: [] });
  }

  function undo() {
    if (past.length === 0) return;
    setHistory({ past: past.slice(0, -1), present: past[past.length - 1], future: [present, ...future] });
  }

  function redo() {
    if (future.length === 0) return;
    setHistory({ past: [...past, present], present: future[0], future: future.slice(1) });
  }

  return (
    <div>
      <p data-testid="count">{present}</p>
      <button onClick={() => change(-1)}>-1</button>
      <button onClick={() => change(1)}>+1</button>
      <button onClick={undo} disabled={past.length === 0}>Undo</button>
      <button onClick={redo} disabled={future.length === 0}>Redo</button>
    </div>
  );
}
`,
    checks: [
      {
        id: "change",
        requirementId: "change",
        label: "+1 and -1 change the count",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          const count = () => t.screen.getByTestId("count").textContent?.trim();
          t.expect(count(), "Initial count").toBe("0");
          await t.click(t.screen.getByRole("button", { name: "+1" }));
          await t.click(t.screen.getByRole("button", { name: "+1" }));
          await t.click(t.screen.getByRole("button", { name: "-1" }));
          t.expect(count(), "After +1, +1, -1").toBe("1");
        },
      },
      {
        id: "undo",
        requirementId: "undo",
        label: "Undo walks back through history",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          const count = () => t.screen.getByTestId("count").textContent?.trim();
          const undo = t.screen.getByRole("button", { name: "Undo" }) as HTMLButtonElement;
          t.assert(undo.disabled, "Undo should be disabled before any change.");
          await t.click(t.screen.getByRole("button", { name: "+1" }));
          await t.click(t.screen.getByRole("button", { name: "+1" }));
          await t.click(t.screen.getByRole("button", { name: "+1" }));
          await t.click(undo);
          t.expect(count(), "After one undo").toBe("2");
          await t.click(undo);
          await t.click(undo);
          t.expect(count(), "After undoing everything").toBe("0");
          t.assert(undo.disabled, "Undo should be disabled at the start of history.");
        },
      },
      {
        id: "redo",
        requirementId: "redo",
        label: "Redo re-applies undone changes",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          const count = () => t.screen.getByTestId("count").textContent?.trim();
          const redo = t.screen.getByRole("button", { name: "Redo" }) as HTMLButtonElement;
          t.assert(redo.disabled, "Redo should be disabled before anything is undone.");
          await t.click(t.screen.getByRole("button", { name: "+1" }));
          await t.click(t.screen.getByRole("button", { name: "+1" }));
          await t.click(t.screen.getByRole("button", { name: "Undo" }));
          await t.click(t.screen.getByRole("button", { name: "Undo" }));
          await t.click(redo);
          t.expect(count(), "After one redo").toBe("1");
          await t.click(redo);
          t.expect(count(), "After two redos").toBe("2");
          t.assert(redo.disabled, "Redo should be disabled when there's nothing left to redo.");
        },
      },
      {
        id: "branch",
        requirementId: "branch",
        label: "A new change clears the redo history",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          await t.click(t.screen.getByRole("button", { name: "+1" }));
          await t.click(t.screen.getByRole("button", { name: "+1" }));
          await t.click(t.screen.getByRole("button", { name: "Undo" }));
          await t.click(t.screen.getByRole("button", { name: "-1" }));
          const redo = t.screen.getByRole("button", { name: "Redo" }) as HTMLButtonElement;
          t.assert(redo.disabled, "After undoing and then making a new change, Redo should be disabled.");
          t.expect(t.screen.getByTestId("count").textContent?.trim(), "Count").toBe("0");
        },
      },
      { id: "no-mutation", requirementId: "immutable", label: "History is not mutated", kind: "static", rule: { rule: "noStateMutation" } },
    ],
  },
  {
    id: "state-star-rating",
    topic: "state",
    title: "Interactive star rating",
    difficulty: "Easy",
    solutionExplanation: `Keep the committed rating and a hover preview in two pieces of state. Render five buttons; the filled count is \`hover || rating\`. Leaving the widget clears hover so the committed rating shows again.`,
    description: `Build a 5-star rating the user can click and preview on hover. (There's a separate display-only star rating in JSX & Components.)`,
    requirements: [
      { id: "stars", text: "Render 5 buttons showing `★` when filled and `☆` when empty. The widget has `aria-label=\"Rating: N out of 5\"`." },
      { id: "click", text: "Clicking a star sets the rating to that value." },
      { id: "hover", text: "Hovering a star previews that many filled stars; leaving the widget restores the committed rating." },
    ],
    starterCode: `export default function App() {
  const rating = 0;

  return (
    <div aria-label={'Rating: ' + rating + ' out of 5'}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button">
          {n <= rating ? '★' : '☆'}
        </button>
      ))}
    </div>
  );
}
`,
    referenceSolution: `import { useState } from 'react';

export default function App() {
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const display = hover || rating;

  return (
    <div
      aria-label={'Rating: ' + rating + ' out of 5'}
      onMouseLeave={() => setHover(0)}
    >
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          onClick={() => setRating(n)}
          onMouseEnter={() => setHover(n)}
        >
          {n <= display ? '★' : '☆'}
        </button>
      ))}
    </div>
  );
}
`,
    checks: [
      {
        id: "stars",
        requirementId: "stars",
        label: "Renders five empty stars",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          const buttons = t.screen.getAllByRole("button");
          t.expect(buttons.length, "Star buttons").toBe(5);
          const filled = buttons.filter((btn) => (btn.textContent ?? "").includes("★")).length;
          t.expect(filled, "Filled stars at first").toBe(0);
          t.assert(t.screen.queryByLabelText(/^Rating: 0 out of 5$/i), 'The widget should be labelled "Rating: 0 out of 5".');
        },
      },
      {
        id: "click",
        requirementId: "click",
        label: "Clicking the 3rd star fills three",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          const buttons = t.screen.getAllByRole("button");
          await t.click(buttons[2]);
          const filled = buttons.filter((btn) => (btn.textContent ?? "").includes("★")).length;
          t.expect(filled, "Filled stars after clicking the 3rd").toBe(3);
          t.assert(t.screen.queryByLabelText(/^Rating: 3 out of 5$/i), 'The label should read "Rating: 3 out of 5".');
        },
      },
      {
        id: "hover",
        requirementId: "hover",
        label: "Hover previews, leave restores",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          const buttons = t.screen.getAllByRole("button");
          await t.click(buttons[2]);
          const { MouseEvent } = t.window as unknown as typeof globalThis;
          await t.act(() => {
            buttons[4].dispatchEvent(new MouseEvent("mouseover", { bubbles: true, cancelable: true, view: t.window }));
            buttons[4].dispatchEvent(new MouseEvent("mouseenter", { bubbles: false, cancelable: true, view: t.window }));
          });
          const filledWhileHover = buttons.filter((btn) => (btn.textContent ?? "").includes("★")).length;
          t.expect(filledWhileHover, "Filled stars while hovering the 5th").toBe(5);
          const widget = t.screen.getByLabelText(/Rating:/i);
          await t.act(() => {
            widget.dispatchEvent(
              new MouseEvent("mouseout", { bubbles: true, cancelable: true, relatedTarget: t.document.body, view: t.window }),
            );
            widget.dispatchEvent(new MouseEvent("mouseleave", { bubbles: false, cancelable: true, view: t.window }));
          });
          const filledAfterLeave = buttons.filter((btn) => (btn.textContent ?? "").includes("★")).length;
          t.expect(filledAfterLeave, "Filled stars after mouseleave").toBe(3);
        },
      },
    ],
  },
  {
    id: "state-reset-key",
    topic: "state",
    title: "Reset state with a key",
    difficulty: "Easy",
    solutionExplanation: `Don't copy the selected user into the input with an effect. Give \`ProfileEditor\` \`key={userId}\` so React remounts it (and its \`useState\`) when the user changes. That's the supported way to reset state when an identity changes.`,
    description: `Switching users should give you a fresh name field. The starter keeps the typed value because the input state lives above the switch.

The React way is to remount the editor with a \`key\`, not to sync props into state in an effect.`,
    requirements: [
      { id: "editor", text: "`ProfileEditor` has a **Name** input (`aria-label=\"Name\"`)." },
      { id: "switch", text: "`App` has **Ada** and **Grace** buttons that switch the current user." },
      { id: "reset", text: "Switching users clears the input. Do it by remounting the editor with `key={userId}` — not a `useEffect` that copies the user into state." },
    ],
    starterCode: `import { useState } from 'react';

export default function App() {
  const [userId, setUserId] = useState('ada');
  const [name, setName] = useState('');

  return (
    <div>
      <p>Editing {userId}</p>
      <button onClick={() => setUserId('ada')}>Ada</button>
      <button onClick={() => setUserId('grace')}>Grace</button>
      <input aria-label="Name" value={name} onChange={(e) => setName(e.target.value)} />
    </div>
  );
}
`,
    referenceSolution: `import { useState } from 'react';

function ProfileEditor() {
  const [name, setName] = useState('');
  return <input aria-label="Name" value={name} onChange={(e) => setName(e.target.value)} />;
}

export default function App() {
  const [userId, setUserId] = useState('ada');

  return (
    <div>
      <p>Editing {userId}</p>
      <button onClick={() => setUserId('ada')}>Ada</button>
      <button onClick={() => setUserId('grace')}>Grace</button>
      <ProfileEditor key={userId} />
    </div>
  );
}
`,
    checks: [
      { id: "defines", requirementId: "editor", label: "Defines ProfileEditor", kind: "static", rule: { rule: "definesComponent", name: "ProfileEditor" } },
      { id: "key", requirementId: "reset", label: "Remounts ProfileEditor with a key", kind: "static", rule: { rule: "componentHasKey", name: "ProfileEditor" } },
      { id: "no-effect", requirementId: "reset", label: "Doesn't copy the user into state with useEffect", kind: "static", rule: { rule: "usesHook", hook: "useEffect", min: 0, max: 0 } },
      {
        id: "editor",
        requirementId: "editor",
        label: "Renders a Name input",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          t.assert(t.screen.queryByLabelText(/^Name$/i), 'Render an input labelled "Name".');
        },
      },
      {
        id: "switch",
        requirementId: "switch",
        label: "Ada and Grace buttons switch the user",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          t.assert(t.screen.queryByRole("button", { name: "Ada" }), "Render an Ada button.");
          t.assert(t.screen.queryByRole("button", { name: "Grace" }), "Render a Grace button.");
        },
      },
      {
        id: "reset",
        requirementId: "reset",
        label: "Switching users clears the input",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          const input = t.screen.getByLabelText(/^Name$/i) as HTMLInputElement;
          await t.type(input, "X");
          t.expect(input.value, "Typed value").toBe("X");
          await t.click(t.screen.getByRole("button", { name: "Grace" }));
          const next = t.screen.getByLabelText(/^Name$/i) as HTMLInputElement;
          t.expect(next.value, "Name after switching to Grace").toBe("");
          await t.type(next, "Y");
          t.expect(next.value, "Typed value for Grace").toBe("Y");
          await t.click(t.screen.getByRole("button", { name: "Ada" }));
          const back = t.screen.getByLabelText(/^Name$/i) as HTMLInputElement;
          t.expect(back.value, "Name after switching back to Ada").toBe("");
        },
      },
    ],
  },
  {
    id: "state-tic-tac-toe",
    topic: "state",
    title: "Tic-tac-toe",
    difficulty: "Hard",
    solutionExplanation: `Keep the nine squares and whose turn it is in state. A click writes the current mark only when the square is empty and there is no winner. Derive the winner and the status text during render instead of storing them separately. Reset restores the empty board.`,
    description: `Build tic-tac-toe. Two players take turns placing **X** and **O**. The game ends when someone gets three in a row, or when the board is full.

The starter draws the board but never stores a move.`,
    requirements: [
      { id: "board", text: "Render 9 buttons with `aria-label` `Square 1` through `Square 9`. X starts." },
      { id: "play", text: "Clicking an empty square places the current player's mark and switches turns. Clicking a filled square does nothing." },
      { id: "status", text: "Show `Next: X` or `Next: O` in `data-testid=\"status\"`. When someone wins, show `Winner: X` or `Winner: O`. When the board is full with no winner, show `Draw`." },
      { id: "lock", text: "After a winner or a draw, further clicks do not change the board." },
      { id: "reset", text: "**Reset** clears the board and starts again with X." },
    ],
    starterCode: `export default function App() {
  return (
    <div>
      <p data-testid="status">Next: X</p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 48px)', gap: 4 }}>
        {Array.from({ length: 9 }, (_, index) => (
          <button key={index} aria-label={'Square ' + (index + 1)} style={{ height: 48 }}>
            {/* mark */}
          </button>
        ))}
      </div>
      <button>Reset</button>
    </div>
  );
}
`,
    referenceSolution: `import { useState } from 'react';

function winnerOf(squares) {
  const lines = [
    [0, 1, 2],
    [3, 4, 5],
    [6, 7, 8],
    [0, 3, 6],
    [1, 4, 7],
    [2, 5, 8],
    [0, 4, 8],
    [2, 4, 6],
  ];
  for (const [a, b, c] of lines) {
    if (squares[a] && squares[a] === squares[b] && squares[a] === squares[c]) return squares[a];
  }
  return null;
}

export default function App() {
  const [squares, setSquares] = useState(Array(9).fill(null));
  const [xIsNext, setXIsNext] = useState(true);
  const winner = winnerOf(squares);
  const draw = !winner && squares.every(Boolean);
  const locked = Boolean(winner) || draw;

  function play(index) {
    if (locked || squares[index]) return;
    const next = squares.slice();
    next[index] = xIsNext ? 'X' : 'O';
    setSquares(next);
    setXIsNext(!xIsNext);
  }

  function reset() {
    setSquares(Array(9).fill(null));
    setXIsNext(true);
  }

  let status = 'Next: ' + (xIsNext ? 'X' : 'O');
  if (winner) status = 'Winner: ' + winner;
  else if (draw) status = 'Draw';

  return (
    <div>
      <p data-testid="status">{status}</p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 48px)', gap: 4 }}>
        {squares.map((mark, index) => (
          <button key={index} aria-label={'Square ' + (index + 1)} style={{ height: 48 }} onClick={() => play(index)}>
            {mark}
          </button>
        ))}
      </div>
      <button onClick={reset}>Reset</button>
    </div>
  );
}
`,
    checks: [
      { id: "state", requirementId: "play", label: "Keeps the board in state", kind: "static", rule: { rule: "usesHook", hook: "useState" } },
      {
        id: "board",
        requirementId: "board",
        label: "Renders nine labelled squares",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          for (let n = 1; n <= 9; n++) {
            const square = t.screen.queryByRole("button", { name: "Square " + n });
            t.assert(square, 'Expected a button labelled "Square ' + n + '".');
            t.expect((square.textContent ?? "").trim(), "Square " + n + " starts empty").toBe("");
          }
          t.expect(t.screen.getByTestId("status").textContent?.trim(), "Initial status").toBe("Next: X");
        },
      },
      {
        id: "play",
        requirementId: "play",
        label: "Clicks place marks and skip filled squares",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          await t.click(t.screen.getByRole("button", { name: "Square 1" }));
          t.expect(t.screen.getByRole("button", { name: "Square 1" }).textContent?.trim(), "First move").toBe("X");
          t.expect(t.screen.getByTestId("status").textContent?.trim(), "Status after X").toBe("Next: O");
          await t.click(t.screen.getByRole("button", { name: "Square 1" }));
          t.expect(t.screen.getByRole("button", { name: "Square 1" }).textContent?.trim(), "Filled square stays X").toBe("X");
          await t.click(t.screen.getByRole("button", { name: "Square 2" }));
          t.expect(t.screen.getByRole("button", { name: "Square 2" }).textContent?.trim(), "Second move").toBe("O");
          t.expect(t.screen.getByTestId("status").textContent?.trim(), "Status after O").toBe("Next: X");
        },
      },
      {
        id: "status",
        requirementId: "status",
        label: "Shows a winner",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          await t.click(t.screen.getByRole("button", { name: "Square 1" }));
          await t.click(t.screen.getByRole("button", { name: "Square 4" }));
          await t.click(t.screen.getByRole("button", { name: "Square 2" }));
          await t.click(t.screen.getByRole("button", { name: "Square 5" }));
          await t.click(t.screen.getByRole("button", { name: "Square 3" }));
          t.expect(t.screen.getByTestId("status").textContent?.trim(), "Status after X wins").toBe("Winner: X");
        },
      },
      {
        id: "lines",
        requirementId: "status",
        label: "Detects all eight winning lines",
        kind: "runtime",
        async run(t: TestApi) {
          const lines = [
            [1, 2, 3], [4, 5, 6], [7, 8, 9],
            [1, 4, 7], [2, 5, 8], [3, 6, 9],
            [1, 5, 9], [3, 5, 7],
          ];
          for (const [a, b, c] of lines) {
            await t.unmount();
            await t.render();
            const others = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((n) => n !== a && n !== b && n !== c);
            for (const n of [a, others[0], b, others[1], c]) {
              await t.click(t.screen.getByRole("button", { name: "Square " + n }));
            }
            const status = t.screen.getByTestId("status").textContent?.trim();
            t.expect(status, "Status after X takes squares " + [a, b, c].join(", ")).toBe("Winner: X");
          }
        },
      },
      {
        id: "draw",
        requirementId: "status",
        label: "Shows a draw",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          // X O X / X O O / O X X
          for (const n of [1, 2, 3, 5, 4, 6, 8, 7, 9]) {
            await t.click(t.screen.getByRole("button", { name: "Square " + n }));
          }
          t.expect(t.screen.getByTestId("status").textContent?.trim(), "Status after a full board").toBe("Draw");
        },
      },
      {
        id: "lock",
        requirementId: "lock",
        label: "The board locks after the game ends",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          await t.click(t.screen.getByRole("button", { name: "Square 1" }));
          await t.click(t.screen.getByRole("button", { name: "Square 4" }));
          await t.click(t.screen.getByRole("button", { name: "Square 2" }));
          await t.click(t.screen.getByRole("button", { name: "Square 5" }));
          await t.click(t.screen.getByRole("button", { name: "Square 3" }));
          await t.click(t.screen.getByRole("button", { name: "Square 6" }));
          t.expect(t.screen.getByRole("button", { name: "Square 6" }).textContent?.trim(), "Square 6 after the win").toBe("");
          t.expect(t.screen.getByTestId("status").textContent?.trim(), "Winner stays on screen").toBe("Winner: X");
        },
      },
      {
        id: "reset",
        requirementId: "reset",
        label: "Reset starts a new game",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          await t.click(t.screen.getByRole("button", { name: "Square 1" }));
          await t.click(t.screen.getByRole("button", { name: "Reset" }));
          t.expect(t.screen.getByRole("button", { name: "Square 1" }).textContent?.trim(), "Square 1 after reset").toBe("");
          t.expect(t.screen.getByTestId("status").textContent?.trim(), "Status after reset").toBe("Next: X");
          await t.click(t.screen.getByRole("button", { name: "Square 9" }));
          t.expect(t.screen.getByRole("button", { name: "Square 9" }).textContent?.trim(), "First move of the new game").toBe("X");
        },
      },
    ],
  },
];
