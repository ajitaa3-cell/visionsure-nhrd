import "server-only";

/**
 * Tiny query layer.
 * - Production: Neon serverless Postgres via DATABASE_URL.
 * - Local development without DATABASE_URL: PGlite (Postgres in WASM, in memory).
 */

type Row = Record<string, any>;
type QueryFn = (text: string, params?: unknown[]) => Promise<Row[]>;

let queryFn: QueryFn | null = null;
let schemaReady: Promise<void> | null = null;

async function getQueryFn(): Promise<QueryFn> {
  if (queryFn) return queryFn;
  const url = process.env.DATABASE_URL;
  if (url) {
    const { neon } = await import("@neondatabase/serverless");
    const sql = neon(url);
    queryFn = async (text, params = []) => (await sql.query(text, params as any[])) as Row[];
  } else {
    if (process.env.NODE_ENV === "production" && !process.env.ALLOW_MEMORY_DB) {
      throw new Error("DATABASE_URL is not set. Add a Postgres database in Vercel (Storage > Neon).");
    }
    const g = globalThis as any;
    if (!g.__pglite) {
      const { PGlite } = await import("@electric-sql/pglite");
      g.__pglite = new PGlite();
      console.warn("[db] DATABASE_URL not set: using an in-memory PGlite database. Data is lost on restart.");
    }
    const db = g.__pglite;
    queryFn = async (text, params = []) => (await db.query(text, params)).rows as Row[];
  }
  return queryFn;
}

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS players (
    id UUID PRIMARY KEY,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    event_day TEXT NOT NULL,
    game TEXT NOT NULL,
    source TEXT,
    name TEXT NOT NULL,
    company TEXT NOT NULL,
    role TEXT,
    email TEXT NOT NULL,
    phone TEXT,
    team_size TEXT,
    consent BOOLEAN NOT NULL DEFAULT false,
    started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    finished_at TIMESTAMPTZ,
    duration_ms INTEGER,
    answers JSONB,
    correct_count INTEGER,
    total_count INTEGER,
    bonus_found BOOLEAN NOT NULL DEFAULT false,
    prize TEXT,
    lucky TEXT,
    voucher_code TEXT,
    eye_camp BOOLEAN NOT NULL DEFAULT false,
    hot_lead BOOLEAN NOT NULL DEFAULT false,
    grand_winner BOOLEAN NOT NULL DEFAULT false
  )`,
  `CREATE INDEX IF NOT EXISTS players_email_idx ON players (lower(email), game, event_day)`,
  `CREATE INDEX IF NOT EXISTS players_board_idx ON players (event_day, game, correct_count, duration_ms)`,
  `CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value JSONB NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS vouchers (
    code TEXT PRIMARY KEY,
    added_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    player_id UUID,
    assigned_at TIMESTAMPTZ
  )`,
];

export async function query<T extends Row = Row>(text: string, params: unknown[] = []): Promise<T[]> {
  const q = await getQueryFn();
  if (!schemaReady) {
    schemaReady = (async () => {
      for (const stmt of SCHEMA) await q(stmt);
    })().catch((e) => {
      schemaReady = null;
      throw e;
    });
  }
  await schemaReady;
  return (await q(text, params)) as T[];
}
