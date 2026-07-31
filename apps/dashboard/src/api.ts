const BASE = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8787";
const KEY = import.meta.env.VITE_DEVICE_API_KEY ?? localStorage.getItem("neoflo_api_key") ?? "";

export function setApiKey(key: string) {
  localStorage.setItem("neoflo_api_key", key);
}

function headers(): HeadersInit {
  const key = localStorage.getItem("neoflo_api_key") || KEY;
  return {
    "Content-Type": "application/json",
    ...(key ? { Authorization: `Bearer ${key}` } : {}),
  };
}

export async function fetchSessions() {
  const res = await fetch(`${BASE}/v1/sessions?limit=50`, { headers: headers() });
  if (!res.ok) throw new Error(`sessions ${res.status}`);
  return res.json() as Promise<{ sessions: Session[] }>;
}

export async function fetchTimeline(sessionId: string) {
  const res = await fetch(`${BASE}/v1/sessions/${sessionId}/timeline`, {
    headers: headers(),
  });
  if (!res.ok) throw new Error(`timeline ${res.status}`);
  return res.json() as Promise<{ events: TimelineEvent[] }>;
}

export async function search(query: string) {
  const res = await fetch(`${BASE}/v1/search`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({ query, limit: 20 }),
  });
  if (!res.ok) throw new Error(`search ${res.status}`);
  return res.json() as Promise<{ results: SearchHit[] }>;
}

export async function fetchUsage() {
  const res = await fetch(`${BASE}/v1/usage`, { headers: headers() });
  if (!res.ok) throw new Error(`usage ${res.status}`);
  return res.json();
}

export async function askAgent(question: string, onEvent: (ev: string, data: unknown) => void) {
  const res = await fetch(`${BASE}/v1/agent/ask`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({ question }),
  });
  if (!res.ok || !res.body) throw new Error(`agent ${res.status}`);
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    const parts = buf.split("\n\n");
    buf = parts.pop() ?? "";
    for (const part of parts) {
      const lines = part.split("\n");
      let event = "message";
      let data = "";
      for (const line of lines) {
        if (line.startsWith("event:")) event = line.slice(6).trim();
        if (line.startsWith("data:")) data += line.slice(5).trim();
      }
      if (data) {
        try {
          onEvent(event, JSON.parse(data));
        } catch {
          onEvent(event, data);
        }
      }
    }
  }
}

export interface Session {
  id: string;
  started_at: string;
  ended_at?: string;
  event_count: number;
  frame_count: number;
  narrative?: string;
}

export interface TimelineEvent {
  id: string;
  kind: string;
  ts_client: string;
  url?: string;
  origin?: string;
  title?: string;
  activity_category?: string;
  summary?: string;
  intent?: string;
  app_or_site?: string;
  frame_id?: string;
}

export interface SearchHit {
  summary?: string;
  intent?: string;
  app_or_site?: string;
  score?: number;
  snippet?: string;
  captured_at?: string;
}
