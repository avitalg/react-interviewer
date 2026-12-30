import type { Exercise } from "../types";
import type { TestApi } from "@/sandbox/types";

export const jsxExercises: Exercise[] = [
  {
    id: "jsx-profile-card",
    topic: "jsx",
    title: "Profile card",
    difficulty: "Easy",
    solutionExplanation: `Extract a \`ProfileCard\` that takes the \`user\` as a prop, then render it from \`App\`. JSX uses \`className\` instead of \`class\`, and the image's \`alt\` should be the person's name so the card is accessible.`,
    description: `Build a small **ProfileCard** component that renders a user's details, and use it from \`App\`.

The \`user\` object is already defined at the top of the file.`,
    requirements: [
      { id: "component", text: "Create a `ProfileCard` component that receives the user as a `user` prop, and render `<ProfileCard user={user} />` from `App`." },
      { id: "name-role", text: "Show the name in an `<h2>` and the role in a `<p>`." },
      { id: "avatar", text: "Show the avatar in an `<img>` whose `src` is `user.avatar` and whose `alt` is the user's name." },
      { id: "class", text: "Give the card's root element `className=\"card\"` (JSX uses `className`, not `class`)." },
    ],
    starterCode: `const user = {
  name: 'Ada Lovelace',
  role: 'Mathematician',
  avatar: 'https://i.pravatar.cc/120?img=47',
};

// TODO: create a ProfileCard component that receives \`user\` as a prop

export default function App() {
  return (
    <div>
      {/* Render <ProfileCard user={user} /> here */}
    </div>
  );
}
`,
    referenceSolution: `const user = {
  name: 'Ada Lovelace',
  role: 'Mathematician',
  avatar: 'https://i.pravatar.cc/120?img=47',
};

function ProfileCard({ user }) {
  return (
    <article className="card">
      <img src={user.avatar} alt={user.name} width={64} height={64} />
      <h2>{user.name}</h2>
      <p>{user.role}</p>
    </article>
  );
}

export default function App() {
  return (
    <div>
      <ProfileCard user={user} />
    </div>
  );
}
`,
    checks: [
      { id: "defines-card", requirementId: "component", label: "Defines a ProfileCard component", kind: "static", rule: { rule: "definesComponent", name: "ProfileCard" } },
      { id: "renders-card", requirementId: "component", label: "App renders <ProfileCard>", kind: "static", rule: { rule: "usesComponent", name: "ProfileCard" } },
      {
        id: "name-heading",
        requirementId: "name-role",
        label: "The name is shown in an <h2>",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          const heading = t.screen.getByText("Ada Lovelace");
          t.assert(heading.tagName === "H2", `Expected the name to be in an <h2>, found <${heading.tagName.toLowerCase()}>.`);
        },
      },
      {
        id: "role-paragraph",
        requirementId: "name-role",
        label: "The role is shown in a <p>",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          const role = t.screen.getByText("Mathematician");
          t.assert(role.tagName === "P", `Expected the role to be in a <p>, found <${role.tagName.toLowerCase()}>.`);
        },
      },
      {
        id: "avatar",
        requirementId: "avatar",
        label: "The avatar image has the right src and alt",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          const img = t.screen.$("img");
          t.assert(img, "No <img> was rendered.");
          t.expect(img.getAttribute("src"), "The image src should be user.avatar").toBe("https://i.pravatar.cc/120?img=47");
          t.expect(img.getAttribute("alt"), "The image alt should be the user's name").toBe("Ada Lovelace");
        },
      },
      {
        id: "card-class",
        requirementId: "class",
        label: "The card has class \"card\"",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          const card = t.screen.$(".card");
          t.assert(card, 'No element with className="card" was found.');
          t.assert(card.textContent?.includes("Ada Lovelace"), "The .card element should contain the user's details.");
        },
      },
    ],
  },
  {
    id: "jsx-split-components",
    topic: "jsx",
    title: "Split a page into components",
    difficulty: "Easy",
    solutionExplanation: `Move each region into its own component — \`Header\`, \`Article\`, and \`Footer\` — and let \`App\` only compose them. The markup on screen stays the same; the pieces just get smaller and reusable.`,
    description: `\`App\` renders a whole blog page in one big block of JSX. Refactor it into three small components without changing what's on the screen.`,
    requirements: [
      { id: "define", text: "Create `Header`, `Article` and `Footer` components." },
      { id: "compose", text: "`App` renders `<Header />`, `<Article />` and `<Footer />` instead of the inline markup." },
      { id: "same-output", text: "The page still shows the site title `My Blog` in a `<header>`, the article heading `Hello, JSX` and the footer text `© 2026 My Blog`." },
    ],
    starterCode: `export default function App() {
  return (
    <div className="page">
      <header>
        <h1>My Blog</h1>
        <nav>
          <a href="#home">Home</a> · <a href="#about">About</a>
        </nav>
      </header>
      <main>
        <article>
          <h2>Hello, JSX</h2>
          <p>JSX lets you write markup inside JavaScript.</p>
        </article>
      </main>
      <footer>
        <small>© 2026 My Blog</small>
      </footer>
    </div>
  );
}
`,
    referenceSolution: `function Header() {
  return (
    <header>
      <h1>My Blog</h1>
      <nav>
        <a href="#home">Home</a> · <a href="#about">About</a>
      </nav>
    </header>
  );
}

function Article() {
  return (
    <main>
      <article>
        <h2>Hello, JSX</h2>
        <p>JSX lets you write markup inside JavaScript.</p>
      </article>
    </main>
  );
}

function Footer() {
  return (
    <footer>
      <small>© 2026 My Blog</small>
    </footer>
  );
}

export default function App() {
  return (
    <div className="page">
      <Header />
      <Article />
      <Footer />
    </div>
  );
}
`,
    checks: [
      { id: "header", requirementId: "define", label: "Defines a Header component", kind: "static", rule: { rule: "definesComponent", name: "Header" } },
      { id: "article", requirementId: "define", label: "Defines an Article component", kind: "static", rule: { rule: "definesComponent", name: "Article" } },
      { id: "footer", requirementId: "define", label: "Defines a Footer component", kind: "static", rule: { rule: "definesComponent", name: "Footer" } },
      { id: "uses-header", requirementId: "compose", label: "App renders <Header />", kind: "static", rule: { rule: "usesComponent", name: "Header" } },
      { id: "uses-article", requirementId: "compose", label: "App renders <Article />", kind: "static", rule: { rule: "usesComponent", name: "Article" } },
      { id: "uses-footer", requirementId: "compose", label: "App renders <Footer />", kind: "static", rule: { rule: "usesComponent", name: "Footer" } },
      {
        id: "output",
        requirementId: "same-output",
        label: "The page content is unchanged",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          const banner = t.screen.$("header");
          t.assert(banner && /My Blog/.test(banner.textContent ?? ""), "The <header> should contain the site title \"My Blog\".");
          t.screen.getByRole("heading", { name: "Hello, JSX" });
          t.screen.getByText("© 2026 My Blog");
        },
      },
    ],
  },
  {
    id: "jsx-star-rating",
    topic: "jsx",
    title: "Star rating display",
    difficulty: "Medium",
    solutionExplanation: `Map over \`max\` (defaulting to 5 with a default parameter) and pick \`★\` or \`☆\` from the index. An \`aria-label\` like \`Rating: 3 out of 5\` describes the row for screen readers, and \`App\` renders two ratings with different props.`,
    description: `Create a read-only **StarRating** component. It renders a row of stars: filled stars (\`★\`) for the rating and empty stars (\`☆\`) for the rest.

Think about how to render a list of N elements from a number.`,
    requirements: [
      { id: "stars", text: "`StarRating` takes `rating` and `max` props and renders `max` stars: `★` for the first `rating` stars and `☆` for the rest." },
      { id: "default-max", text: "`max` defaults to `5` when it isn't passed." },
      { id: "label", text: "The wrapper element has an `aria-label` like `Rating: 3 out of 5`." },
      { id: "usage", text: "`App` renders `<StarRating rating={3} />` and `<StarRating rating={4} max={10} />`." },
    ],
    starterCode: `function StarRating({ rating, max }) {
  // TODO: render \`max\` stars: ★ for filled, ☆ for empty
  return <span>{rating} stars</span>;
}

export default function App() {
  return (
    <div>
      <StarRating rating={3} />
    </div>
  );
}
`,
    referenceSolution: `function StarRating({ rating, max = 5 }) {
  const stars = Array.from({ length: max }, (_, i) => (i < rating ? '★' : '☆'));
  return (
    <span aria-label={'Rating: ' + rating + ' out of ' + max} style={{ color: '#f59e0b', fontSize: 24 }}>
      {stars.join('')}
    </span>
  );
}

export default function App() {
  return (
    <div>
      <StarRating rating={3} />
      <br />
      <StarRating rating={4} max={10} />
    </div>
  );
}
`,
    checks: [
      { id: "defines", requirementId: "stars", label: "Defines a StarRating component", kind: "static", rule: { rule: "definesComponent", name: "StarRating" } },
      {
        id: "five-stars",
        requirementId: "stars",
        label: "rating={3} renders ★★★☆☆",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          const stars = t.screen.$$("[aria-label]").map((el) => (el.textContent ?? "").replace(/\s/g, ""));
          t.assert(stars.includes("★★★☆☆"), `Expected a rating that shows ★★★☆☆, found: ${JSON.stringify(stars)}`);
        },
      },
      {
        id: "default-max",
        requirementId: "default-max",
        label: "max defaults to 5",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          const el = t.screen.queryByLabelText(/^Rating: 3 out of 5$/i);
          t.assert(el, 'Expected <StarRating rating={3} /> to be labelled "Rating: 3 out of 5".');
          const text = (el.textContent ?? "").replace(/\s/g, "");
          t.expect(text.length, "It should render 5 stars by default").toBe(5);
        },
      },
      {
        id: "label",
        requirementId: "label",
        label: "Each rating has an aria-label",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          t.assert(t.screen.queryByLabelText(/Rating: 3 out of 5/i), 'Missing aria-label "Rating: 3 out of 5".');
          t.assert(t.screen.queryByLabelText(/Rating: 4 out of 10/i), 'Missing aria-label "Rating: 4 out of 10".');
        },
      },
      {
        id: "ten-stars",
        requirementId: "usage",
        label: "rating={4} max={10} renders 4 filled and 6 empty stars",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          const el = t.screen.queryByLabelText(/Rating: 4 out of 10/i);
          t.assert(el, "App should render <StarRating rating={4} max={10} />.");
          const text = el.textContent ?? "";
          t.expect((text.match(/★/g) ?? []).length, "Filled stars").toBe(4);
          t.expect((text.match(/☆/g) ?? []).length, "Empty stars").toBe(6);
        },
      },
      { id: "two-ratings", requirementId: "usage", label: "App renders two ratings", kind: "static", rule: { rule: "usesComponent", name: "StarRating", min: 2 } },
    ],
  },
  {
    id: "jsx-error-boundary",
    topic: "jsx",
    title: "Error boundary",
    difficulty: "Medium",
    solutionExplanation: `Error boundaries are class components: \`getDerivedStateFromError\` flips a flag, then \`render\` shows a fallback instead of the child that threw. They only catch errors during render (and lifecycle methods) — not in event handlers or async callbacks.`,
    description: `When a child throws while rendering, React unmounts the whole tree unless an **error boundary** catches it.

Wrap only the exploding child so a sibling can keep showing.`,
    requirements: [
      { id: "boundary", text: "Export a class `ErrorBoundary` with `static getDerivedStateFromError` that renders `Something went wrong` after a child throws." },
      { id: "wrap", text: "`App` wraps `<Bomb />` in `<ErrorBoundary>`. **Boom** sets state that makes `Bomb` throw while rendering." },
      { id: "sibling", text: "A sibling `Still here` stays visible — the boundary is around `Bomb` only." },
    ],
    starterCode: `import { useState } from 'react';

function Bomb() {
  const [explode, setExplode] = useState(false);
  if (explode) throw new Error('Boom');
  return <button onClick={() => setExplode(true)}>Boom</button>;
}

export default function App() {
  return (
    <div>
      <p>Still here</p>
      <Bomb />
    </div>
  );
}
`,
    referenceSolution: `import { Component, useState } from 'react';

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) return <p>Something went wrong</p>;
    return this.props.children;
  }
}

function Bomb() {
  const [explode, setExplode] = useState(false);
  if (explode) throw new Error('Boom');
  return <button onClick={() => setExplode(true)}>Boom</button>;
}

export default function App() {
  return (
    <div>
      <p>Still here</p>
      <ErrorBoundary>
        <Bomb />
      </ErrorBoundary>
    </div>
  );
}
`,
    checks: [
      { id: "defines", requirementId: "boundary", label: "Defines an ErrorBoundary class", kind: "static", rule: { rule: "definesComponent", name: "ErrorBoundary" } },
      { id: "wraps", requirementId: "wrap", label: "Renders <ErrorBoundary>", kind: "static", rule: { rule: "usesComponent", name: "ErrorBoundary" } },
      {
        id: "fallback",
        requirementId: "boundary",
        label: "Shows a fallback after Boom",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          t.assert(t.screen.queryByRole("button", { name: "Boom" }), "Render a Boom button.");
          await t.click(t.screen.getByRole("button", { name: "Boom" }));
          t.assert(t.screen.queryByText("Something went wrong"), 'Show "Something went wrong" after the child throws.');
        },
      },
      {
        id: "sibling",
        requirementId: "sibling",
        label: "Still here survives the throw",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          await t.click(t.screen.getByRole("button", { name: "Boom" }));
          t.assert(t.screen.queryByText("Still here"), '"Still here" should stay visible because the boundary only wraps Bomb.');
          t.assert(t.screen.queryByText("Something went wrong"), 'Show "Something went wrong" in the boundary fallback.');
        },
      },
    ],
  },
  {
    id: "jsx-file-tree",
    topic: "jsx",
    title: "Nested file tree",
    difficulty: "Hard",
    solutionExplanation: `\`FileTree\` renders one node and calls itself for each child, so the same JSX works at every depth. A node with a \`children\` array is a folder: its name sits in an \`<li>\` and the children go in a nested \`<ul>\`. A node without \`children\` is a file and renders only the \`<li>\`. \`App\` wraps the root in a \`<ul>\`.`,
    description: `Render a nested file tree with a recursive **FileTree** component. Folders contain more nodes; files do not.

The \`tree\` object is already defined at the top of the file. A node with a \`children\` array is a folder.`,
    requirements: [
      { id: "component", text: "Create a `FileTree` component that receives a `node` prop, and render `<FileTree node={tree} />` from `App` inside a `<ul>`." },
      { id: "folder", text: "A folder renders its `name` in an `<li>` and its children in a nested `<ul>`." },
      { id: "file", text: "A file renders its `name` in an `<li>` and does not render a nested list." },
      { id: "nested", text: "The tree stays nested: `src` contains `index.js`, `components`, and `utils.js`, and `components` contains `Button.jsx` and `Card.jsx`." },
    ],
    starterCode: `const tree = {
  name: 'src',
  children: [
    { name: 'index.js' },
    {
      name: 'components',
      children: [{ name: 'Button.jsx' }, { name: 'Card.jsx' }],
    },
    { name: 'utils.js' },
  ],
};

// TODO: create a FileTree component that renders one node and its children

export default function App() {
  return (
    <div>
      {/* Render the tree here */}
      <p>{tree.name}</p>
    </div>
  );
}
`,
    referenceSolution: `const tree = {
  name: 'src',
  children: [
    { name: 'index.js' },
    {
      name: 'components',
      children: [{ name: 'Button.jsx' }, { name: 'Card.jsx' }],
    },
    { name: 'utils.js' },
  ],
};

function FileTree({ node }) {
  const isFolder = Array.isArray(node.children);
  return (
    <li>
      {node.name}
      {isFolder ? (
        <ul>
          {node.children.map((child) => (
            <FileTree key={child.name} node={child} />
          ))}
        </ul>
      ) : null}
    </li>
  );
}

export default function App() {
  return (
    <ul>
      <FileTree node={tree} />
    </ul>
  );
}
`,
    checks: [
      { id: "defines-tree", requirementId: "component", label: "Defines a FileTree component", kind: "static", rule: { rule: "definesComponent", name: "FileTree" } },
      { id: "renders-tree", requirementId: "component", label: "Renders <FileTree>", kind: "static", rule: { rule: "usesComponent", name: "FileTree" } },
      {
        id: "root-list",
        requirementId: "component",
        label: "App renders the tree in a list",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          const root = t.screen.$("ul");
          t.assert(root, "Wrap the tree in a <ul>.");
          t.assert(root.textContent?.includes("src"), "The root list should contain the src folder.");
        },
      },
      {
        id: "folder-list",
        requirementId: "folder",
        label: "Folders render a nested list",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          // The item's own text, however it is wrapped, without its nested list.
          const label = (item: Element) => {
            const own = item.cloneNode(true) as Element;
            own.querySelectorAll("ul").forEach((list) => list.remove());
            return (own.textContent ?? "").replace(/\s+/g, " ").trim();
          };
          const folders = t.screen.$$("li").filter((item) => label(item) === "src" || label(item) === "components");
          t.expect(folders.length, "Expected folder items for src and components").toBe(2);
          for (const folder of folders) {
            const nested = [...folder.children].find((child) => child.tagName === "UL");
            t.assert(nested, `The "${label(folder)}" folder should contain a nested <ul>.`);
          }
        },
      },
      {
        id: "file-leaf",
        requirementId: "file",
        label: "Files render as leaves",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          // The item's own text, however it is wrapped, without its nested list.
          const label = (item: Element) => {
            const own = item.cloneNode(true) as Element;
            own.querySelectorAll("ul").forEach((list) => list.remove());
            return (own.textContent ?? "").replace(/\s+/g, " ").trim();
          };
          for (const name of ["index.js", "Button.jsx", "Card.jsx", "utils.js"]) {
            const file = t.screen.$$("li").find((item) => label(item) === name);
            t.assert(file, `Expected a file item for ${name}.`);
            t.assert(![...file.children].some((child) => child.tagName === "UL"), `${name} is a file, so it should not contain a nested <ul>.`);
          }
        },
      },
      {
        id: "nesting",
        requirementId: "nested",
        label: "Files stay inside the right folder",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          // The item's own text, however it is wrapped, without its nested list.
          const label = (item: Element) => {
            const own = item.cloneNode(true) as Element;
            own.querySelectorAll("ul").forEach((list) => list.remove());
            return (own.textContent ?? "").replace(/\s+/g, " ").trim();
          };
          const childNames = (folderName: string) => {
            const folder = t.screen.$$("li").find((item) => label(item) === folderName);
            t.assert(folder, `Expected a folder item for ${folderName}.`);
            const nested = [...folder.children].find((child) => child.tagName === "UL");
            t.assert(nested, `The "${folderName}" folder should contain a nested <ul>.`);
            return [...nested.children].filter((child) => child.tagName === "LI").map((child) => label(child));
          };
          t.expect(childNames("src"), "Children of src").toEqual(["index.js", "components", "utils.js"]);
          t.expect(childNames("components"), "Children of components").toEqual(["Button.jsx", "Card.jsx"]);
        },
      },
    ],
  },
  {
    id: "jsx-comment-thread",
    topic: "jsx",
    title: "Nested comment thread",
    difficulty: "Hard",
    solutionExplanation: `\`Comment\` renders one comment and maps \`replies\` back into \`Comment\`, so the same JSX works at every depth. Keep the author and body in the \`<li>\`, and put replies in a nested \`<ul>\` only when there is at least one reply.`,
    description: `Render a nested comment thread with a recursive **Comment** component. Each comment can have \`replies\`, which are comments too.

The \`thread\` array is already defined at the top of the file.`,
    requirements: [
      { id: "component", text: "Create a `Comment` component that receives a `comment` prop, and render the thread from `App` inside a `<ul>`." },
      { id: "body", text: "Each comment is an `<li>` that shows `author: text` (for example `Ada: Hello`)." },
      { id: "replies", text: "When a comment has replies, render them in a nested `<ul>` of `Comment` items. A comment with no replies does not render a nested list." },
      { id: "nested", text: "The thread stays nested: `Ada: Hello` contains `Grace: Hi`, and `Grace: Hi` contains `Linus: Welcome`." },
    ],
    starterCode: `const thread = [
  {
    id: 1,
    author: 'Ada',
    text: 'Hello',
    replies: [
      {
        id: 2,
        author: 'Grace',
        text: 'Hi',
        replies: [{ id: 3, author: 'Linus', text: 'Welcome', replies: [] }],
      },
    ],
  },
  { id: 4, author: 'Alan', text: 'Ship it', replies: [] },
];

// TODO: create a Comment component that renders one comment and its replies

export default function App() {
  return (
    <div>
      {/* Render the thread here */}
      <p>{thread[0].text}</p>
    </div>
  );
}
`,
    referenceSolution: `const thread = [
  {
    id: 1,
    author: 'Ada',
    text: 'Hello',
    replies: [
      {
        id: 2,
        author: 'Grace',
        text: 'Hi',
        replies: [{ id: 3, author: 'Linus', text: 'Welcome', replies: [] }],
      },
    ],
  },
  { id: 4, author: 'Alan', text: 'Ship it', replies: [] },
];

function Comment({ comment }) {
  const replies = comment.replies ?? [];
  return (
    <li>
      {comment.author}: {comment.text}
      {replies.length > 0 ? (
        <ul>
          {replies.map((reply) => (
            <Comment key={reply.id} comment={reply} />
          ))}
        </ul>
      ) : null}
    </li>
  );
}

export default function App() {
  return (
    <ul>
      {thread.map((comment) => (
        <Comment key={comment.id} comment={comment} />
      ))}
    </ul>
  );
}
`,
    checks: [
      { id: "defines-comment", requirementId: "component", label: "Defines a Comment component", kind: "static", rule: { rule: "definesComponent", name: "Comment" } },
      { id: "renders-comment", requirementId: "component", label: "Renders <Comment>", kind: "static", rule: { rule: "usesComponent", name: "Comment" } },
      {
        id: "root-list",
        requirementId: "component",
        label: "App renders the thread in a list",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          const root = t.screen.$("ul");
          t.assert(root, "Wrap the thread in a <ul>.");
          t.assert(root.textContent?.includes("Ada: Hello"), 'The root list should contain "Ada: Hello".');
        },
      },
      {
        id: "body",
        requirementId: "body",
        label: "Each comment shows author and text",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          // The item's own text, however it is wrapped, without its nested list.
          const label = (item: Element) => {
            const own = item.cloneNode(true) as Element;
            own.querySelectorAll("ul").forEach((list) => list.remove());
            return (own.textContent ?? "").replace(/\s+/g, " ").trim();
          };
          const labels = t.screen.$$("li").map(label);
          t.expect(labels, "Comment labels").toEqual(["Ada: Hello", "Grace: Hi", "Linus: Welcome", "Alan: Ship it"]);
        },
      },
      {
        id: "replies",
        requirementId: "replies",
        label: "Replies nest, leaves do not",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          // The item's own text, however it is wrapped, without its nested list.
          const label = (item: Element) => {
            const own = item.cloneNode(true) as Element;
            own.querySelectorAll("ul").forEach((list) => list.remove());
            return (own.textContent ?? "").replace(/\s+/g, " ").trim();
          };
          const ada = t.screen.$$("li").find((item) => label(item) === "Ada: Hello");
          const alan = t.screen.$$("li").find((item) => label(item) === "Alan: Ship it");
          const linus = t.screen.$$("li").find((item) => label(item) === "Linus: Welcome");
          t.assert(ada && [...ada.children].some((child) => child.tagName === "UL"), "Ada's comment should contain a nested <ul> of replies.");
          t.assert(alan && ![...alan.children].some((child) => child.tagName === "UL"), "Alan has no replies, so his item should not contain a nested <ul>.");
          t.assert(linus && ![...linus.children].some((child) => child.tagName === "UL"), "Linus has no replies, so his item should not contain a nested <ul>.");
        },
      },
      {
        id: "nested",
        requirementId: "nested",
        label: "Replies stay inside the right comment",
        kind: "runtime",
        async run(t: TestApi) {
          await t.render();
          // The item's own text, however it is wrapped, without its nested list.
          const label = (item: Element) => {
            const own = item.cloneNode(true) as Element;
            own.querySelectorAll("ul").forEach((list) => list.remove());
            return (own.textContent ?? "").replace(/\s+/g, " ").trim();
          };
          const childLabels = (parentLabel: string) => {
            const parent = t.screen.$$("li").find((item) => label(item) === parentLabel);
            t.assert(parent, `Expected a comment for ${parentLabel}.`);
            const nested = [...parent.children].find((child) => child.tagName === "UL");
            t.assert(nested, `"${parentLabel}" should contain a nested <ul>.`);
            return [...nested.children].filter((child) => child.tagName === "LI").map((child) => label(child));
          };
          t.expect(childLabels("Ada: Hello"), "Replies to Ada").toEqual(["Grace: Hi"]);
          t.expect(childLabels("Grace: Hi"), "Replies to Grace").toEqual(["Linus: Welcome"]);
        },
      },
    ],
  },
];
