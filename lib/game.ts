import "server-only";
import { randomUUID, randomInt } from "crypto";
import { query } from "./db";
import { getSettings, resolveDay, normalize, type GameId, type Settings, type DayId } from "./settings";
import { sendEmail, layout, button, esc, siteUrl } from "./email";

export const GAME_NAMES: Record<GameId, string> = {
  wall: "Find Your Blind Spots",
  grid: "The Invisible Word Search",
  maze: "The Word Maze",
};

export function answersFor(s: Settings, game: GameId, day: DayId): string[] {
  return game === "wall" ? s.wallKeywords[day] : game === "maze" ? s.mazeWords : s.gridWords[day];
}

export interface StartInput {
  game: GameId;
  name: string;
  company: string;
  role?: string;
  email: string;
  phone?: string;
  teamSize?: string;
  consent: boolean;
  source?: string;
}

export class GameError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export async function startGame(input: StartInput) {
  const s = await getSettings();
  const day = resolveDay(s);
  if (input.game !== "wall" && input.game !== "grid" && input.game !== "maze") throw new GameError("Unknown game.");
  const name = (input.name || "").trim().slice(0, 120);
  const company = (input.company || "").trim().slice(0, 160);
  const email = (input.email || "").trim().toLowerCase().slice(0, 200);
  if (!name || !company) throw new GameError("Please enter your name and company.");
  if (!EMAIL_RE.test(email)) throw new GameError("Please enter a valid work email.");
  if (!input.consent) throw new GameError("Please tick the consent box to play.");
  if (input.teamSize && !s.teamSizes.includes(input.teamSize)) throw new GameError("Please choose a team size.");

  const done = await query(
    `SELECT id FROM players WHERE lower(email) = $1 AND game = $2 AND event_day = $3 AND finished_at IS NOT NULL LIMIT 1`,
    [email, input.game, day]
  );
  if (done.length) {
    throw new GameError(
      `You've already played ${GAME_NAMES[input.game]} today. Try one of the other games at the booth!`,
      409
    );
  }
  // Drop any unfinished attempt so a restart is clean.
  await query(`DELETE FROM players WHERE lower(email) = $1 AND game = $2 AND event_day = $3 AND finished_at IS NULL`, [email, input.game, day]);

  const id = randomUUID();
  const hot = !!input.teamSize && s.hotTeamSizes.includes(input.teamSize);
  const rows = await query<{ started_at: string }>(
    `INSERT INTO players (id, event_day, game, source, name, company, role, email, phone, team_size, consent, hot_lead, total_count)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING started_at`,
    [
      id, day, input.game, (input.source || "qr").slice(0, 20), name, company,
      (input.role || "").trim().slice(0, 120), email, (input.phone || "").trim().slice(0, 30),
      input.teamSize || null, true, hot, answersFor(s, input.game, day).length,
    ]
  );
  return { playerId: id, startedAt: rows[0].started_at, count: answersFor(s, input.game, day).length, day };
}

export interface FinishResult {
  correct: string[]; // the normalized answers they got right
  correctCount: number;
  totalCount: number;
  durationMs: number;
  prize: "handkerchief" | "card";
  lucky: "instant" | "bonus" | null;
  voucherCode: string | null;
  bonusFound: boolean;
  name: string;
}

async function premiumAvailable(s: Settings, day: string): Promise<boolean> {
  const r = await query<{ n: string }>(`SELECT count(*)::text AS n FROM players WHERE event_day = $1 AND lucky IS NOT NULL`, [day]);
  return Number(r[0].n) < s.caps.premiumPerDay;
}

async function takeVoucher(playerId: string): Promise<string | null> {
  const r = await query<{ code: string }>(
    `UPDATE vouchers SET player_id = $1, assigned_at = now()
     WHERE code = (SELECT code FROM vouchers WHERE player_id IS NULL ORDER BY added_at, code LIMIT 1 FOR UPDATE SKIP LOCKED)
     RETURNING code`,
    [playerId]
  );
  return r[0]?.code ?? null;
}

