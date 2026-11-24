import { checkPassword, createSession } from "@/lib/auth";
import { body, handle } from "@/lib/http";
import { GameError } from "@/lib/game";

export async function POST(req: Request) {
  return handle(async () => {
    const { password } = await body<{ password: string }>(req);
    if (!checkPassword(String(password || ""))) {
      await new Promise((r) => setTimeout(r, 600));
      throw new GameError("Wrong password.", 401);
    }
    await createSession();
    return { ok: true };
  });
}
