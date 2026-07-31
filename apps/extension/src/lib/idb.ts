/**
 * IndexedDB: outbox + local event store.
 */

const DB_NAME = "neoflo-lens";
const DB_VERSION = 1;

export interface OutboxRow {
  eventId: string;
  payload: unknown;
  attempts: number;
  nextAttemptAt: number;
  createdAt: number;
}

export interface DeadLetterRow extends OutboxRow {
  lastError: string;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains("outbox")) {
        db.createObjectStore("outbox", { keyPath: "eventId" });
      }
      if (!db.objectStoreNames.contains("dead_letter")) {
        db.createObjectStore("dead_letter", { keyPath: "eventId" });
      }
      if (!db.objectStoreNames.contains("local_events")) {
        db.createObjectStore("local_events", { keyPath: "eventId" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export async function outboxPut(row: OutboxRow): Promise<void> {
  const db = await openDb();
  const tx = db.transaction("outbox", "readwrite");
  tx.objectStore("outbox").put(row);
  await txDone(tx);
  db.close();
}

export async function outboxGetReady(limit = 200): Promise<OutboxRow[]> {
  const db = await openDb();
  const tx = db.transaction("outbox", "readonly");
  const store = tx.objectStore("outbox");
  const all = await new Promise<OutboxRow[]>((resolve, reject) => {
    const req = store.getAll();
    req.onsuccess = () => resolve(req.result as OutboxRow[]);
    req.onerror = () => reject(req.error);
  });
  await txDone(tx);
  db.close();
  const now = Date.now();
  return all.filter((r) => r.nextAttemptAt <= now).slice(0, limit);
}

export async function outboxCount(): Promise<number> {
  const db = await openDb();
  const tx = db.transaction("outbox", "readonly");
  const count = await new Promise<number>((resolve, reject) => {
    const req = tx.objectStore("outbox").count();
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  await txDone(tx);
  db.close();
  return count;
}

export async function outboxRemove(ids: string[]): Promise<void> {
  if (!ids.length) return;
  const db = await openDb();
  const tx = db.transaction("outbox", "readwrite");
  const store = tx.objectStore("outbox");
  for (const id of ids) store.delete(id);
  await txDone(tx);
  db.close();
}

export async function outboxUpdate(row: OutboxRow): Promise<void> {
  await outboxPut(row);
}

export async function deadLetterPut(row: DeadLetterRow): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(["outbox", "dead_letter"], "readwrite");
  tx.objectStore("dead_letter").put(row);
  tx.objectStore("outbox").delete(row.eventId);
  await txDone(tx);
  db.close();
}

export async function deadLetterAll(): Promise<DeadLetterRow[]> {
  const db = await openDb();
  const tx = db.transaction("dead_letter", "readonly");
  const all = await new Promise<DeadLetterRow[]>((resolve, reject) => {
    const req = tx.objectStore("dead_letter").getAll();
    req.onsuccess = () => resolve(req.result as DeadLetterRow[]);
    req.onerror = () => reject(req.error);
  });
  await txDone(tx);
  db.close();
  return all;
}

export async function localEventPut(event: { eventId: string } & Record<string, unknown>): Promise<void> {
  const db = await openDb();
  const tx = db.transaction("local_events", "readwrite");
  tx.objectStore("local_events").put(event);
  await txDone(tx);
  db.close();
}

export async function clearAllStores(): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(["outbox", "dead_letter", "local_events"], "readwrite");
  tx.objectStore("outbox").clear();
  tx.objectStore("dead_letter").clear();
  tx.objectStore("local_events").clear();
  await txDone(tx);
  db.close();
}

/** Exponential backoff with jitter: min(30s, 500 * 2^attempts) + random(0..500). */
export function nextBackoffMs(attempts: number): number {
  const base = Math.min(30_000, 500 * 2 ** attempts);
  const jitter = Math.floor(Math.random() * 500);
  return base + jitter;
}
