import { requireAdmin, stats } from "@/lib/admin";
import { getSettings, resolveDay } from "@/lib/settings";
import { leaderboard } from "@/lib/game";
import { handle } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  return handle(async () => {
    await requireAdmin();
    const s = await getSettings();
    const day = new URL(req.url).searchParams.get("day") || resolveDay(s);
    return {
      day,
      stats: await stats(day),
      caps: s.caps,
      leaderboard: { wall: await leaderboard("wall", day as any, 10), grid: await leaderboard("grid", day as any, 10), maze: await leaderboard("maze", day as any, 10) },
    };
  });
}
