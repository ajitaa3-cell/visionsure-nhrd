"use client";

import { useEffect, useState } from "react";
import Wordmark from "@/components/Wordmark";
import QR from "@/components/QR";
import { useFitScale } from "@/components/useFitScale";

interface Board { name: string; company: string; seconds: number }

/** Full-screen leaderboard for a second booth TV (or the wall-game TV). */
export default function LeaderboardPage() {
  const [boards, setBoards] = useState<{ wall: Board[]; grid: Board[]; maze: Board[] }>({ wall: [], grid: [], maze: [] });
  const [origin, setOrigin] = useState("");
  const scale = useFitScale(1920, 1080);
  useEffect(() => {
    setOrigin(window.location.origin);
    const get = () => fetch("/api/leaderboard", { cache: "no-store" }).then((r) => r.json()).then((b) => b.wall && setBoards(b)).catch(() => {});
    get();
    const t = setInterval(get, 10_000);
    return () => clearInterval(t);
  }, []);

  const col = (title: string, rows: Board[]) => (
    <div style={{ flex: 1, background: "#fff", borderRadius: 24, padding: 36, display: "flex", flexDirection: "column", gap: 14 }}>
      <div style={{ fontFamily: "'Space Grotesk', sans-serif", fontSize: 40, fontWeight: 700 }}>{title}</div>
      {rows.slice(0, 10).map((b, i) => (
        <div key={i} style={{ display: "flex", justifyContent: "space-between", gap: 16, fontSize: 26, borderBottom: "2px solid #E3EBED", paddingBottom: 10 }}>
          <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}><b style={{ color: i < 3 ? "#E8772E" : "#13263A" }}>{i + 1}.</b> {b.name} · {b.company}</span>
          <b style={{ fontVariantNumeric: "tabular-nums" }}>{b.seconds.toFixed(1)}s</b>
        </div>
      ))}
      {!rows.length && <div style={{ fontSize: 28, color: "#4A5A6A" }}>No finishers yet. Be the first!</div>}
    </div>
  );

  return (
    <div style={{ position: "fixed", inset: 0, background: "#13263A", overflow: "hidden" }}>
      <div style={{ width: 1920, height: 1080, transform: `scale(${scale})`, transformOrigin: "top left", padding: 64, boxSizing: "border-box", display: "flex", flexDirection: "column", gap: 36, color: "#13263A", fontFamily: "Inter, sans-serif" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", color: "#fff" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <Wordmark size={44} color="#FFFFFF" />
            <div style={{ fontFamily: "'Space Grotesk', sans-serif", fontSize: 64, fontWeight: 700 }}>Fastest blind-spot finders today</div>
          </div>
          {origin && <QR url={`${origin}/play`} size={170} />}
        </div>
        <div style={{ display: "flex", gap: 36, flex: 1 }}>
          {col("Find Your Blind Spots · wall", boards.wall)}
          {col("Invisible Word Search · screen", boards.grid)}
          {col("The Word Maze · panel", boards.maze || [])}
        </div>
      </div>
    </div>
  );
}
