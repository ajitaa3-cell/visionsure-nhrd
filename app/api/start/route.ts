import { startGame } from "@/lib/game";
import { body, handle } from "@/lib/http";

export async function POST(req: Request) {
  return handle(async () => startGame(await body(req)));
}
