import type { Metadata } from "next";
import { DesignPromptList } from "@/components/system-design/DesignPromptList";
import { designPrompts } from "@/system-design";

export const metadata: Metadata = {
  title: "System design interviews",
  description: "Practice system-design interviews in React. Write the components, the data model, and the API, then see what level the answer reads as.",
  alternates: { canonical: "/system-design" },
};

export default function SystemDesignPage() {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6">
      <div className="mb-6 space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight">System design interviews</h1>
        <p className="text-sm text-muted">
          Write how you would build a component. Submit to see what level the answer reads as.
        </p>
      </div>
      <DesignPromptList prompts={designPrompts.map(({ id, title, summary }) => ({ id, title, summary }))} />
    </main>
  );
}
