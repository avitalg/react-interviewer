import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PromptWorkspace } from "@/components/design-system/PromptWorkspace";
import { designPrompts, getDesignPrompt } from "@/design-system";

export function generateStaticParams() {
  return designPrompts.map((prompt) => ({ id: prompt.id }));
}

export async function generateMetadata({ params }: PageProps<"/design-system/[id]">): Promise<Metadata> {
  const { id } = await params;
  const prompt = getDesignPrompt(id);
  if (!prompt) return { title: "Prompt not found" };
  return {
    title: `${prompt.title}: design system interview`,
    description: prompt.brief,
    alternates: { canonical: `/design-system/${prompt.id}` },
  };
}

export default function DesignPromptPage({ params }: PageProps<"/design-system/[id]">) {
  return (
    <Suspense>
      <DesignPrompt params={params} />
    </Suspense>
  );
}

async function DesignPrompt({ params }: { params: PageProps<"/design-system/[id]">["params"] }) {
  const { id } = await params;
  const prompt = getDesignPrompt(id);
  if (!prompt) notFound();
  return <PromptWorkspace prompt={prompt} />;
}
