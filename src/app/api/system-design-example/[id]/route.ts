import { getDesignExamples } from "@/system-design/prompts/autocomplete-examples";

export async function GET(_request: Request, { params }: RouteContext<"/api/system-design-example/[id]">) {
  const { id } = await params;
  const solution = getDesignExamples(id);
  if (!solution) {
    return Response.json({ error: "Unknown prompt." }, { status: 404 });
  }
  return Response.json({ solution });
}
