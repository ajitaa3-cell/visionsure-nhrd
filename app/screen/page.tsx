"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Wordmark from "@/components/Wordmark";
import QR from "@/components/QR";
import { useFitScale } from "@/components/useFitScale";

interface Cell { ch: string; kind: "hidden" | "decoy"; tone: number }
interface ScreenData {
  round: number;
  msLeft: number;
  roundSeconds: number;
  level: number;
  size: number;
  cells: Cell[];
  hasBonus: boolean;
  colors: { hidden: string; decoys: string[]; noise: string[]; background: string };
  hookLine: string;
  clues: string[];
}
interface Board { name: string; company: string; seconds: number }

const LEVELS = ["Words run across", "Across and down", "Now with diagonals", "Expert: backwards too"];
const W = 1920, H = 1080, GRID_PX = 960;

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export default function ScreenPage() {
  const [key, setKey] = useState<string | null>(null);
  const [data, setData] = useState<ScreenData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [boards, setBoards] = useState<{ wall: Board[]; grid: Board[]; maze?: Board[] }>({ wall: [], grid: [] });
  const [endsAt, setEndsAt] = useState(0);
  const [now, setNow] = useState(Date.now());
  const scale = useFitScale(W, H);

  useEffect(() => {
    setKey(new URLSearchParams(window.location.search).get("key"));
  }, []);

  const load = useCallback(async () => {
    if (!key) return;
    try {
      const res = await fetch(`/api/screen?key=${encodeURIComponent(key)}`, { cache: "no-store" });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error);
      setData(d);
      setEndsAt(Date.now() + d.msLeft);
      setError(null);
    } catch (e: any) {
      setError(e.message || "Can't load the grid. Retrying…");
      setEndsAt(Date.now() + 5000);
    }
  }, [key]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (endsAt && now >= endsAt + 300) load();
  }, [now, endsAt, load]);

  useEffect(() => {
    const get = () => fetch("/api/leaderboard", { cache: "no-store" }).then((r) => r.json()).then((b) => b.wall && setBoards(b)).catch(() => {});
    get();
    const t = setInterval(get, 15_000);
    return () => clearInterval(t);
  }, []);

  const noise = useMemo(() => {
    if (!data) return [];
    const r = rng(data.round * 31 + 7);
    return Array.from({ length: 260 }, (_, i) => {
      const x = r() * GRID_PX, y = r() * GRID_PX, a = r() * Math.PI, len = 40 + r() * 140;
      return {
        i, x1: x, y1: y, x2: x + Math.cos(a) * len, y2: y + Math.sin(a) * len,
        w: 5 + r() * 9, c: data.colors.noise[Math.floor(r() * data.colors.noise.length)], g: i % 3,
      };
    });
  }, [data]);

  if (!key) return <Center>Open this page as <code>/screen?key=YOUR_SCREEN_KEY</code></Center>;
  if (!data) return <Center>{error || "Loading the grid…"}</Center>;

  const cell = GRID_PX / data.size;
  const secsLeft = Math.max(0, Math.ceil((endsAt - now) / 1000));
  const playUrl = `${window.location.origin}/play?game=grid&src=screen`;

  return (
    <div style={{ position: "fixed", inset: 0, background: "#fff", overflow: "hidden" }}>
      <style>{`
        @keyframes drift0 { 0%,100% { transform: translate(0,0) } 50% { transform: translate(14px,-10px) } }
        @keyframes drift1 { 0%,100% { transform: translate(0,0) } 50% { transform: translate(-12px,12px) } }
        @keyframes drift2 { 0%,100% { transform: translate(0,0) } 50% { transform: translate(10px,14px) } }
      `}</style>
      <div style={{ width: W, height: H, transform: `scale(${scale})`, transformOrigin: "top left", position: "absolute",
        left: (typeof window !== "undefined" ? (window.innerWidth - W * scale) / 2 : 0), top: (typeof window !== "undefined" ? (window.innerHeight - H * scale) / 2 : 0),
        background: data.colors.background, display: "flex", gap: 56, padding: "60px 72px", boxSizing: "border-box", fontFamily: "Inter, sans-serif", color: "#13263A" }}>

        {/* The grid */}
        <div style={{ position: "relative", width: GRID_PX, height: GRID_PX, flex: "0 0 auto" }} aria-label="Word search grid">
          <div style={{ display: "grid", gridTemplateColumns: `repeat(${data.size}, ${cell}px)`, gridAutoRows: `${cell}px` }}>
            {data.cells.map((c, i) => (
              <div key={i} style={{ display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "'Space Grotesk', Inter, sans-serif",
                fontWeight: 600, fontSize: cell * 0.6, color: c.kind === "hidden" ? data.colors.hidden : data.colors.decoys[c.tone % data.colors.decoys.length] }}>
                {c.ch}
              </div>
            ))}
          </div>
          <svg width={GRID_PX} height={GRID_PX} style={{ position: "absolute", inset: 0, pointerEvents: "none" }} aria-hidden="true">
            {[0, 1, 2].map((g) => (
              <g key={g} style={{ animation: `drift${g} ${6 + g * 2}s ease-in-out infinite` }}>
                {noise.filter((n) => n.g === g).map((n) => (
                  <line key={n.i} x1={n.x1} y1={n.y1} x2={n.x2} y2={n.y2} stroke={n.c} strokeWidth={n.w} strokeLinecap="round" opacity={0.9} />
                ))}
              </g>
            ))}
          </svg>
        </div>

        {/* Side panel */}
        <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 18, minWidth: 0 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <Wordmark size={44} />
            <span style={{ fontSize: 22, fontWeight: 700, letterSpacing: "0.12em", color: "#0B6E6E" }}>THE INVISIBLE WORD SEARCH</span>
          </div>
          <h1 style={{ fontFamily: "'Space Grotesk', sans-serif", fontSize: 42, lineHeight: 1.1, margin: 0 }}>{data.hookLine}</h1>

          <div style={{ display: "flex", gap: 24, alignItems: "stretch" }}>
            <div style={{ flex: 1, background: "#13263A", color: "#fff", borderRadius: 18, padding: "18px 22px" }}>
              <div style={{ fontSize: 20, opacity: 0.8 }}>New grid in</div>
              <div style={{ fontFamily: "'Space Grotesk', sans-serif", fontSize: 56, fontWeight: 700, lineHeight: 1, fontVariantNumeric: "tabular-nums" }}>
                {Math.floor(secsLeft / 60)}:{String(secsLeft % 60).padStart(2, "0")}
              </div>
              <div style={{ fontSize: 20, marginTop: 6 }}>Round {data.round % 1000} · {LEVELS[data.level]}</div>
            </div>
            {data.hasBonus && (
              <div style={{ flex: 1, background: "#E8772E", color: "#fff", borderRadius: 18, padding: "18px 22px", display: "flex", flexDirection: "column", justifyContent: "center" }}>
                <div style={{ fontFamily: "'Space Grotesk', sans-serif", fontSize: 34, fontWeight: 700, lineHeight: 1.1 }}>A secret word is hiding in this round</div>
                <div style={{ fontSize: 20, marginTop: 6 }}>Find it to win a premium prize</div>
              </div>
            )}
          </div>

          <div style={{ display: "flex", gap: 28, flex: 1, minHeight: 0 }}>
            <div style={{ flex: 1.6, display: "flex", flexDirection: "column", gap: 8 }}>
              <div style={{ fontSize: 20, fontWeight: 700, letterSpacing: "0.1em", color: "#0B6E6E" }}>FIND THESE BENEFITS</div>
              {data.clues.map((c, i) => (
                <div key={i} style={{ display: "flex", gap: 12, fontSize: 22, lineHeight: 1.3 }}>
                  <b style={{ width: 30, flex: "0 0 auto" }}>{i + 1}</b><span>{c}</span>
                </div>
              ))}
            </div>
            <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 10 }}>
              <div style={{ fontSize: 20, fontWeight: 700, letterSpacing: "0.1em", color: "#0B6E6E" }}>FASTEST TODAY</div>
              {boards.grid.slice(0, 5).map((b, i) => (
                <div key={i} style={{ display: "flex", justifyContent: "space-between", fontSize: 20, borderBottom: "2px solid #E3EBED", paddingBottom: 6 }}>
                  <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}><b>{i + 1}.</b> {b.name} · {b.company}</span>
                  <b style={{ fontVariantNumeric: "tabular-nums" }}>{b.seconds.toFixed(1)}s</b>
                </div>
              ))}
              {!boards.grid.length && <div style={{ fontSize: 22, color: "#4A5A6A" }}>Be the first on the board!</div>}
            </div>
          </div>

          <div style={{ display: "flex", gap: 24, alignItems: "center", background: "#EEF6F5", borderRadius: 18, padding: 18 }}>
            <QR url={playUrl} size={140} />
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <div style={{ fontFamily: "'Space Grotesk', sans-serif", fontSize: 32, fontWeight: 700 }}>Scan to play</div>
              <div style={{ fontSize: 21 }}>Grab a red lens · Find all 6 · Win a VisionSure handkerchief</div>
            </div>
          </div>
        </div>
      </div>
      {error && <div style={{ position: "fixed", bottom: 10, left: 10, fontSize: 14, color: "#B42318" }}>{error}</div>}
    </div>
  );
}

function Center({ children }: { children: React.ReactNode }) {
  return <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22, padding: 24, textAlign: "center" }}>{children}</div>;
}
