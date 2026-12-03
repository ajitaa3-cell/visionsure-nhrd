import ExcelJS from "exceljs";
import { requireAdmin, listPlayers } from "@/lib/admin";
import { GAME_NAMES } from "@/lib/game";
import { GameError } from "@/lib/game";
import { json } from "@/lib/http";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Excel download of every registration: /api/admin/export-xlsx?day=day1&game=maze&hot=1 (all filters optional). */
export async function GET(req: Request) {
  try {
    await requireAdmin();
  } catch (e) {
    return json({ error: (e as GameError).message }, 401);
  }
  const sp = new URL(req.url).searchParams;
  const game = sp.get("game");
  let rows = await listPlayers({ day: sp.get("day") || undefined, hot: sp.get("hot") === "1", limit: 5000 });
  if (game) rows = rows.filter((r) => r.game === game);

  const wb = new ExcelJS.Workbook();
  wb.creator = "VisionSure NHRD 2026";
  const ws = wb.addWorksheet("Leads", { views: [{ state: "frozen", ySplit: 1 }] });
  ws.columns = [
    { header: "Registered (IST)", key: "time", width: 19 },
    { header: "Day", key: "day", width: 7 },
    { header: "Game", key: "game", width: 24 },
    { header: "Name", key: "name", width: 22 },
    { header: "Company", key: "company", width: 24 },
    { header: "Role", key: "role", width: 20 },
    { header: "Work email", key: "email", width: 28 },
    { header: "Mobile", key: "phone", width: 15 },
    { header: "Team size", key: "team", width: 12 },
    { header: "Correct", key: "correct", width: 9 },
    { header: "Out of", key: "total", width: 8 },
    { header: "Time taken (sec)", key: "secs", width: 15 },
    { header: "Answers given", key: "answers", width: 40 },
    { header: "Prize", key: "prize", width: 14 },
    { header: "Premium prize", key: "lucky", width: 14 },
    { header: "Voucher code", key: "voucher", width: 16 },
    { header: "Hot lead", key: "hot", width: 9 },
    { header: "Eye camp request", key: "eyecamp", width: 15 },
    { header: "Grand prize winner", key: "grand", width: 17 },
    { header: "Source", key: "source", width: 10 },
  ];
  const ist = (d: unknown) =>
    d ? new Date(d as string).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "";
  const safe = (v: unknown) => {
    const s = v === null || v === undefined ? "" : String(v);
    return /^[=+\-@]/.test(s) ? "'" + s : s; // avoid formula injection
  };
  for (const r of rows) {
    ws.addRow({
      time: ist(r.created_at),
      day: r.event_day === "day2" ? "Day 2" : "Day 1",
      game: GAME_NAMES[r.game as keyof typeof GAME_NAMES] ?? r.game,
      name: safe(r.name), company: safe(r.company), role: safe(r.role), email: safe(r.email), phone: safe(r.phone),
      team: safe(r.team_size),
      correct: r.correct_count ?? "", total: r.total_count ?? "",
      secs: r.duration_ms ? Math.round(r.duration_ms / 100) / 10 : "",
      answers: Array.isArray(r.answers) ? r.answers.join(", ") : safe(r.answers),
      prize: r.prize === "handkerchief" ? "Handkerchief" : r.prize === "card" ? "Decoder card" : r.finished_at ? "" : "Not finished",
      lucky: r.lucky === "instant" ? "Lucky draw" : r.lucky === "bonus" ? "Secret word" : "",
      voucher: safe(r.voucher_code), hot: r.hot_lead ? "Yes" : "", eyecamp: r.eye_camp ? "Yes" : "",
      grand: r.grand_winner ? "Yes" : "", source: safe(r.source),
    });
  }
  const head = ws.getRow(1);
  head.font = { bold: true, color: { argb: "FFFFFFFF" }, name: "Arial" };
  head.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF13263A" } };
  head.alignment = { vertical: "middle", wrapText: true };
  ws.autoFilter = { from: "A1", to: { row: 1, column: ws.columnCount } };
  ws.eachRow((row, n) => { if (n > 1) row.font = { name: "Arial", size: 10 }; });

  const buf = await wb.xlsx.writeBuffer();
  const name = `visionsure-nhrd-leads${sp.get("day") ? "-" + sp.get("day") : ""}${game ? "-" + game : ""}.xlsx`;
  return new Response(buf as ArrayBuffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${name}"`,
      "Cache-Control": "no-store",
    },
  });
}
