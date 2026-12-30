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
  `.then(
    () => undefined,
    (error: unknown) => {
      // Don't cache a failure: the next request tries again.
      schemaReady = null;
      throw error;
    },
  );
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

export interface ProgressRow {
  exerciseId: string;
  solved: boolean;
  submissions: number;
  lastVerdict: string | null;
}

/**
 * Saves all records in one request. An out-of-date browser can't move progress backwards:
 * solved stays solved and the higher submission count wins, as in `mergeProgress`.
 */
export async function upsertProgress(userId: string, records: ProgressRow[]) {
  if (records.length === 0) return;
  await ensureProgressSchema();
  const query = sql();
  await query.transaction(
    records.map(
      (record) => query`
        INSERT INTO exercise_progress AS saved (user_id, exercise_id, solved, submissions, last_verdict, updated_at)
        VALUES (${userId}, ${record.exerciseId}, ${record.solved}, ${record.submissions}, ${record.lastVerdict}, NOW())
        ON CONFLICT (user_id, exercise_id) DO UPDATE SET
          solved = saved.solved OR EXCLUDED.solved,
          submissions = GREATEST(saved.submissions, EXCLUDED.submissions),
          last_verdict = CASE
            WHEN EXCLUDED.submissions >= saved.submissions THEN COALESCE(EXCLUDED.last_verdict, saved.last_verdict)
            ELSE saved.last_verdict
          END,
          updated_at = NOW()
      `,
    ),
  );
}
