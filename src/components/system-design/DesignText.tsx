import { Inline } from "@/components/ui";

/** Prose, bullet lists, and fenced code. The shared RichText helper does not render fences. */
export function DesignText({ text }: { text: string }) {
  const blocks = splitFences(text);
  return (
    <div className="space-y-2 text-sm leading-relaxed text-fg/90">
      {blocks.map((block, index) =>
        block.kind === "code" ? (
          <pre key={index} className="overflow-auto rounded-md border border-border bg-surface-2 p-3 font-mono text-[13px] text-fg">
            <code>{block.text}</code>
          </pre>
        ) : (
          <Prose key={index} text={block.text} />
        ),
      )}
    </div>
  );
}

function splitFences(text: string): { kind: "prose" | "code"; text: string }[] {
  const blocks: { kind: "prose" | "code"; text: string }[] = [];
  const fence = /```[a-z]*\n([\s\S]*?)```/g;
  let last = 0;
  for (const match of text.matchAll(fence)) {
    const index = match.index ?? 0;
    if (index > last) blocks.push({ kind: "prose", text: text.slice(last, index) });
    blocks.push({ kind: "code", text: match[1].replace(/\n$/, "") });
    last = index + match[0].length;
  }
  if (last < text.length) blocks.push({ kind: "prose", text: text.slice(last) });
  return blocks;
}

function Prose({ text }: { text: string }) {
  const paragraphs = text
    .trim()
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
  return (
    <>
      {paragraphs.map((paragraph, index) => {
        const lines = paragraph.split("\n");
        if (lines.every((line) => line.startsWith("- "))) {
          return (
            <ul key={index} className="list-disc space-y-1 pl-5">
              {lines.map((line, lineIndex) => (
                <li key={lineIndex}>
                  <Inline text={line.slice(2)} />
                </li>
              ))}
            </ul>
          );
        }
        return (
          <p key={index}>
            <Inline text={paragraph.replace(/\n/g, " ")} />
          </p>
        );
      })}
    </>
  );
}
