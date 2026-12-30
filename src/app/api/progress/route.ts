import { auth } from "@clerk/nextjs/server";
import { metric } from "@vercel/functions";
import { z } from "zod";
import { getExercise } from "@/exercises";
import { queryProgress, upsertProgress } from "@/lib/db";
import type { Verdict } from "@/lib/checks/verdict";

const verdictSchema = z.enum(["pass", "partial", "not-yet"]);

const recordSchema = z.object({
  exerciseId: z.string().min(1).max(100),
  solved: z.boolean(),
  submissions: z.number().int().min(0).max(100_000),
  lastVerdict: verdictSchema.optional(),
});

const bodySchema = z.object({
  records: z.array(recordSchema).max(100),
});

function unauthorized() {
  return Response.json({ error: "Sign in required." }, { status: 401 });
}

export async function GET() {
  const { userId } = await auth();
  if (!userId) return unauthorized();

  const started = performance.now();
  try {
    const rows = await queryProgress(userId);
    metric("progress.read", 1, { outcome: "success" });
    return Response.json({
      records: rows.map((row) => ({
        exerciseId: String(row.exercise_id),
        solved: Boolean(row.solved),
        submissions: Number(row.submissions) || 0,
        lastVerdict: verdictSchema.safeParse(row.last_verdict).success
          ? (row.last_verdict as Verdict)
          : undefined,
      })),
    });
  } catch (error) {
    console.error("Progress read failed", error);
    metric("progress.read", 1, { outcome: "error" });
    return Response.json({ error: "Progress could not be loaded." }, { status: 502 });
  } finally {
    metric("progress.read_ms", performance.now() - started);
  }
}

export async function PUT(request: Request) {
  const { userId } = await auth();
  if (!userId) return unauthorized();

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "Invalid progress request." }, { status: 400 });
  }

  const started = performance.now();
  try {
    for (const record of parsed.data.records) {
      if (!getExercise(record.exerciseId)) {
        return Response.json({ error: "Unknown exercise." }, { status: 404 });
      }
      await upsertProgress(userId, {
        exerciseId: record.exerciseId,
        solved: record.solved,
        submissions: record.submissions,
        lastVerdict: record.lastVerdict ?? null,
      });
    }
    metric("progress.write", 1, { outcome: "success" });
    return Response.json({ ok: true });
  } catch (error) {
    console.error("Progress write failed", error);
    metric("progress.write", 1, { outcome: "error" });
    return Response.json({ error: "Progress could not be saved." }, { status: 502 });
  } finally {
    metric("progress.write_ms", performance.now() - started);
  }
}