export async function finishGame(playerId: string, answers: string[], bonus?: string): Promise<FinishResult> {
  const s = await getSettings();
  const rows = await query(`SELECT * FROM players WHERE id = $1`, [playerId]);
  const p = rows[0];
  if (!p) throw new GameError("We couldn't find your game. Please start again.", 404);
  if (p.finished_at) throw new GameError("This game is already finished.", 409);

  const day = p.event_day as DayId;
  const expected = answersFor(s, p.game, day).map(normalize);
  const given = new Set((answers || []).slice(0, 20).map(normalize).filter(Boolean));
  const correct = expected.filter((w) => given.has(w));
  const bonusFound = !!bonus && normalize(bonus) === normalize(s.bonusWord[day]);
  const complete = correct.length === expected.length;
  const durationMs = Math.max(0, Date.now() - new Date(p.started_at).getTime());

  let lucky: FinishResult["lucky"] = null;
  if (bonusFound && (await premiumAvailable(s, day))) lucky = "bonus";
  else if (complete && randomInt(1_000_000) < s.luckyOdds * 1_000_000 && (await premiumAvailable(s, day))) lucky = "instant";
  const voucherCode = lucky ? await takeVoucher(playerId) : null;
  const prize: FinishResult["prize"] = complete ? "handkerchief" : "card";

  const updated = await query(
    `UPDATE players SET finished_at = now(), duration_ms = $2, answers = $3::jsonb, correct_count = $4,
       bonus_found = $5, prize = $6, lucky = $7, voucher_code = $8
     WHERE id = $1 AND finished_at IS NULL RETURNING id`,
    [playerId, durationMs, JSON.stringify([...given]), correct.length, bonusFound, prize, lucky, voucherCode]
  );
  if (!updated.length) throw new GameError("This game is already finished.", 409);

  const result: FinishResult = {
    correct, correctCount: correct.length, totalCount: expected.length, durationMs, prize, lucky, voucherCode, bonusFound, name: p.name,
  };
  // Fire-and-forget style, but awaited so serverless doesn't drop them.
  await Promise.allSettled([sendResultEmail(p, result), p.hot_lead ? sendHotLeadAlert(p, "Team size " + p.team_size) : Promise.resolve()]);
  return result;
}

export async function requestEyeCamp(playerId: string) {
  const rows = await query(`UPDATE players SET eye_camp = true, hot_lead = true WHERE id = $1 RETURNING *`, [playerId]);
  const p = rows[0];
  if (!p) throw new GameError("Player not found.", 404);
  await sendHotLeadAlert(p, "Asked for a free office eye camp");
  return { ok: true };
}

function fmt(ms: number): string {
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

async function sendResultEmail(p: any, r: FinishResult) {
  const first = esc(String(p.name).split(" ")[0]);
  const gameName = GAME_NAMES[p.game as GameId] ?? "VisionSure game";
  let prizeLine =
    r.prize === "handkerchief"
      ? "You found them all. Pick up your VisionSure handkerchief from the prize bin at the booth."
      : `You found ${r.correctCount} of ${r.totalCount}. Keep your decoder lens, and try the other game for another chance.`;
  if (r.lucky) {
    prizeLine += `<br><br><strong>${r.lucky === "bonus" ? "You found the secret word" : "You're an instant winner"}!</strong> ` +
      (r.voucherCode
        ? `Your premium prize voucher code is <strong style="font-size:18px">${esc(r.voucherCode)}</strong>.`
        : "Our team will email your premium prize voucher within 2 working days.");
  }
  const html = layout(`${first}, here's your result`, `
    <p>Game: <strong>${gameName}</strong><br>Score: <strong>${r.correctCount} / ${r.totalCount}</strong> in ${fmt(r.durationMs)}</p>
    <p>${prizeLine}</p>
    <p>Your employees face blind spots like these every day. VisionSure gives them eye check-ups and eyewear benefits through partner clinics and stores across India.</p>
    ${button(`${siteUrl()}/eye-camp?p=${p.id}`, "Book a free eye camp for your office")}
  `);
  await sendEmail(p.email, r.lucky ? "You won a VisionSure premium prize!" : "Your VisionSure game result", html);
}

async function sendHotLeadAlert(p: any, reason: string) {
  const to = (process.env.HOT_LEAD_EMAILS || "").split(",");
  const html = layout("Hot lead from the NHRD booth", `
    <p><strong>${esc(reason)}</strong></p>
    <p>${esc(p.name)} · ${esc(p.role || "")}<br>${esc(p.company)}<br>${esc(p.email)} · ${esc(p.phone || "")}<br>Team size: ${esc(p.team_size || "not given")}</p>
    <p>Call within 24 hours.</p>`);
  await sendEmail(to, `Hot lead: ${p.company} (${p.team_size || "size unknown"})`, html);
}

export async function leaderboard(game: GameId, day?: DayId, limit = 10) {
  const s = await getSettings();
  const d = day ?? resolveDay(s);
  const rows = await query(
    `SELECT name, company, duration_ms FROM players
     WHERE event_day = $1 AND game = $2 AND finished_at IS NOT NULL AND correct_count = total_count
     ORDER BY duration_ms ASC LIMIT $3`,
    [d, game, limit]
  );
  return rows.map((r) => {
    const parts = String(r.name).trim().split(/\s+/);
    const display = parts[0] + (parts[1] ? " " + parts[1][0] + "." : "");
    return { name: display, company: r.company, seconds: Math.round(r.duration_ms / 100) / 10 };
  });
}
