import { sql } from "../db/client";

/**
 * Read-only agent tools, always scoped to deviceId server-side.
 * The model cannot widen scope; no tool writes or deletes.
 */
export function createAgentTools(deviceId: string) {
  return [
    {
      name: "search_events",
      description: "Hybrid search over activity summaries and intents",
      input_schema: {
        type: "object",
        properties: {
          query: { type: "string" },
          limit: { type: "number" },
          origin: { type: "string" },
        },
        required: ["query"],
      },
      execute: async (input: Record<string, unknown>) => {
        const q = `%${String(input.query ?? "")}%`;
        const limit = Math.min(50, Number(input.limit ?? 10));
        const rows = await sql`
          SELECT fa.summary, fa.intent, fa.activity_category, fa.app_or_site,
                 f.id AS frame_id, f.session_id, f.captured_at
          FROM frame_analyses fa
          JOIN frames f ON f.id = fa.frame_id
          WHERE f.device_id = ${deviceId}
            AND (fa.summary ILIKE ${q} OR fa.intent ILIKE ${q} OR fa.app_or_site ILIKE ${q})
          ORDER BY f.captured_at DESC
          LIMIT ${limit}
        `;
        return { results: rows };
      },
    },
    {
      name: "get_session_summary",
      description: "Get narrative summary for a session",
      input_schema: {
        type: "object",
        properties: { sessionId: { type: "string" } },
        required: ["sessionId"],
      },
      execute: async (input: Record<string, unknown>) => {
        const sessionId = String(input.sessionId);
        const rows = await sql`
          SELECT id, started_at, ended_at, narrative, event_count, frame_count
          FROM sessions WHERE id = ${sessionId} AND device_id = ${deviceId} LIMIT 1
        `;
        return rows[0] ?? null;
      },
    },
    {
      name: "compute_time_breakdown",
      description: "Time spent by category or origin",
      input_schema: {
        type: "object",
        properties: {
          groupBy: { type: "string", enum: ["category", "origin"] },
        },
      },
      execute: async (input: Record<string, unknown>) => {
        const groupBy = input.groupBy === "origin" ? "origin" : "category";
        if (groupBy === "origin") {
          const rows = await sql`
            SELECT origin, COUNT(*)::int AS events
            FROM events WHERE device_id = ${deviceId} AND origin IS NOT NULL
            GROUP BY origin ORDER BY events DESC LIMIT 20
          `;
          return { groupBy, rows };
        }
        const rows = await sql`
          SELECT fa.activity_category AS category, COUNT(*)::int AS frames
          FROM frame_analyses fa
          JOIN frames f ON f.id = fa.frame_id
          WHERE f.device_id = ${deviceId}
          GROUP BY fa.activity_category ORDER BY frames DESC
        `;
        return { groupBy, rows };
      },
    },
    {
      name: "get_frame_analysis",
      description: "Fetch analysis JSON for a frame",
      input_schema: {
        type: "object",
        properties: { frameId: { type: "string" } },
        required: ["frameId"],
      },
      execute: async (input: Record<string, unknown>) => {
        const frameId = String(input.frameId);
        const rows = await sql`
          SELECT fa.* FROM frame_analyses fa
          JOIN frames f ON f.id = fa.frame_id
          WHERE fa.frame_id = ${frameId} AND f.device_id = ${deviceId}
          LIMIT 1
        `;
        return rows[0] ?? null;
      },
    },
    {
      name: "list_sessions",
      description: "List recent sessions",
      input_schema: {
        type: "object",
        properties: { limit: { type: "number" } },
      },
      execute: async (input: Record<string, unknown>) => {
        const limit = Math.min(50, Number(input.limit ?? 10));
        return sql`
          SELECT id, started_at, ended_at, event_count, frame_count, narrative
          FROM sessions WHERE device_id = ${deviceId}
          ORDER BY started_at DESC LIMIT ${limit}
        `;
      },
    },
  ];
}
