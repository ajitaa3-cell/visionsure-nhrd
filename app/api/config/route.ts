import { getSettings, resolveDay } from "@/lib/settings";
import { handle } from "@/lib/http";

export const dynamic = "force-dynamic";

/** Public settings for the game page. Never includes answers. */
export async function GET() {
  return handle(async () => {
    const s = await getSettings();
    const day = resolveDay(s);
    return {
      day,
      hookLine: s.hookLine,
      consentText: s.consentText,
      privacyUrl: s.privacyUrl,
      teamSizes: s.teamSizes,
      wall: { count: s.wallKeywords[day].length, labels: s.wallKeywords[day].map((_, i) => s.wallLabels[i] || `Panel ${i + 1}`) },
      grid: { count: s.gridWords[day].length, clues: s.gridClues[day] },
      maze: { count: s.mazeWords.length, blanks: s.mazeBlanks.map((b, i) => ({ text: b, letters: (s.mazeWords[i] || "").replace(/[^A-Za-z]/g, "").length })) },
    };
  });
}
