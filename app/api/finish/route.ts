import { finishGame, GameError } from "@/lib/game";
import { body, handle } from "@/lib/http";

export async function POST(req: Request) {
  return handle(async () => {
    const b = await body<{ playerId: string; answers: string[]; bonus?: string }>(req);
    if (!b.playerId || !Array.isArray(b.answers)) throw new GameError("Invalid request.");
    return finishGame(b.playerId, b.answers.map(String), b.bonus ? String(b.bonus) : undefined);
  });
}
