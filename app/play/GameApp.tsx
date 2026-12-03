"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Wordmark from "@/components/Wordmark";

type Game = "wall" | "grid" | "maze";
interface Config {
  day: string;
  hookLine: string;
  consentText: string;
  privacyUrl: string;
  teamSizes: string[];
  wall: { count: number; labels: string[] };
  grid: { count: number; clues: string[] };
  maze: { count: number; blanks: { text: string; letters: number }[] };
}
interface Result {
  correct: string[];
  correctCount: number;
  totalCount: number;
  durationMs: number;
  prize: "handkerchief" | "card";
  lucky: "instant" | "bonus" | null;
  voucherCode: string | null;
  bonusFound: boolean;
  name: string;
}

const GAME_INFO: Record<Game, { title: string; where: string; pitch: string }> = {
  wall: {
    title: "Find Your Blind Spots",
    where: "The wall panels",
    pitch: "Each panel shows a myth. Look through your red lens to find the truth and its keyword.",
  },
  grid: {
    title: "The Invisible Word Search",
    where: "The big screen",
    pitch: "Benefits are hiding in the grid. Your eyes can't find them. The red lens can.",
  },
  maze: {
    title: "The Word Maze",
    where: "The maze panel",
    pitch: "8 vision benefits are hiding in the maze. Find them to fill in the blanks.",
  },
};

