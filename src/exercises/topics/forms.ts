import type { Exercise } from "../types";
import type { TestApi } from "@/sandbox/types";

export const formsExercises: Exercise[] = [
  {
    id: "forms-live-greeting",
    topic: "forms",
    title: "Live greeting input",
    difficulty: "Easy",
    solutionExplanation: `Make the input controlled: \`value\` and \`onChange\` both come from one piece of state. The greeting, character count, and Clear button all derive from that string — no extra state needed.`,
    description: `Turn the input into a **controlled input**: React state is the single source of truth for its value, and the UI derives everything else from that state.`,
    requirements: [
      { id: "label", text: "The input is labelled `Name` (with a `<label>`)." },
      { id: "greeting", text: "Below it, show `Hello, <name>!` as you type, or `Hello, stranger!` when the input is empty." },
      { id: "counter", text: "Show a character counter like `3/20`, and limit the name to 20 characters (`maxLength`)." },
      { id: "clear", text: "A **Clear** button empties the input." },
      { id: "controlled", text: "The input is controlled: it has both `value` and `onChange`." },
    ],
    starterCode: `export default function App() {
  let name = '';

  return (
    <div>
      <label>
        Name <input onChange={(e) => { name = e.target.value; }} />
      </label>
      <p>Hello, {name}!</p>
    </div>
  );
}
`,
    referenceSolution: `import { useState } from 'react';

const MAX_LENGTH = 20;

export default function App() {
  const [name, setName] = useState('');

  return (
    <div>
      <label>
        Name{' '}
        <input value={name} maxLength={MAX_LENGTH} onChange={(e) => setName(e.target.value)} />
      </label>
      <button onClick={() => setName('')}>Clear</button>
      <p>Hello, {name.trim() || 'stranger'}!</p>
      <p>{name.length}/{MAX_LENGTH}</p>
    </div>
  );
}
`,
    checks: [
      {
        id: "label",
        requirementId: "label",
        label: "The input is labelled Name",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          const input = t.screen.queryByLabelText("Name");
          t.assert(input && input.tagName === "INPUT", 'Expected an <input> labelled "Name".');
        },
      },
      {
        id: "greeting",
        requirementId: "greeting",
        label: "The greeting follows the input",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          t.assert(t.screen.queryByText("Hello, stranger!"), 'With an empty input, show "Hello, stranger!".');
          await t.type(t.screen.getByLabelText("Name"), "Ada");
          t.assert(t.screen.queryByText("Hello, Ada!"), 'After typing "Ada", show "Hello, Ada!".');
        },
      },
      {
        id: "counter",
        requirementId: "counter",
        label: "Shows N/20 and limits to 20 characters",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          const input = t.screen.getByLabelText("Name") as HTMLInputElement;
          t.assert(t.screen.queryByText("0/20"), 'Show a "0/20" counter for an empty input.');
          await t.type(input, "Ada");
          t.assert(t.screen.queryByText("3/20"), 'After typing "Ada", the counter should read "3/20".');
          t.expect(input.maxLength, "The input's maxLength").toBe(20);
        },
      },
      {
        id: "clear",
        requirementId: "clear",
        label: "Clear empties the input",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          const input = t.screen.getByLabelText("Name") as HTMLInputElement;
          await t.type(input, "Grace");
          await t.click(t.screen.getByRole("button", { name: "Clear" }));
          t.expect(input.value, "Input value after Clear").toBe("");
          t.assert(t.screen.queryByText("Hello, stranger!"), 'After Clear, the greeting should go back to "Hello, stranger!".');
        },
      },
      { id: "controlled", requirementId: "controlled", label: "Inputs are controlled", kind: "static", rule: { rule: "controlledInputs" } },
    ],
  },
  {
    id: "forms-tip-calculator",
    topic: "forms",
    title: "Live tip calculator",
    difficulty: "Easy",
    solutionExplanation: `Keep bill and tip percent in state and compute tip and total during render. There is no Calculate button — \`onChange\` is enough because a re-render already has the new values.`,
    description: `Read the inputs as the user types and show the tip and total immediately. No submit or Calculate button.`,
    requirements: [
      { id: "fields", text: "Controlled inputs labelled `Bill` and `Tip %`." },
      { id: "live", text: "As you type, show `Tip: $1.50` and `Total: $11.50` for a $10 bill and 15% tip (two decimal places). Empty or invalid numbers count as 0." },
      { id: "no-button", text: "No button — the amounts come from the inputs alone." },
    ],
    starterCode: `import { useState } from 'react';

export default function App() {
  const [bill, setBill] = useState('');
  const [tip, setTip] = useState('');
  const [total, setTotal] = useState(null);

  function calculate() {
    const amount = Number(bill);
    const percent = Number(tip);
    setTotal(amount + (amount * percent) / 100);
  }

  return (
    <div>
      <label>
        Bill <input value={bill} onChange={(e) => setBill(e.target.value)} />
      </label>
      <label>
        Tip % <input value={tip} onChange={(e) => setTip(e.target.value)} />
      </label>
      <button onClick={calculate}>Calculate</button>
      {total != null && <p>Total: \${total.toFixed(2)}</p>}
    </div>
  );
}
`,
    referenceSolution: `import { useState } from 'react';

function money(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

export default function App() {
  const [bill, setBill] = useState('');
  const [tip, setTip] = useState('');

  const amount = money(bill);
  const percent = money(tip);
  const tipAmount = (amount * percent) / 100;
  const total = amount + tipAmount;

  return (
    <div>
      <label>
        Bill <input value={bill} onChange={(e) => setBill(e.target.value)} />
      </label>
      <label>
        Tip % <input value={tip} onChange={(e) => setTip(e.target.value)} />
      </label>
      <p>Tip: \${tipAmount.toFixed(2)}</p>
      <p>Total: \${total.toFixed(2)}</p>
    </div>
  );
}
`,
    checks: [
      {
        id: "fields",
        requirementId: "fields",
        label: "Has labelled Bill and Tip % inputs",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          t.assert(t.screen.queryByLabelText("Bill"), 'Expected an input labelled "Bill".');
          t.assert(t.screen.queryByLabelText("Tip %"), 'Expected an input labelled "Tip %".');
        },
      },
      {
        id: "live",
        requirementId: "live",
        label: "Tip and total update as you type",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          const bill = t.screen.getByLabelText("Bill");
          const tip = t.screen.getByLabelText("Tip %");
          await t.type(bill, "10");
          await t.type(tip, "15");
          t.assert(t.screen.queryByText("Tip: $1.50"), 'A $10 bill at 15% should show "Tip: $1.50".');
          t.assert(t.screen.queryByText("Total: $11.50"), 'A $10 bill at 15% should show "Total: $11.50".');
        },
      },
      {
        id: "no-button",
        requirementId: "no-button",
        label: "There is no Calculate or submit button",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          t.assert(!t.screen.queryByRole("button"), "Don't use a button — derive tip and total from the inputs.");
        },
      },
      { id: "controlled", requirementId: "fields", label: "Inputs are controlled", kind: "static", rule: { rule: "controlledInputs" } },
    ],
  },
  {
    id: "forms-temperature",
    topic: "forms",
    title: "Celsius / Fahrenheit converter",
    difficulty: "Medium",
    solutionExplanation: `Keep both fields in state. On each \`onChange\`, write the field the user typed and convert the other (\`C × 9/5 + 32\` and \`(F − 32) × 5/9\`). An empty string clears both so you are not converting \`NaN\`.`,
    description: `Convert between Celsius and Fahrenheit as the user types. No Convert button — each input is the source of the other value.`,
    requirements: [
      { id: "fields", text: "Controlled inputs labelled `Celsius` and `Fahrenheit`." },
      { id: "convert", text: "Typing a number in one field updates the other immediately (`C × 9/5 + 32`, `(F − 32) × 5/9`). Clearing one field clears the other." },
      { id: "no-button", text: "No Convert or submit button." },
    ],
    starterCode: `import { useState } from 'react';

export default function App() {
  const [celsius, setCelsius] = useState('');
  const [fahrenheit, setFahrenheit] = useState('');

  function convert() {
    setFahrenheit(String(Number(celsius) * (9 / 5) + 32));
  }

  return (
    <div>
      <label>
        Celsius <input value={celsius} onChange={(e) => setCelsius(e.target.value)} />
      </label>
      <button onClick={convert}>Convert</button>
      <label>
        Fahrenheit <input value={fahrenheit} readOnly />
      </label>
    </div>
  );
}
`,
    referenceSolution: `import { useState } from 'react';

function toFahrenheit(celsius) {
  return Number(celsius) * (9 / 5) + 32;
}

function toCelsius(fahrenheit) {
  return ((Number(fahrenheit) - 32) * 5) / 9;
}

export default function App() {
  const [celsius, setCelsius] = useState('');
  const [fahrenheit, setFahrenheit] = useState('');

  function onCelsius(event) {
    const next = event.target.value;
    setCelsius(next);
    setFahrenheit(next === '' ? '' : String(toFahrenheit(next)));
  }

  function onFahrenheit(event) {
    const next = event.target.value;
    setFahrenheit(next);
    setCelsius(next === '' ? '' : String(toCelsius(next)));
  }

  return (
    <div>
      <label>
        Celsius <input value={celsius} onChange={onCelsius} />
      </label>
      <label>
        Fahrenheit <input value={fahrenheit} onChange={onFahrenheit} />
      </label>
    </div>
  );
}
`,
    checks: [
      {
        id: "fields",
        requirementId: "fields",
        label: "Has labelled Celsius and Fahrenheit inputs",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          t.assert(t.screen.queryByLabelText("Celsius"), 'Expected an input labelled "Celsius".');
          t.assert(t.screen.queryByLabelText("Fahrenheit"), 'Expected an input labelled "Fahrenheit".');
        },
      },
      {
        id: "convert",
        requirementId: "convert",
        label: "Each input updates the other as you type",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          const celsius = t.screen.getByLabelText("Celsius") as HTMLInputElement;
          const fahrenheit = t.screen.getByLabelText("Fahrenheit") as HTMLInputElement;
          await t.type(celsius, "100");
          t.expect(fahrenheit.value, "Fahrenheit after typing 100°C").toBe("212");
          await t.clear(celsius);
          t.expect(celsius.value, "Celsius after clear").toBe("");
          t.expect(fahrenheit.value, "Fahrenheit after clearing Celsius").toBe("");
          await t.type(fahrenheit, "32");
          t.expect(celsius.value, "Celsius after typing 32°F").toBe("0");
        },
      },
      {
        id: "no-button",
        requirementId: "no-button",
        label: "There is no Convert or submit button",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          t.assert(!t.screen.queryByRole("button"), "Don't use a button — convert in onChange.");
        },
      },
      { id: "controlled", requirementId: "fields", label: "Inputs are controlled", kind: "static", rule: { rule: "controlledInputs" } },
    ],
  },
  {
    id: "forms-autosave",
    topic: "forms",
    title: "Autosave as you type",
    difficulty: "Easy",
    solutionExplanation: `Keep Name and Bio in state. An effect that depends on both POSTs \`{ name, bio }\` to \`/api/draft\` whenever either field has a value. There is no Save button — \`onChange\` already has the new values, and the effect sends that snapshot.`,
    description: `Send the current field values to an API as the user types. No Save or submit button — the latest state is enough.`,
    requirements: [
      { id: "fields", text: "Controlled inputs labelled `Name` and `Bio`." },
      { id: "save", text: "As you type, `POST /api/draft` with JSON `{ name, bio }`. Show `Saved` after a successful response. Don't send when both fields are empty." },
      { id: "no-button", text: "No Save or submit button — send from the input values." },
    ],
    starterCode: `import { useState } from 'react';

export default function App() {
  const [name, setName] = useState('');
  const [bio, setBio] = useState('');
  const [saved, setSaved] = useState(false);

  function save() {
    fetch('/api/draft', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, bio }),
    }).then(() => setSaved(true));
  }

  return (
    <div>
      <label>
        Name <input value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <label>
        Bio <input value={bio} onChange={(e) => setBio(e.target.value)} />
      </label>
      <button onClick={save}>Save</button>
      {saved && <p>Saved</p>}
    </div>
  );
}
`,
    referenceSolution: `import { useEffect, useState } from 'react';

export default function App() {
  const [name, setName] = useState('');
  const [bio, setBio] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!name && !bio) return;
    setSaved(false);
    fetch('/api/draft', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, bio }),
    }).then((response) => {
      if (response.ok) setSaved(true);
    });
  }, [name, bio]);

  return (
    <div>
      <label>
        Name <input value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <label>
        Bio <input value={bio} onChange={(e) => setBio(e.target.value)} />
      </label>
      {saved && <p>Saved</p>}
    </div>
  );
}
`,
    mockApi: (url) => {
      if (url.pathname !== "/api/draft") return { status: 404, body: { error: "Not found" } };
      return { delay: 40, body: { saved: true } };
    },
    checks: [
      {
        id: "fields",
        requirementId: "fields",
        label: "Has labelled Name and Bio inputs",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          t.assert(t.screen.queryByLabelText("Name"), 'Expected an input labelled "Name".');
          t.assert(t.screen.queryByLabelText("Bio"), 'Expected an input labelled "Bio".');
        },
      },
      {
        id: "save",
        requirementId: "save",
        label: "POSTs the current values as you type",
        kind: "runtime",
        async run(t: TestApi) {
          function lastDraft() {
            const calls = t.fetchCalls.filter((call) => call.url === "/api/draft");
            t.assert(calls.length > 0, "Expected a request to /api/draft as you type.");
            const last = calls[calls.length - 1];
            t.expect(String(last.init?.method ?? "GET").toUpperCase(), "Request method").toBe("POST");
            return JSON.parse(String(last.init?.body ?? "{}")) as { name?: string; bio?: string };
          }

          await t.render();
          const name = t.screen.getByLabelText("Name");
          const bio = t.screen.getByLabelText("Bio");
          await t.type(name, "Ada");
          await t.waitFor(() => {
            t.assert(t.screen.queryByText("Saved"), 'Show "Saved" after the draft is posted.');
            t.expect(lastDraft().name, "Posted name").toBe("Ada");
          });
          await t.type(bio, "Engineer");
          await t.waitFor(() => {
            const draft = lastDraft();
            t.expect(draft.name, "Posted name after editing Bio").toBe("Ada");
            t.expect(draft.bio, "Posted bio").toBe("Engineer");
            t.assert(t.screen.queryByText("Saved"), 'Show "Saved" after both fields are posted.');
          });
        },
      },
      {
        id: "empty",
        requirementId: "save",
        label: "Does not send while both fields are empty",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          await t.sleep(50);
          t.expect(t.fetchCalls.length, "Requests sent with empty fields").toBe(0);
        },
      },
      {
        id: "no-button",
        requirementId: "no-button",
        label: "There is no Save or submit button",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          t.assert(!t.screen.queryByRole("button"), "Don't use a button — send the values as the inputs change.");
        },
      },
      { id: "controlled", requirementId: "fields", label: "Inputs are controlled", kind: "static", rule: { rule: "controlledInputs" } },
    ],
  },
  {
    id: "forms-signup",
    topic: "forms",
    title: "Sign-up form with validation",
    difficulty: "Medium",
    solutionExplanation: `Keep the fields in one state object and handle \`onSubmit\` on the form (with \`preventDefault\`) so Enter works. Validate email, password length, and match on submit, and show only the errors that apply.`,

    description: `Build a sign-up form that validates on submit and shows clear error messages next to the fields.`,
    requirements: [
      { id: "fields", text: "A `<form>` with inputs labelled `Email`, `Password` and `Confirm password` (password inputs use `type=\"password\"`), and a **Sign up** submit button." },
      { id: "prevent", text: "Submitting does not reload the page (`event.preventDefault()`)." },
      { id: "errors", text: "On submit, show `Enter a valid email` for an invalid email, `Password must be at least 8 characters`, and `Passwords do not match`, as applicable. Only show errors that apply." },
      { id: "success", text: "When everything is valid, show `Welcome, <email>!` instead of any errors." },
    ],
    starterCode: `export default function App() {
  function handleSubmit(event) {
    // TODO: validate the fields
  }

  return (
    <form onSubmit={handleSubmit}>
      <label>
        Email <input type="email" />
      </label>
      <label>
        Password <input type="password" />
      </label>
      <button>Sign up</button>
    </form>
  );
}
`,
    referenceSolution: `import { useState } from 'react';

function validate({ email, password, confirm }) {
  const errors = {};
  if (!/^\\S+@\\S+\\.\\S+$/.test(email)) errors.email = 'Enter a valid email';
  if (password.length < 8) errors.password = 'Password must be at least 8 characters';
  if (confirm !== password) errors.confirm = 'Passwords do not match';
  return errors;
}

export default function App() {
  const [values, setValues] = useState({ email: '', password: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [submitted, setSubmitted] = useState(null);

  function handleChange(event) {
    setValues({ ...values, [event.target.name]: event.target.value });
  }

  function handleSubmit(event) {
    event.preventDefault();
    const nextErrors = validate(values);
    setErrors(nextErrors);
    setSubmitted(Object.keys(nextErrors).length === 0 ? values.email : null);
  }

  if (submitted) return <p>Welcome, {submitted}!</p>;

  return (
    <form onSubmit={handleSubmit} noValidate>
      <label>
        Email <input name="email" type="email" value={values.email} onChange={handleChange} />
      </label>
      {errors.email && <p role="alert">{errors.email}</p>}
      <label>
        Password <input name="password" type="password" value={values.password} onChange={handleChange} />
      </label>
      {errors.password && <p role="alert">{errors.password}</p>}
      <label>
        Confirm password <input name="confirm" type="password" value={values.confirm} onChange={handleChange} />
      </label>
      {errors.confirm && <p role="alert">{errors.confirm}</p>}
      <button type="submit">Sign up</button>
    </form>
  );
}
`,
    checks: [
      {
        id: "fields",
        requirementId: "fields",
        label: "Has labelled Email, Password and Confirm password fields",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          t.assert(t.screen.queryByLabelText("Email"), 'Expected an input labelled "Email".');
          const password = t.screen.queryByLabelText("Password") as HTMLInputElement | null;
          const confirm = t.screen.queryByLabelText("Confirm password") as HTMLInputElement | null;
          t.assert(password, 'Expected an input labelled "Password".');
          t.assert(confirm, 'Expected an input labelled "Confirm password".');
          t.assert(password.type === "password" && confirm.type === "password", 'Password fields should use type="password".');
          const button = t.screen.getByRole("button", { name: "Sign up" });
          t.assert(button.closest("form"), 'The "Sign up" button should be inside a <form>.');
        },
      },
      {
        id: "prevent",
        requirementId: "prevent",
        label: "Submitting doesn't reload the page",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          await t.click(t.screen.getByRole("button", { name: "Sign up" }));
          t.expect(t.submitsWithoutPreventDefault, "Form submissions that would reload the page").toBe(0);
        },
      },
      {
        id: "errors",
        requirementId: "errors",
        label: "Shows only the errors that apply",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          await t.click(t.screen.getByRole("button", { name: "Sign up" }));
          t.assert(t.screen.queryByText("Enter a valid email"), 'An empty email should show "Enter a valid email".');
          t.assert(t.screen.queryByText("Password must be at least 8 characters"), 'An empty password should show "Password must be at least 8 characters".');
          await t.type(t.screen.getByLabelText("Email"), "ada@example.com");
          await t.type(t.screen.getByLabelText("Password"), "analytical");
          await t.type(t.screen.getByLabelText("Confirm password"), "analytics");
          await t.click(t.screen.getByRole("button", { name: "Sign up" }));
          t.assert(t.screen.queryByText("Passwords do not match"), 'Different passwords should show "Passwords do not match".');
          t.assert(!t.screen.queryByText("Enter a valid email"), "The email error should disappear once the email is valid.");
          t.assert(!t.screen.queryByText("Password must be at least 8 characters"), "The length error should disappear once the password is long enough.");
        },
      },
      {
        id: "success",
        requirementId: "success",
        label: "A valid form shows the welcome message",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          await t.type(t.screen.getByLabelText("Email"), "ada@example.com");
          await t.type(t.screen.getByLabelText("Password"), "analytical");
          await t.type(t.screen.getByLabelText("Confirm password"), "analytical");
          await t.click(t.screen.getByRole("button", { name: "Sign up" }));
          t.assert(t.screen.queryByText("Welcome, ada@example.com!"), 'A valid submission should show "Welcome, ada@example.com!".');
          t.assert(!t.screen.queryByText("Passwords do not match"), "No errors should be shown after a valid submission.");
        },
      },
    ],
  },
  {
    id: "forms-guest-list",
    topic: "forms",
    title: "Dynamic guest list",
    difficulty: "Hard",
    solutionExplanation: `Store rows as \`{id, name}[]\` with a stable id as the \`key\` — not the array index, or values jump when you remove a row. Add and remove immutably so the other inputs keep what the user typed.`,

    description: `Build a form with a **dynamic number of fields**: one text input per guest, with buttons to add and remove rows.

The starter code uses array indexes as keys and mutates state, two bugs that show up as soon as rows can be removed.`,
    requirements: [
      { id: "rows", text: "Start with one row. Each row is an `<li>` with an input (placeholder `Guest name`) and a **Remove** button." },
      { id: "add", text: "**Add guest** adds a new empty row at the end." },
      { id: "remove", text: "**Remove** deletes that row and keeps the other rows' values intact." },
      { id: "summary", text: "Show `Guests: A, C` (non-empty names in order, comma-separated) in `data-testid=\"summary\"`, or `Guests: none`." },
      { id: "immutable", text: "Give each row a stable id for its `key` (not the index), and update the array immutably." },
    ],
    starterCode: `import { useState } from 'react';

export default function App() {
  const [guests, setGuests] = useState(['']);

  function updateGuest(index, name) {
    guests[index] = name;
    setGuests([...guests]);
  }

  return (
    <div>
      <ul>
        {guests.map((guest, index) => (
          <li key={index}>
            <input placeholder="Guest name" value={guest} onChange={(e) => updateGuest(index, e.target.value)} />
          </li>
        ))}
      </ul>
      <button onClick={() => setGuests([...guests, ''])}>Add guest</button>
    </div>
  );
}
`,
    referenceSolution: `import { useState } from 'react';

let nextId = 2;

export default function App() {
  const [guests, setGuests] = useState([{ id: 1, name: '' }]);

  function updateGuest(id, name) {
    setGuests(guests.map((guest) => (guest.id === id ? { ...guest, name } : guest)));
  }

  function addGuest() {
    setGuests([...guests, { id: nextId++, name: '' }]);
  }

  function removeGuest(id) {
    setGuests(guests.filter((guest) => guest.id !== id));
  }

  const names = guests.map((guest) => guest.name.trim()).filter(Boolean);

  return (
    <div>
      <ul>
        {guests.map((guest) => (
          <li key={guest.id}>
            <input placeholder="Guest name" value={guest.name} onChange={(e) => updateGuest(guest.id, e.target.value)} />
            <button onClick={() => removeGuest(guest.id)}>Remove</button>
          </li>
        ))}
      </ul>
      <button onClick={addGuest}>Add guest</button>
      <p data-testid="summary">Guests: {names.length > 0 ? names.join(', ') : 'none'}</p>
    </div>
  );
}
`,
    checks: [
      {
        id: "rows",
        requirementId: "rows",
        label: "Starts with one row with an input and Remove",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          const inputs = t.screen.$$('input[placeholder="Guest name"]');
          t.expect(inputs.length, "Rows on first render").toBe(1);
          const row = inputs[0].closest("li");
          t.assert(row, "Each row should be an <li>.");
          t.assert(t.within(row).queryByRole("button", { name: "Remove" }), 'Each row needs a "Remove" button.');
        },
      },
      {
        id: "add",
        requirementId: "add",
        label: "Add guest appends an empty row",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          await t.type(t.screen.$$('input[placeholder="Guest name"]')[0], "Ada");
          await t.click(t.screen.getByRole("button", { name: "Add guest" }));
          const inputs = t.screen.$$('input[placeholder="Guest name"]') as HTMLInputElement[];
          t.expect(inputs.map((input) => input.value), "Row values").toEqual(["Ada", ""]);
        },
      },
      {
        id: "remove",
        requirementId: "remove",
        label: "Remove deletes the right row",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          const add = t.screen.getByRole("button", { name: "Add guest" });
          await t.click(add);
          await t.click(add);
          const inputs = t.screen.$$('input[placeholder="Guest name"]');
          await t.type(inputs[0], "Ada");
          await t.type(inputs[1], "Brendan");
          await t.type(inputs[2], "Charles");
          const second = inputs[1].closest("li");
          t.assert(second, "Each row should be an <li>.");
          await t.click(t.within(second).getByRole("button", { name: "Remove" }));
          const remaining = t.screen.$$('input[placeholder="Guest name"]') as HTMLInputElement[];
          t.expect(remaining.map((input) => input.value), "Row values after removing the second row").toEqual(["Ada", "Charles"]);
        },
      },
      {
        id: "summary",
        requirementId: "summary",
        label: "The summary lists non-empty names",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          t.expect(t.screen.getByTestId("summary").textContent?.trim(), "Summary with no names").toBe("Guests: none");
          const add = t.screen.getByRole("button", { name: "Add guest" });
          await t.click(add);
          await t.click(add);
          const inputs = t.screen.$$('input[placeholder="Guest name"]');
          await t.type(inputs[0], "Ada");
          await t.type(inputs[2], "Charles");
          t.expect(t.screen.getByTestId("summary").textContent?.trim(), "Summary").toBe("Guests: Ada, Charles");
        },
      },
      { id: "no-mutation", requirementId: "immutable", label: "State is not mutated", kind: "static", rule: { rule: "noStateMutation" } },
      { id: "has-keys", requirementId: "immutable", label: "List items have keys", kind: "static", rule: { rule: "listItemsHaveKeys" } },
      { id: "stable-keys", requirementId: "immutable", label: "Keys are not array indexes", kind: "static", rule: { rule: "noIndexAsKey" } },
    ],
  },
  {
    id: "forms-wizard",
    topic: "forms",
    title: "Multi-step sign-up wizard",
    difficulty: "Hard",
    solutionExplanation: `Keep the step index and the field values in state. **Next** is blocked until the current step is valid, and \`onSubmit\` repeats that check because Enter submits the form too. **Back** returns to the previous step without losing what was typed. Give **Next** and **Create account** different keys, or React reuses one button for both and the click that reaches step 3 also submits.`,
    description: `Build a three-step sign-up wizard: name, email, then a review screen.

The user should be able to go back without losing what they typed, and **Next** should stay disabled until the current step is valid.`,
    requirements: [
      { id: "steps", text: "Show `Step 1 of 3`, `Step 2 of 3`, or `Step 3 of 3` in `data-testid=\"step\"`. Step 1 has a `Name` labelled input. Step 2 has an `Email` labelled input. Step 3 shows `Name: <name>` and `Email: <email>`." },
      { id: "next", text: "**Next** moves forward. It is `disabled` on step 1 when the name is empty or whitespace, and on step 2 when the email does not contain `@`. Pressing **Enter** must not get past an invalid step." },
      { id: "back", text: "**Back** returns to the previous step and keeps the values already typed. **Back** is not shown on step 1." },
      { id: "submit", text: "On step 3, **Create account** shows `Welcome, <name>` in `data-testid=\"done\"`." },
    ],
    starterCode: `import { useState } from 'react';

export default function App() {
  const [name, setName] = useState('');

  return (
    <form>
      <p data-testid="step">Step 1 of 3</p>
      <label>
        Name <input value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <button type="button">Next</button>
    </form>
  );
}
`,
    referenceSolution: `import { useState } from 'react';

export default function App() {
  const [step, setStep] = useState(1);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [done, setDone] = useState(false);

  const nameOk = name.trim().length > 0;
  const emailOk = email.includes('@');

  if (done) {
    return <p data-testid="done">Welcome, {name.trim()}</p>;
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        // Pressing Enter submits the form on any step, so each step still has to be valid.
        if (step === 1 && nameOk) setStep(2);
        else if (step === 2 && emailOk) setStep(3);
        else if (step === 3) setDone(true);
      }}
    >
      <p data-testid="step">Step {step} of 3</p>
      {step === 1 && (
        <label>
          Name <input value={name} onChange={(e) => setName(e.target.value)} />
        </label>
      )}
      {step === 2 && (
        <label>
          Email <input value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
      )}
      {step === 3 && (
        <div>
          <p>Name: {name.trim()}</p>
          <p>Email: {email}</p>
        </div>
      )}
      {step > 1 && (
        <button type="button" onClick={() => setStep(step - 1)}>
          Back
        </button>
      )}
      {step < 3 ? (
        <button key="next" type="button" disabled={step === 1 ? !nameOk : !emailOk} onClick={() => setStep(step + 1)}>
          Next
        </button>
      ) : (
        // Without keys React reuses the Next button here, and the click that reached step 3 submits the form.
        <button key="create" type="submit">
          Create account
        </button>
      )}
    </form>
  );
}
`,
    checks: [
      {
        id: "step1",
        requirementId: "steps",
        label: "Starts on the name step",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          t.expect(t.screen.getByTestId("step").textContent?.trim(), "Initial step").toBe("Step 1 of 3");
          t.assert(t.screen.queryByLabelText("Name"), 'Step 1 should show a "Name" field.');
          t.assert(!t.screen.queryByLabelText("Email"), "Email should not appear on step 1.");
          t.assert(!t.screen.queryByRole("button", { name: "Back" }), "Back should not appear on step 1.");
        },
      },
      {
        id: "next",
        requirementId: "next",
        label: "Next is gated and advances",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          const next = () => t.screen.getByRole("button", { name: "Next" }) as HTMLButtonElement;
          t.assert(next().disabled, "Next should start disabled.");
          await t.type(t.screen.getByLabelText("Name"), "   ");
          t.assert(next().disabled, "Whitespace is not a valid name.");
          await t.clear(t.screen.getByLabelText("Name"));
          await t.type(t.screen.getByLabelText("Name"), "Ada");
          t.assert(!next().disabled, "Next should enable once the name is filled.");
          await t.click(next());
          t.expect(t.screen.getByTestId("step").textContent?.trim(), "Step after Next").toBe("Step 2 of 3");
          t.assert(t.screen.queryByLabelText("Email"), 'Step 2 should show an "Email" field.');
          t.assert(next().disabled, "Next should stay disabled until the email contains @.");
          await t.type(t.screen.getByLabelText("Email"), "ada");
          t.assert(next().disabled, "An email without @ is invalid.");
          await t.type(t.screen.getByLabelText("Email"), "@mail.com");
          t.assert(!next().disabled, "Next should enable for a valid email.");
          await t.click(next());
          t.expect(t.screen.getByTestId("step").textContent?.trim(), "Step after the email").toBe("Step 3 of 3");
        },
      },
      {
        id: "enter",
        requirementId: "next",
        label: "Enter does not skip an invalid step",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          await t.keyDown(t.screen.getByLabelText("Name"), "Enter");
          t.assert(!t.screen.queryByTestId("done"), "Pressing Enter on an empty name should not finish the wizard.");
          t.expect(t.screen.getByTestId("step").textContent?.trim(), "Step after Enter on an empty name").toBe("Step 1 of 3");
          await t.type(t.screen.getByLabelText("Name"), "Ada");
          await t.click(t.screen.getByRole("button", { name: "Next" }));
          await t.keyDown(t.screen.getByLabelText("Email"), "Enter");
          t.assert(!t.screen.queryByTestId("done"), "Pressing Enter on an empty email should not finish the wizard.");
          t.expect(t.screen.getByTestId("step").textContent?.trim(), "Step after Enter on an empty email").toBe("Step 2 of 3");
        },
      },
      {
        id: "back",
        requirementId: "back",
        label: "Back keeps typed values",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          await t.type(t.screen.getByLabelText("Name"), "Ada");
          await t.click(t.screen.getByRole("button", { name: "Next" }));
          await t.type(t.screen.getByLabelText("Email"), "ada@mail.com");
          await t.click(t.screen.getByRole("button", { name: "Back" }));
          t.expect((t.screen.getByLabelText("Name") as HTMLInputElement).value, "Name after Back").toBe("Ada");
          await t.click(t.screen.getByRole("button", { name: "Next" }));
          t.expect((t.screen.getByLabelText("Email") as HTMLInputElement).value, "Email after returning").toBe("ada@mail.com");
        },
      },
      {
        id: "review",
        requirementId: "steps",
        label: "Review step shows the entered values",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          await t.type(t.screen.getByLabelText("Name"), "Ada");
          await t.click(t.screen.getByRole("button", { name: "Next" }));
          await t.type(t.screen.getByLabelText("Email"), "ada@mail.com");
          await t.click(t.screen.getByRole("button", { name: "Next" }));
          t.assert(t.screen.queryByText("Name: Ada"), 'Show "Name: Ada" on the review step.');
          t.assert(t.screen.queryByText("Email: ada@mail.com"), 'Show "Email: ada@mail.com" on the review step.');
        },
      },
      {
        id: "submit",
        requirementId: "submit",
        label: "Create account finishes the wizard",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          await t.type(t.screen.getByLabelText("Name"), "Ada");
          await t.click(t.screen.getByRole("button", { name: "Next" }));
          await t.type(t.screen.getByLabelText("Email"), "ada@mail.com");
          await t.click(t.screen.getByRole("button", { name: "Next" }));
          await t.click(t.screen.getByRole("button", { name: "Create account" }));
          t.expect(t.screen.getByTestId("done").textContent?.trim(), "Welcome message").toBe("Welcome, Ada");
        },
      },
      { id: "controlled", requirementId: "steps", label: "Inputs are controlled", kind: "static", rule: { rule: "controlledInputs" } },
    ],
  },
];
