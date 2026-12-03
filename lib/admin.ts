import "server-only";
import { isAdmin } from "./auth";
import { GameError } from "./game";
import { query } from "./db";

export async function requireAdmin() {
  if (!(await isAdmin())) throw new GameError("Please log in.", 401);
}

export async function stats(day: string) {
  const r = await query(
    `SELECT
      count(*) FILTER (WHERE event_day = $1)::int AS registered,
      count(*) FILTER (WHERE event_day = $1 AND finished_at IS NOT NULL)::int AS finished,
      count(*) FILTER (WHERE event_day = $1 AND correct_count = total_count)::int AS complete,
      count(*) FILTER (WHERE event_day = $1 AND hot_lead)::int AS hot,
      count(*) FILTER (WHERE event_day = $1 AND eye_camp)::int AS eye_camp,
      count(*) FILTER (WHERE event_day = $1 AND lucky IS NOT NULL)::int AS premium,
      count(*) FILTER (WHERE event_day = $1 AND game = 'wall')::int AS wall,
      count(*) FILTER (WHERE event_day = $1 AND game = 'grid')::int AS grid,
      count(*) FILTER (WHERE event_day = $1 AND game = 'maze')::int AS maze,
      count(DISTINCT lower(email))::int AS unique_leads_all_days
     FROM players`,
    [day]
  );
  const v = await query(`SELECT count(*) FILTER (WHERE player_id IS NULL)::int AS free, count(*)::int AS total FROM vouchers`);
  return { ...r[0], vouchersFree: v[0].free, vouchersTotal: v[0].total };
}

export const PLAYER_COLUMNS = [
  "created_at", "event_day", "game", "source", "name", "company", "role", "email", "phone", "team_size",
  "correct_count", "total_count", "duration_ms", "bonus_found", "prize", "lucky", "voucher_code",
  "eye_camp", "hot_lead", "grand_winner", "finished_at", "answers",
] as const;

export async function listPlayers(filter: { day?: string; hot?: boolean; limit?: number }) {
  const where: string[] = [];
  const params: unknown[] = [];
  if (filter.day) { params.push(filter.day); where.push(`event_day = $${params.length}`); }
  if (filter.hot) where.push(`hot_lead`);
  params.push(Math.min(filter.limit ?? 500, 5000));
  return query(
    `SELECT id, ${PLAYER_COLUMNS.join(", ")} FROM players ${where.length ? "WHERE " + where.join(" AND ") : ""}
     ORDER BY created_at DESC LIMIT $${params.length}`,
    params
  );
}

export function toCsv(rows: Record<string, any>[]): string {
  const cell = (v: unknown) => {
    if (v === null || v === undefined) return "";
    let s = v instanceof Date ? v.toISOString() : String(v);
    if (/^[=+\-@]/.test(s)) s = "'" + s; // avoid spreadsheet formula injection
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const head = PLAYER_COLUMNS.join(",");
  return [head, ...rows.map((r) => PLAYER_COLUMNS.map((c) => cell(r[c])).join(","))].join("\n");
}
