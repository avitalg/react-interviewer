import "server-only";
import { neon } from "@neondatabase/serverless";

function sql() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set.");
  return neon(url);
}

let schemaReady: Promise<void> | null = null;

export function ensureProgressSchema() {
  schemaReady ??= sql()`
    CREATE TABLE IF NOT EXISTS exercise_progress (
      user_id TEXT NOT NULL,
      exercise_id TEXT NOT NULL,
      solved BOOLEAN NOT NULL,
      submissions INTEGER NOT NULL,
      last_verdict TEXT,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (user_id, exercise_id)
    )
  `.then(() => undefined);
  return schemaReady;
}

export async function queryProgress(userId: string) {
  await ensureProgressSchema();
  return sql()`
    SELECT exercise_id, solved, submissions, last_verdict
    FROM exercise_progress
    WHERE user_id = ${userId}
  `;
}

export async function upsertProgress(
  userId: string,
  record: { exerciseId: string; solved: boolean; submissions: number; lastVerdict: string | null },
) {
  await ensureProgressSchema();
  await sql()`
    INSERT INTO exercise_progress (user_id, exercise_id, solved, submissions, last_verdict, updated_at)
    VALUES (${userId}, ${record.exerciseId}, ${record.solved}, ${record.submissions}, ${record.lastVerdict}, NOW())
    ON CONFLICT (user_id, exercise_id) DO UPDATE SET
      solved = EXCLUDED.solved,
      submissions = EXCLUDED.submissions,
      last_verdict = EXCLUDED.last_verdict,
      updated_at = NOW()
  `;
}
