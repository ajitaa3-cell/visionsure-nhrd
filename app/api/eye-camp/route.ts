import { requestEyeCamp, GameError } from "@/lib/game";
import { body, handle } from "@/lib/http";

export async function POST(req: Request) {
  return handle(async () => {
    const b = await body<{ playerId: string }>(req);
    if (!b.playerId || !/^[0-9a-f-]{36}$/i.test(b.playerId)) throw new GameError("Invalid request.");
    return requestEyeCamp(b.playerId);
  });
}
