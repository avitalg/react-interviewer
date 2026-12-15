import { getDesignExamples } from "@/design-system/prompts/autocomplete-examples";

export async function GET(_request: Request, { params }: RouteContext<"/api/design-example/[id]">) {
  const { id } = await params;
  const solution = getDesignExamples(id);
  if (!solution) {
    return Response.json({ error: "Unknown prompt." }, { status: 404 });
  }
  return Response.json({ solution });
}
