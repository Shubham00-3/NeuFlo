import { sql } from "../db/client";

export interface Job {
  id: number;
  kind: string;
  payload: Record<string, unknown>;
  status: string;
  attempts: number;
}

/** Claim one job with SKIP LOCKED. */
export async function claimJob(): Promise<Job | null> {
  const rows = await sql`
    UPDATE jobs SET status = 'running', attempts = attempts + 1
    WHERE id = (
      SELECT id FROM jobs
      WHERE status = 'pending' AND run_after <= now()
      ORDER BY id
      FOR UPDATE SKIP LOCKED
      LIMIT 1
    )
    RETURNING id, kind, payload, status, attempts
  `;
  const row = rows[0] as Job | undefined;
  return row ?? null;
}

export async function completeJob(id: number): Promise<void> {
  await sql`UPDATE jobs SET status = 'done' WHERE id = ${id}`;
}

export async function failJob(id: number, error: string, attempts: number): Promise<void> {
  if (attempts >= 5) {
    await sql`
      UPDATE jobs SET status = 'failed', last_error = ${error} WHERE id = ${id}
    `;
    return;
  }
  const backoffSec = Math.min(300, 2 ** attempts);
  await sql`
    UPDATE jobs
    SET status = 'pending',
        last_error = ${error},
        run_after = now() + (${backoffSec} || ' seconds')::interval
    WHERE id = ${id}
  `;
}

export async function enqueueJob(kind: string, payload: Record<string, unknown>): Promise<void> {
  const json = JSON.stringify(payload);
  await sql`
    INSERT INTO jobs (kind, payload) VALUES (${kind}, ${json}::jsonb)
  `;
}