async function api<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(path, {
    method: body ? "POST" : "GET",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Something went wrong. Please try again.");
  return data as T;
}

function clock(ms: number) {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export default function GameApp({ initialGame, kiosk, source }: { initialGame: Game | null; kiosk: boolean; source: string }) {
  const [config, setConfig] = useState<Config | null>(null);
  const [game, setGame] = useState<Game | null>(initialGame);
  const [step, setStep] = useState<"choose" | "register" | "play" | "result">(initialGame ? "register" : "choose");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [startClient, setStartClient] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [answers, setAnswers] = useState<string[]>([]);
  const [bonus, setBonus] = useState("");
  const [showBonus, setShowBonus] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [eyeCamp, setEyeCamp] = useState<"idle" | "sending" | "done">("idle");
  const [form, setForm] = useState({ name: "", company: "", role: "", email: "", phone: "", teamSize: "", consent: false });
  const topRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api<Config>("/api/config").then(setConfig).catch((e) => setError(e.message));
    // On personal phones, remember details so the second game is one tap. Never on shared kiosks.
    if (!kiosk) {
      try {
        const saved = localStorage.getItem("vs_player");
        if (saved) setForm((f) => ({ ...f, ...JSON.parse(saved), consent: false }));
      } catch {}
    }
  }, [kiosk]);

  useEffect(() => {
    if (step !== "play") return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [step]);

  useEffect(() => {
    topRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [step]);

  const reset = useCallback(() => {
    setStep(initialGame ? "register" : "choose");
    setGame(initialGame);
    setPlayerId(null);
    setAnswers([]);
    setBonus("");
    setShowBonus(false);
    setResult(null);
    setEyeCamp("idle");
    setError(null);
    setForm({ name: "", company: "", role: "", email: "", phone: "", teamSize: "", consent: false });
  }, [initialGame]);

  // Shared booth tablets reset themselves after a result.
  useEffect(() => {
    if (!kiosk || step !== "result") return;
    const t = setTimeout(reset, 90_000);
    return () => clearTimeout(t);
  }, [kiosk, step, reset]);

  const count = game && config ? config[game].count : 0;

  async function start(e: React.FormEvent) {
    e.preventDefault();
    if (!game) return;
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ playerId: string; count: number }>("/api/start", { ...form, game, source });
      setPlayerId(r.playerId);
      if (!kiosk) {
        try {
          const { consent, ...rest } = form;
          localStorage.setItem("vs_player", JSON.stringify(rest));
        } catch {}
      }
      setAnswers(Array(r.count).fill(""));
      setStartClient(Date.now());
      setNow(Date.now());
      setStep("play");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function finish(e: React.FormEvent) {
    e.preventDefault();
    if (!playerId) return;
    const filled = answers.filter((a) => a.trim()).length;
    if (filled < count && !confirm(`You've filled ${filled} of ${count}. Submit anyway? You only get one go at this game today.`)) return;
    setBusy(true);
    setError(null);
    try {
      const r = await api<Result>("/api/finish", { playerId, answers, bonus: bonus || undefined });
      setResult(r);
      setStep("result");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function bookEyeCamp() {
    if (!playerId) return;
    setEyeCamp("sending");
    try {
      await api("/api/eye-camp", { playerId });
      setEyeCamp("done");
    } catch (err: any) {
      setError(err.message);
      setEyeCamp("idle");
    }
  }

  const site = typeof window !== "undefined" ? window.location.origin : "";
  const shareText = result
    ? `I found ${result.correctCount} of ${result.totalCount} hidden blind spots in ${clock(result.durationMs)} at the VisionSure booth at #NHRD2026. Can you beat it?`
    : "";

  return (
    <main className="wrap" ref={topRef}>
      <div className="brandbar">
        <Wordmark size={26} />
        <span className="tag">NHRD 2026</span>
      </div>

      {error && <div className="error" role="alert" style={{ marginBottom: 14 }}>{error}</div>}

      {step === "choose" && (
        <div className="stack">
          <h1 style={{ fontSize: 32 }}>Can you find what's hiding?</h1>
          <p className="muted">Pick a game. Each takes about 2 minutes. Grab a red lens from the booth first.</p>
          <div className="choice">
            {(["wall", "grid", "maze"] as Game[]).map((g) => (
              <a key={g} href={`?game=${g}${kiosk ? "&kiosk=1" : ""}`} onClick={(e) => { e.preventDefault(); setGame(g); setStep("register"); }}>
                <span className="tag">{GAME_INFO[g].where}</span>
                <strong>{GAME_INFO[g].title}</strong>
                <span className="muted small">{GAME_INFO[g].pitch}</span>
              </a>
            ))}
          </div>
        </div>
      )}

      {step === "register" && game && (
        <form className="card" onSubmit={start}>
          <span className="tag">{GAME_INFO[game].where}</span>
          <h1 style={{ fontSize: 28 }}>{GAME_INFO[game].title}</h1>
          <p className="muted" style={{ margin: 0 }}>{GAME_INFO[game].pitch} Tell us who you are, then tap Start. The clock starts when you do.</p>
          <label>Full name<input type="text" required autoComplete="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
          <label>Company<input type="text" required autoComplete="organization" value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} /></label>
          <label>Role<input type="text" autoComplete="organization-title" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} /></label>
          <label>Work email<input type="email" required autoComplete="email" inputMode="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            <span className="clue">Prizes are sent to this address.</span></label>
          <label>Mobile<input type="tel" autoComplete="tel" inputMode="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></label>
          <label>How many employees in your organisation?
            <select required value={form.teamSize} onChange={(e) => setForm({ ...form, teamSize: e.target.value })}>
              <option value="" disabled>Choose one</option>
              {config?.teamSizes.map((t) => <option key={t}>{t}</option>)}
            </select>
          </label>
          <label className="check">
            <input type="checkbox" required checked={form.consent} onChange={(e) => setForm({ ...form, consent: e.target.checked })} />
            <span>{config?.consentText} <a href={config?.privacyUrl} target="_blank" rel="noreferrer">Privacy policy</a></span>
          </label>
          <button className="btn block" disabled={busy || !config}>{busy ? "Starting…" : "Start the clock"}</button>
          {!initialGame && <button type="button" className="btn secondary block" onClick={() => setStep("choose")}>Back to games</button>}
        </form>
      )}

      {step === "play" && game && config && (
        <form className="card" onSubmit={finish}>
          <div className="row between">
            <span className="tag">{GAME_INFO[game].title}</span>
            <span className="timer" aria-live="off">{clock(now - startClient)}</span>
          </div>
          <p className="muted" style={{ margin: 0 }}>
            {game === "wall"
              ? "Look at each panel through your red lens. Type the keyword you see on each one."
              : game === "maze"
              ? "Each sentence is missing one word. All 8 are hidden in the maze on the panel, running across, down and diagonally."
              : "Look at the screen through your red lens. Use the clues to find each hidden word, and type it here. The grid reshuffles every round, but the words stay the same."}
          </p>
          {game === "maze" && answers.map((a, i) => {
            const b = config.maze.blanks[i];
            const [before, after] = (b?.text || "___").split("___");
            return (
              <div className="blank" key={i}>
                <span className="num">{i + 1}</span>
                <label className="blank-text">
                  <span>
                    {before}
                    <input type="text" className="blank-input" autoCapitalize="characters" autoComplete="off" spellCheck={false}
                      aria-label={`Blank ${i + 1}: ${b?.letters ?? ""} letters`} placeholder={"_".repeat(b?.letters || 5)}
                      maxLength={(b?.letters || 12) + 4} size={Math.max(6, (b?.letters || 6) + 1)}
                      value={a} onChange={(e) => setAnswers(answers.map((x, j) => (j === i ? e.target.value : x)))} />
                    {after}
                  </span>
                  <span className="clue">{b?.letters} letters</span>
                </label>
              </div>
            );
          })}
          {game !== "maze" && answers.map((a, i) => (
            <div className="answer" key={i}>
              <span className="num">{i + 1}</span>
              <label style={{ gap: 4 }}>
                <span className="clue">{game === "wall" ? config.wall.labels[i] : config.grid.clues[i]}</span>
                <input type="text" autoCapitalize="characters" autoComplete="off" spellCheck={false} aria-label={`Answer ${i + 1}`}
                  value={a} onChange={(e) => setAnswers(answers.map((x, j) => (j === i ? e.target.value : x)))} />
              </label>
            </div>
          ))}
          {game !== "maze" && (!showBonus ? (
            <button type="button" className="btn secondary" onClick={() => setShowBonus(true)}>Found a secret word?</button>
          ) : (
            <label>Secret word
              <input type="text" autoCapitalize="characters" autoComplete="off" value={bonus} onChange={(e) => setBonus(e.target.value)} />
              <span className="clue">{game === "wall" ? "It's hiding somewhere unexpected at the booth." : "It only appears in some rounds, running diagonally."}</span>
            </label>
          ))}
          <button className="btn block orange" disabled={busy}>{busy ? "Checking…" : "Submit my answers"}</button>
        </form>
      )}

      {step === "result" && result && (
        <div className="stack">
          <div className="card result-hero">
            <span className="pill">{result.correctCount === result.totalCount ? "All found!" : "Nice try"}</span>
            <div className="score">{result.correctCount}/{result.totalCount}</div>
            <span className="muted">found in {clock(result.durationMs)}</span>
          </div>

          {result.lucky && (
            <div className="prize win reveal" role="status">
              <span className="tag" style={{ color: "#9A4A10" }}>{result.lucky === "bonus" ? "Secret word found" : "Instant win"}</span>
              <h2 style={{ fontSize: 24 }}>You won a premium prize!</h2>
              {result.voucherCode ? (
                <>
                  <span className="muted small">Your voucher code (also sent to your email):</span>
                  <span className="voucher">{result.voucherCode}</span>
                </>
              ) : (
                <span className="small">We'll email your voucher within 2 working days.</span>
              )}
            </div>
          )}

          <div className="prize">
            {result.prize === "handkerchief" ? (
              <>
                <strong>Collect your VisionSure handkerchief</strong>
                <span className="small">Take one from the "Found them all" bin at the booth. It cleans your glasses too.</span>
              </>
            ) : (
              <>
                <strong>Keep your red lens as a souvenir</strong>
                <span className="small">Find them all in the other game to win a VisionSure handkerchief.</span>
              </>
            )}
            <span className="small muted">You're also in today's grand prize draw: a free eye camp for your office.</span>
          </div>

          <div className="card">
            <h2 style={{ fontSize: 22 }}>Your employees have blind spots too.</h2>
            <p className="muted" style={{ margin: 0 }}>Screens strain eyes at every age. VisionSure covers eye check-ups and eyewear for your whole team.</p>
            {eyeCamp === "done" ? (
              <div className="success">Done. Our team will call you within 24 hours to plan your free eye camp.</div>
            ) : (
              <button className="btn block" onClick={bookEyeCamp} disabled={eyeCamp === "sending"}>
                {eyeCamp === "sending" ? "Sending…" : "Book a free eye camp for my office"}
              </button>
            )}
          </div>

          <div className="row" style={{ flexWrap: "wrap" }}>
            <a className="btn secondary" style={{ flex: 1 }} target="_blank" rel="noreferrer"
              href={`https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(shareText + " " + site + "/play")}`}>
              Share on LinkedIn
            </a>
            {kiosk ? (
              <button className="btn secondary" style={{ flex: 1 }} onClick={reset}>Next player</button>
            ) : (
              <a className="btn secondary" style={{ flex: 1 }} href="/play">
                Play another game
              </a>
            )}
          </div>
          {kiosk && <p className="small muted" style={{ textAlign: "center" }}>This screen resets for the next player in 90 seconds.</p>}
        </div>
      )}
    </main>
  );
}
