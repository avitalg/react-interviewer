import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PromptWorkspace } from "@/components/system-design/PromptWorkspace";
import { designPrompts, getDesignPrompt } from "@/system-design";

export function generateStaticParams() {
  return designPrompts.map((prompt) => ({ id: prompt.id }));
}

export async function generateMetadata({ params }: PageProps<"/system-design/[id]">): Promise<Metadata> {
  const { id } = await params;
  const prompt = getDesignPrompt(id);
  if (!prompt) return { title: "Prompt not found" };
  return {
    title: `${prompt.title}: system design interview`,
    description: prompt.brief,
    alternates: { canonical: `/system-design/${prompt.id}` },
  };
}

export default function DesignPromptPage({ params }: PageProps<"/system-design/[id]">) {
  return (
    <Suspense>
      <DesignPrompt params={params} />
    </Suspense>
  );
}

async function DesignPrompt({ params }: { params: PageProps<"/system-design/[id]">["params"] }) {
  const { id } = await params;
  const prompt = getDesignPrompt(id);
  if (!prompt) notFound();
  return <PromptWorkspace prompt={prompt} />;
}
