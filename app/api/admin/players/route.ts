import { requireAdmin, listPlayers } from "@/lib/admin";
import { handle } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  return handle(async () => {
    await requireAdmin();
    const sp = new URL(req.url).searchParams;
    return { players: await listPlayers({ day: sp.get("day") || undefined, hot: sp.get("hot") === "1", limit: 500 }) };
  });
}
