import { leaderboard } from "@/lib/game";
import { handle } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET() {
  return handle(async () => ({ wall: await leaderboard("wall"), grid: await leaderboard("grid"), maze: await leaderboard("maze") }));
}
