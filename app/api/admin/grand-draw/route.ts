import { requireAdmin } from "@/lib/admin";
import { query } from "@/lib/db";
import { getSettings, resolveDay } from "@/lib/settings";
import { sendEmail, layout, esc } from "@/lib/email";
import { body, handle } from "@/lib/http";
import { GameError } from "@/lib/game";

/** Draw one grand prize winner at random from everyone who finished a game that day. */
export async function POST(req: Request) {
  return handle(async () => {
    await requireAdmin();
    const b = await body<{ day?: string; notify?: boolean }>(req).catch(() => ({} as { day?: string; notify?: boolean }));
    const day = b.day || resolveDay(await getSettings());
    const rows = await query(
      `SELECT DISTINCT ON (lower(email)) id, name, company, email FROM players
       WHERE event_day = $1 AND finished_at IS NOT NULL AND consent AND lower(email) NOT IN
         (SELECT lower(email) FROM players WHERE grand_winner)
       ORDER BY lower(email), random()`,
      [day]
    );
    if (!rows.length) throw new GameError("No eligible players for that day yet.");
    const w = rows[Math.floor(Math.random() * rows.length)];
    await query(`UPDATE players SET grand_winner = true WHERE id = $1`, [w.id]);
    if (b.notify !== false) {
      await sendEmail(
        w.email,
        "You won the VisionSure grand prize!",
        layout(`Congratulations, ${String(w.name).split(" ")[0]}!`, `<p>You've won the NHRD 2026 grand prize: <strong>a free eye-screening camp at ${esc(w.company)}'s office</strong>.</p><p>Our team will contact you within 2 working days to fix a date.</p>`)
      );
    }
    return { winner: { name: w.name, company: w.company, email: w.email }, eligible: rows.length };
  });
}
