import { requireAdmin, listPlayers, toCsv } from "@/lib/admin";
import { GameError } from "@/lib/game";
import { json } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    await requireAdmin();
  } catch (e) {
    return json({ error: (e as GameError).message }, 401);
  }
  const sp = new URL(req.url).searchParams;
  const rows = await listPlayers({ day: sp.get("day") || undefined, hot: sp.get("hot") === "1", limit: 5000 });
  return new Response("﻿" + toCsv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="visionsure-nhrd-leads-${sp.get("day") || "all"}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
