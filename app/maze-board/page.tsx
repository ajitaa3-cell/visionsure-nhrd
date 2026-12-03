"use client";

import { useEffect, useState } from "react";
import Wordmark from "@/components/Wordmark";
import QR from "@/components/QR";
import { useFitScale } from "@/components/useFitScale";

/**
 * The Word Maze panel as a full-screen web page, for a booth TV or tablet.
 * Same 13×13 maze as the printed panel (keep them in sync if the maze changes).
 */
const N = 13;
const LETTERS =
  "BFAMILYUTVSSSOIWYVLEPDPCSMHIGNELBRWOOPOFWHOYREIOFVEAWCVFIPONEGECRGAEBNCWRSIRTAASPVERLRVEIAINHINHYYALNSCDELFIFMENIRPLPNEYNHTRWPMSEEKSUEMKLNEDDSMDSDUGRBDOAMEOCHECKUPAGVRSL";
const W = 1080, H = 1620; // portrait 2:3, like the printed panel
const NAVY = "#13263A", TEAL = "#0B6E6E", GREY = "#4A5A6A";
const HEAD = "'Space Grotesk', Inter, system-ui, sans-serif";

export default function MazeBoard() {
  const scale = useFitScale(W, H);
  const [origin, setOrigin] = useState("");
  const [box, setBox] = useState({ w: 0, h: 0 });
  useEffect(() => {
    setOrigin(window.location.origin);
    const fit = () => setBox({ w: window.innerWidth, h: window.innerHeight });
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);

  const grid = 940;
  return (
    <div style={{ position: "fixed", inset: 0, background: "#FFFFFF", overflow: "hidden" }}>
      <div
        style={{
          position: "absolute", width: W, height: H, transform: `scale(${scale})`, transformOrigin: "top left",
          left: Math.max(0, (box.w - W * scale) / 2), top: Math.max(0, (box.h - H * scale) / 2),
          boxSizing: "border-box", padding: "64px 70px", display: "flex", flexDirection: "column", gap: 36,
          color: NAVY, fontFamily: "Inter, system-ui, sans-serif",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ fontSize: 28, fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase", color: TEAL }}>
            Blind spot maze · 8 words
          </div>
          <h1 style={{ margin: 0, fontFamily: HEAD, fontSize: 60, lineHeight: 1.05, fontWeight: 700 }}>
            8 vision benefits are hiding in this maze. How many can you find?
          </h1>
          <p style={{ margin: 0, fontSize: 30, color: GREY }}>Look across, down and diagonally.</p>
        </div>

        <div
          aria-label="Word maze, 13 by 13 letters"
          style={{
            width: grid, height: grid, alignSelf: "center", display: "grid",
            gridTemplateColumns: `repeat(${N}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${N}, minmax(0, 1fr))`,
            border: `3px solid ${NAVY}`, borderRadius: 24, padding: 14, boxSizing: "border-box",
          }}
        >
          {LETTERS.split("").map((ch, i) => (
            <span key={i} style={{ display: "flex", alignItems: "center", justifyContent: "center", fontFamily: HEAD, fontWeight: 700, fontSize: 46 }}>
              {ch}
            </span>
          ))}
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 40, marginTop: "auto" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <p style={{ margin: 0, fontFamily: HEAD, fontSize: 40, fontWeight: 700, lineHeight: 1.12 }}>
              Found all 8 benefits?<br />Scan to fill in the blanks.
            </p>
            <Wordmark size={34} />
          </div>
          {origin && (
            <div style={{ border: `4px solid ${NAVY}`, borderRadius: 18, padding: 8, background: "#fff" }}>
              <QR url={`${origin}/play?game=maze&src=screen`} size={210} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
