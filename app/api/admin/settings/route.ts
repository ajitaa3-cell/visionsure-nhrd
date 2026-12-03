import { requireAdmin } from "@/lib/admin";
import { getSettings, saveSettings, DEFAULT_SETTINGS, resolveDay, type Settings } from "@/lib/settings";
import { buildGrid } from "@/lib/grid";
import { body, handle } from "@/lib/http";
import { GameError } from "@/lib/game";

export const dynamic = "force-dynamic";

export async function GET() {
  return handle(async () => {
    await requireAdmin();
    const s = await getSettings();
    return { settings: s, resolvedDay: resolveDay(s) };
  });
}

export async function PUT(req: Request) {
  return handle(async () => {
    await requireAdmin();
    const next = await body<Partial<Settings>>(req);
    // Only accept known keys.
    const clean: Partial<Settings> = {};
    for (const k of Object.keys(DEFAULT_SETTINGS) as (keyof Settings)[]) {
      if (k in next) (clean as any)[k] = (next as any)[k];
    }
    const merged = { ...(await getSettings()), ...clean } as Settings;
    if (merged.mazeWords.length !== merged.mazeBlanks.length)
      throw new GameError("Word Maze: words and sentences must have the same count.");
    if (merged.mazeBlanks.some((b) => !b.includes("___")))
      throw new GameError("Word Maze: every sentence needs ___ where the word goes.");
    for (const d of ["day1", "day2"] as const) {
      if (merged.gridWords[d].length !== merged.gridClues[d].length)
        throw new GameError(`${d}: grid words and clues must have the same count.`);
      try {
        buildGrid({ round: 0, hiddenWords: merged.gridWords[d], problemWords: merged.problemWords, bonusWord: merged.bonusWord[d], bonusEveryRounds: 1 });
      } catch {
        throw new GameError(`${d}: these words don't fit in the 12×12 grid. Use fewer or shorter words.`);
      }
    }
    return { settings: await saveSettings(clean) };
  });
}
