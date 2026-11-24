/**
 * Word-search grid generator for the booth screen. Pure and deterministic:
 * the same round number always gives the same grid, so every screen agrees.
 *
 * Cell kinds:
 *  - "hidden": letters of benefit words + some filler, drawn in the hidden (blue) colour.
 *              They turn dark through the red lens.
 *  - "decoy":  problem words + filler, drawn in reds/pinks/oranges. They vanish through the lens.
 */

export type CellKind = "hidden" | "decoy";
export interface Cell {
  ch: string;
  kind: CellKind;
  tone: number; // which decoy colour to use
}
export interface GridResult {
  size: number;
  cells: Cell[]; // row-major
  hasBonus: boolean;
  placed: { word: string; kind: CellKind; r: number; c: number; dr: number; dc: number }[];
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const LETTERS = "ABCDEFGHIJKLMNOPRSTUVWY";

/** Directions get harder as rounds go on (cycle of 4 levels). */
function directionsFor(level: number): [number, number][] {
  const across: [number, number][] = [[0, 1]];
  const down: [number, number][] = [[1, 0]];
  const diag: [number, number][] = [[1, 1], [-1, 1]];
  const reverse: [number, number][] = [[0, -1], [-1, 0]];
  if (level === 0) return across;
  if (level === 1) return [...across, ...down];
  if (level === 2) return [...across, ...down, ...diag];
  return [...across, ...down, ...diag, ...reverse];
}

export function clean(word: string): string {
  return word.toUpperCase().replace(/[^A-Z]/g, "");
}

export function buildGrid(opts: {
  round: number;
  hiddenWords: string[];
  problemWords: string[];
  bonusWord?: string;
  bonusEveryRounds?: number;
  size?: number;
  decoyTones?: number;
}): GridResult {
  const size = opts.size ?? 12;
  const tones = Math.max(1, opts.decoyTones ?? 5);
  const level = opts.round % 4;
  const hasBonus = !!opts.bonusWord && (opts.bonusEveryRounds ?? 3) > 0 && opts.round % (opts.bonusEveryRounds ?? 3) === 0;

  for (let attempt = 0; attempt < 400; attempt++) {
    const rnd = mulberry32(opts.round * 7919 + attempt * 104729 + 17);
    const grid: (Cell | null)[] = Array(size * size).fill(null);
    const placed: GridResult["placed"] = [];
    const dirs = directionsFor(level);

    const place = (word: string, kind: CellKind, allowedDirs: [number, number][]): boolean => {
      const w = clean(word);
      if (!w || w.length > size) return false;
      for (let tries = 0; tries < 300; tries++) {
        const [dr, dc] = allowedDirs[Math.floor(rnd() * allowedDirs.length)];
        const r = Math.floor(rnd() * size);
        const c = Math.floor(rnd() * size);
        const er = r + dr * (w.length - 1);
        const ec = c + dc * (w.length - 1);
        if (er < 0 || er >= size || ec < 0 || ec >= size) continue;
        let ok = true;
        for (let i = 0; i < w.length; i++) {
          const cell = grid[(r + dr * i) * size + (c + dc * i)];
          // Cells may be shared only by the same kind with the same letter.
          if (cell && !(cell.kind === kind && cell.ch === w[i])) { ok = false; break; }
        }
        if (!ok) continue;
        const tone = Math.floor(rnd() * tones);
        for (let i = 0; i < w.length; i++) {
          grid[(r + dr * i) * size + (c + dc * i)] = { ch: w[i], kind, tone: kind === "decoy" ? Math.floor(rnd() * tones) : tone };
        }
        placed.push({ word: w, kind, r, c, dr, dc });
        return true;
      }
      return false;
    };

    // Longest words first.
    const hidden = [...opts.hiddenWords].map(clean).filter(Boolean).sort((a, b) => b.length - a.length);
    let ok = true;
    if (hasBonus && opts.bonusWord) ok = place(opts.bonusWord, "hidden", [[1, 1], [-1, 1]]);
    for (const w of hidden) if (ok) ok = place(w, "hidden", dirs);
    for (const w of opts.problemWords.map(clean).filter(Boolean)) if (ok) ok = place(w, "decoy", dirs);
    if (!ok) continue;

    // Fill the rest: about 1 in 4 filler cells are hidden-colour so the lens view is still a search.
    for (let i = 0; i < grid.length; i++) {
      if (!grid[i]) {
        const kind: CellKind = rnd() < 0.25 ? "hidden" : "decoy";
        grid[i] = { ch: LETTERS[Math.floor(rnd() * LETTERS.length)], kind, tone: Math.floor(rnd() * tones) };
      }
    }
    return { size, cells: grid as Cell[], hasBonus, placed };
  }
  throw new Error("Could not build a grid: words too long or too many for the grid size.");
}

export function currentRound(roundSeconds: number, now = Date.now()) {
  const ms = Math.max(10, roundSeconds) * 1000;
  const round = Math.floor(now / ms);
  const msLeft = ms - (now % ms);
  return { round, msLeft };
}
