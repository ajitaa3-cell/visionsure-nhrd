"use client";

import { useEffect, useState } from "react";

interface Colors { hidden: string; decoys: string[]; noise: string[]; background: string }

/** Open on the booth TV and look through the red lens: decoys and noise should vanish, the hidden word should turn dark. */
export default function Calibrate() {
  const [colors, setColors] = useState<Colors | null>(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    const key = new URLSearchParams(window.location.search).get("key") || "";
    fetch(`/api/screen?key=${encodeURIComponent(key)}`).then(async (r) => {
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      setColors(d.colors);
    }).catch((e) => setErr(e.message));
  }, []);
  if (!colors) return <p style={{ padding: 40, fontSize: 22 }}>{err || "Loading…"}</p>;
  const big = { fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, fontSize: 96, lineHeight: 1 } as const;
  return (
    <main style={{ minHeight: "100vh", background: colors.background, padding: 48, display: "flex", flexDirection: "column", gap: 36, fontFamily: "Inter, sans-serif", color: "#13263A" }}>
      <div>
        <h1 style={{ fontSize: 40, margin: 0 }}>Lens calibration</h1>
        <p style={{ fontSize: 22, maxWidth: 1100 }}>
          Look through the red lens from 1.5 m away. The blue word must turn dark and easy to read. Every other colour must disappear into the background.
          If one doesn't, change it in Admin › Settings › Colours. Use reds, pinks, oranges or yellows whose first hex pair is FF.
        </p>
      </div>
      <section>
        <div style={{ fontSize: 18, fontWeight: 700 }}>Hidden colour {colors.hidden}: should turn DARK</div>
        <div style={{ ...big, color: colors.hidden }}>SPECTACLES</div>
      </section>
      <section style={{ display: "flex", flexWrap: "wrap", gap: 40 }}>
        {colors.decoys.map((c) => (
          <div key={c}>
            <div style={{ fontSize: 18, fontWeight: 700 }}>Decoy {c}: should VANISH</div>
            <div style={{ ...big, fontSize: 72, color: c }}>STRAIN</div>
          </div>
        ))}
      </section>
      <section style={{ display: "flex", flexWrap: "wrap", gap: 40 }}>
        {colors.noise.map((c) => (
          <div key={c}>
            <div style={{ fontSize: 18, fontWeight: 700 }}>Noise {c}: should VANISH</div>
            <div style={{ width: 320, height: 40, background: c, borderRadius: 20 }} />
          </div>
        ))}
      </section>
      <section style={{ position: "relative", width: 900, height: 200 }}>
        <div style={{ fontSize: 18, fontWeight: 700 }}>Mixed test: hidden word under decoys and noise</div>
        <div style={{ ...big, color: colors.hidden, position: "absolute", top: 50 }}>CASHLESS</div>
        <div style={{ ...big, color: colors.decoys[0], position: "absolute", top: 70, left: 40, opacity: 0.95 }}>HASSLE</div>
        <svg width="900" height="200" style={{ position: "absolute", inset: 0 }} aria-hidden="true">
          {Array.from({ length: 30 }, (_, i) => (
            <line key={i} x1={i * 30} y1={40 + (i % 5) * 30} x2={i * 30 + 80} y2={60 + ((i * 3) % 7) * 20} stroke={colors.noise[i % colors.noise.length]} strokeWidth="7" strokeLinecap="round" />
          ))}
        </svg>
      </section>
    </main>
  );
}
