import "server-only";
import { query } from "./db";

export type GameId = "wall" | "grid" | "maze";
export type DayId = "day1" | "day2";

export interface Settings {
  /** "auto" picks the day from the date in India; otherwise forced. */
  activeDay: "auto" | DayId;
  /** Event dates in India time, used when activeDay is "auto". */
  dayDates: Record<DayId, string>;
  /** Wall game: one keyword per panel, per day. SECRET: never sent to the browser. */
  wallKeywords: Record<DayId, string[]>;
  /** Screen game: benefit words hidden in the grid. SECRET: only the TV screen gets them. */
  gridWords: Record<DayId, string[]>;
  /** One clue per grid word, same order. Shown to guests instead of the words. */
  gridClues: Record<DayId, string[]>;
  /** Word Maze (printed panel): the 8 words hidden in the maze. Same both days, because the maze is printed. SECRET. */
  mazeWords: string[];
  /** One fill-in-the-blank sentence per maze word, same order. Use ___ where the word goes. Shown to guests. */
  mazeBlanks: string[];
  /** One short label per wall panel, shown next to each keyword box. */
  wallLabels: string[];
  /** Problem words, visible to the naked eye, that vanish through the lens. */
  problemWords: string[];
  /** Secret bonus word. Wall: typed in the bonus box. Grid: hidden in some rounds. SECRET. */
  bonusWord: Record<DayId, string>;
  /** Grid screen: seconds per round, and a bonus word appears every N rounds. */
  roundSeconds: number;
  bonusEveryRounds: number;
  /** Screen colours (tune them with the real lens on /screen/calibrate). */
  colors: { hidden: string; decoys: string[]; noise: string[]; background: string };
  /** Prize rules. */
  luckyOdds: number; // 0.05 = 1 in 20 complete players
  caps: { premiumPerDay: number };
  hookLine: string;
  consentText: string;
  privacyUrl: string;
  teamSizes: string[];
  hotTeamSizes: string[];
}

export const DEFAULT_SETTINGS: Settings = {
  activeDay: "auto",
  dayDates: { day1: "2026-12-04", day2: "2026-12-05" },
  wallKeywords: {
    day1: ["SPECTACLES", "EVERY AGE", "CASHLESS", "AFFORDABLE"],
    day2: ["LENSES", "ALL AGES", "NO WAITING", "LOW COST"],
  },
  gridWords: {
    day1: ["CHECKUP", "SPECTACLES", "LENSES", "CASHLESS", "FAMILY", "PANINDIA"],
    day2: ["EYEWEAR", "CONTACTS", "SCREENING", "CASHLESS", "FAMILY", "NATIONWIDE"],
  },
  gridClues: {
    day1: [
      "Your yearly eye ___, covered (7)",
      "Glasses, the formal way (10)",
      "Spectacle or contact ___ (6)",
      "Pay nothing at the clinic counter (8)",
      "Cover that includes your loved ones (6)",
      "Partner clinics everywhere: ___ (3+5)",
    ],
    day2: [
      "Frames and lenses, together (7)",
      "Lenses that sit on the eye (8)",
      "A quick check for early problems (9)",
      "Pay nothing at the clinic counter (8)",
      "Cover that includes your loved ones (6)",
      "Clinics across the country (10)",
    ],
  },
  wallLabels: ["Panel 1", "Panel 2", "Panel 3", "Panel 4"],
  mazeWords: ["SPECTACLES", "CASHLESS", "EYEWEAR", "CHECKUP", "LENSES", "FAMILY", "COVER", "CLAIM"],
  mazeBlanks: [
    "Hospital cover rarely pays for ___. VisionSure does.",
    "No bills at the counter: VisionSure is ___ at partner stores and clinics.",
    "Frames, lenses and sunglasses all count as ___.",
    "Book a free eye ___ at home or in a store.",
    "Glasses need the right ___, and they're covered too.",
    "Vision benefits that can include your ___, not just you.",
    "One plan to ___ eye tests, glasses and eye surgery benefits.",
    "Use your benefit with one easy ___ in the Lenskart app.",
  ],
  problemWords: ["BLUR", "STRAIN", "COST", "HASSLE", "WAITING", "HEADACHE"],
  bonusWord: { day1: "VISIONSURE", day2: "CLEARVIEW" },
  roundSeconds: 90,
  bonusEveryRounds: 3,
  colors: {
    // Violet hidden letters among magentas and pinks: close to the naked eye, but only
    // the violet has a low red value, so only it turns dark through the red lens.
    hidden: "#5A35FF",
    decoys: ["#FF2BD6", "#FF4FA0", "#FF3B6B", "#FF5CF0", "#FF2E9A"],
    noise: ["#FF2BD6", "#FF4FA0", "#FF5CF0", "#FF3B6B"],
    background: "#FFFFFF",
  },
  luckyOdds: 0.05,
  caps: { premiumPerDay: 20 },
  hookLine: "6 benefits are hiding in this grid. Your eyes can't find them. The right lens can.",
  consentText:
    "I agree that VisionSure may contact me about vision benefits for my organisation, and that my first name and company may appear on the booth leaderboard. [LEGAL TO APPROVE]",
  privacyUrl: "https://visionsure.in/privacy",
  teamSizes: ["Under 100", "100–500", "500–2,000", "2,000+"],
  hotTeamSizes: ["500–2,000", "2,000+"],
};

export async function getSettings(): Promise<Settings> {
  const rows = await query<{ value: Partial<Settings> }>(`SELECT value FROM settings WHERE key = 'main'`);
  const stored = rows[0]?.value ?? {};
  return { ...DEFAULT_SETTINGS, ...stored } as Settings;
}

export async function saveSettings(next: Partial<Settings>): Promise<Settings> {
  const merged = { ...(await getSettings()), ...next };
  await query(
    `INSERT INTO settings (key, value, updated_at) VALUES ('main', $1::jsonb, now())
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
    [JSON.stringify(merged)]
  );
  return merged;
}

/** Today's date in India (YYYY-MM-DD). */
export function istDate(d = new Date()): string {
  return new Date(d.getTime() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
}

export function resolveDay(s: Settings): DayId {
  if (s.activeDay === "day1" || s.activeDay === "day2") return s.activeDay;
  return istDate() === s.dayDates.day2 ? "day2" : "day1";
}

/** Compare answers loosely: case, spaces, hyphens and punctuation don't matter. */
export function normalize(word: string): string {
  return (word || "").toUpperCase().replace(/[^A-Z0-9₹]/g, "");
}
