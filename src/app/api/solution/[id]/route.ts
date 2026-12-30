import { auth } from "@clerk/nextjs/server";
import { getExercise } from "@/exercises";
import { requiresAccount } from "@/lib/access";

export async function GET(_request: Request, { params }: RouteContext<"/api/solution/[id]">) {
  const { id } = await params;
  const exercise = getExercise(id);
  if (!exercise) {
    return Response.json({ error: "Exercise not found" }, { status: 404 });
  }
  if (requiresAccount(exercise) && !(await auth()).userId) {
    return Response.json({ error: "Sign in required." }, { status: 401 });
  }
  return Response.json({
    solution: exercise.referenceSolution,
    explanation: exercise.solutionExplanation,
  });
}
