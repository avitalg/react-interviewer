import { z } from "zod";
import { getDesignPrompt } from "@/system-design";
import { getDesignExamples } from "@/system-design/prompts/autocomplete-examples";
import { clampPlacement } from "@/lib/design-level";
import { placeDesignAnswer } from "@/lib/design-review";
import { describeAiError, isAiConfigured } from "@/lib/review/ai";

export const maxDuration = 60;

const requestSchema = z.object({
  promptId: z.string().max(100),
  ui: z.string().max(20_000),
  api: z.string().max(20_000),
  data: z.string().max(20_000),
});

export async function POST(request: Request) {
  if (!isAiConfigured()) {
    return Response.json({ error: "AI review is not configured." }, { status: 503 });
  }

  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "Invalid review request." }, { status: 400 });
  }

  const { promptId, ui, api, data } = parsed.data;
  if (!ui.trim() || !api.trim() || !data.trim()) {
    return Response.json({ error: "Each section needs an answer." }, { status: 400 });
  }

  const prompt = getDesignPrompt(promptId);
  if (!prompt || !getDesignExamples(promptId)) {
    return Response.json({ error: "Unknown prompt." }, { status: 404 });
  }

  try {
    const placement = clampPlacement(await placeDesignAnswer(prompt, { promptId, ui, api, data }));
    return Response.json(placement);
  } catch (error) {
    console.error("Design review failed", error);
    const { status, message } = describeAiError(error);
    return Response.json({ error: message }, { status });
  }
}
