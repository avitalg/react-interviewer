import type { Metadata } from "next";
import { DesignPromptList } from "@/components/design-system/DesignPromptList";
import { designPrompts } from "@/design-system";

export const metadata: Metadata = {
  title: "Design system interviews",
  description: "Practice design-system interviews in React. Write the components, the API, and the data model, then see what level the answer reads as.",
  alternates: { canonical: "/design-system" },
};

export default function DesignSystemPage() {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6">
      <div className="mb-6 space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight">Design system interviews</h1>
        <p className="text-sm text-muted">
          Write how you would build a component. Submit to see what level the answer reads as.
        </p>
      </div>
      <DesignPromptList prompts={designPrompts.map(({ id, title, summary }) => ({ id, title, summary }))} />
    </main>
  );
}
