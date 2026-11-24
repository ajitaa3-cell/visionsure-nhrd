import { getSettings, resolveDay } from "@/lib/settings";
import { buildGrid, currentRound } from "@/lib/grid";
import { checkScreenKey } from "@/lib/auth";
import { handle } from "@/lib/http";
import { GameError } from "@/lib/game";

export const dynamic = "force-dynamic";

/** Grid for the current round. Needs the screen key, because the cells reveal the answers. */
export async function GET(req: Request) {
  return handle(async () => {
    const url = new URL(req.url);
    if (!checkScreenKey(url.searchParams.get("key"))) throw new GameError("Wrong screen key.", 401);
    const s = await getSettings();
    const day = resolveDay(s);
    const { round, msLeft } = currentRound(s.roundSeconds);
    const g = buildGrid({
      round,
      hiddenWords: s.gridWords[day],
      problemWords: s.problemWords,
      bonusWord: s.bonusWord[day],
      bonusEveryRounds: s.bonusEveryRounds,
      decoyTones: s.colors.decoys.length,
    });
    return {
      round, msLeft, roundSeconds: s.roundSeconds, level: round % 4,
      size: g.size, cells: g.cells, hasBonus: g.hasBonus,
      colors: s.colors, hookLine: s.hookLine, clues: s.gridClues[day],
    };
  });
}
