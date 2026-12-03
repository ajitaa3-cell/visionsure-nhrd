"use client";

import { useCallback, useEffect, useState } from "react";
import Wordmark from "@/components/Wordmark";

type Tab = "overview" | "leads" | "settings" | "vouchers";

async function call<T = any>(path: string, method = "GET", body?: unknown): Promise<T> {
  const res = await fetch(path, { method, headers: body ? { "Content-Type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined, cache: "no-store" });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || "Request failed"), { status: res.status });
  return data;
}

const lines = (s: string) => s.split("\n").map((x) => x.trim()).filter(Boolean);
const list = (s: string) => s.split(/[,\n]/).map((x) => x.trim()).filter(Boolean);
const semi = (s: string) => s.split(/[;\n]/).map((x) => x.trim()).filter(Boolean);

export default function AdminPage() {
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [pw, setPw] = useState("");
  const [tab, setTab] = useState<Tab>("overview");
  const [day, setDay] = useState<string>("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const [overview, setOverview] = useState<any>(null);
  const [players, setPlayers] = useState<any[]>([]);
  const [hotOnly, setHotOnly] = useState(false);
  const [settings, setSettings] = useState<any>(null);
  const [codes, setCodes] = useState("");

  const loadOverview = useCallback(async () => {
    try {
      const d = await call(`/api/admin/stats${day ? `?day=${day}` : ""}`);
      setOverview(d);
      if (!day) setDay(d.day);
      setAuthed(true);
    } catch (e: any) {
      if (e.status === 401) setAuthed(false);
      else setMsg({ ok: false, text: e.message });
    }
  }, [day]);

  useEffect(() => { loadOverview(); }, [loadOverview]);
  useEffect(() => {
    if (!authed) return;
    const t = setInterval(loadOverview, 20_000);
    return () => clearInterval(t);
  }, [authed, loadOverview]);

  useEffect(() => {
    if (!authed) return;
    if (tab === "leads") call(`/api/admin/players?day=${day}${hotOnly ? "&hot=1" : ""}`).then((d) => setPlayers(d.players)).catch((e) => setMsg({ ok: false, text: e.message }));
    if (tab === "settings" && !settings) call(`/api/admin/settings`).then((d) => setSettings(toForm(d.settings))).catch((e) => setMsg({ ok: false, text: e.message }));
  }, [authed, tab, day, hotOnly, settings]);

  async function login(e: React.FormEvent) {
    e.preventDefault();
    try {
      await call("/api/admin/login", "POST", { password: pw });
      setPw("");
      setAuthed(true);
      loadOverview();
    } catch (e: any) {
      setMsg({ ok: false, text: e.message });
    }
  }

  async function draw() {
    if (!confirm(`Draw the grand prize winner for ${day}? The winner will be emailed.`)) return;
    try {
      const d = await call("/api/admin/grand-draw", "POST", { day });
      setMsg({ ok: true, text: `Winner: ${d.winner.name} (${d.winner.company}), ${d.winner.email}. Drawn from ${d.eligible} eligible players.` });
      loadOverview();
    } catch (e: any) {
      setMsg({ ok: false, text: e.message });
    }
  }

  async function saveSettings(e: React.FormEvent) {
    e.preventDefault();
    try {
      await call("/api/admin/settings", "PUT", fromForm(settings));
      setMsg({ ok: true, text: "Settings saved. Game pages and screens pick them up on their next refresh." });
    } catch (e: any) {
      setMsg({ ok: false, text: e.message });
    }
  }

  async function addCodes(e: React.FormEvent) {
    e.preventDefault();
    try {
      const d = await call("/api/admin/vouchers", "POST", { codes });
      setCodes("");
      setMsg({ ok: true, text: `Added ${d.added} codes${d.skipped ? `, skipped ${d.skipped} duplicates` : ""}.` });
      loadOverview();
    } catch (e: any) {
      setMsg({ ok: false, text: e.message });
    }
  }

  if (authed === null) return <main className="admin">Loading…</main>;
  if (!authed) {
    return (
      <main className="wrap">
        <div className="brandbar"><Wordmark size={26} /><span className="tag">Admin</span></div>
        <form className="card" onSubmit={login}>
          <h1 style={{ fontSize: 26 }}>Booth admin</h1>
          {msg && !msg.ok && <div className="error">{msg.text}</div>}
          <label>Password<input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoFocus /></label>
          <button className="btn block">Log in</button>
        </form>
      </main>
    );
  }

  const st = overview?.stats;
  return (
    <main className="admin stack">
      <div className="row between" style={{ flexWrap: "wrap", gap: 12 }}>
        <div className="row"><Wordmark size={26} /><span className="tag">NHRD booth admin</span></div>
        <div className="row">
          <select value={day} onChange={(e) => setDay(e.target.value)} style={{ width: "auto", minHeight: 40 }} aria-label="Event day">
            <option value="day1">Day 1 (4 Dec)</option>
            <option value="day2">Day 2 (5 Dec)</option>
          </select>
          <button className="btn secondary" style={{ minHeight: 40 }} onClick={async () => { await call("/api/admin/logout", "POST"); setAuthed(false); }}>Log out</button>
        </div>
      </div>
      <div className="tabs" role="group" aria-label="Sections">
        {(["overview", "leads", "settings", "vouchers"] as Tab[]).map((t) => (
          <button key={t} aria-pressed={tab === t} onClick={() => { setTab(t); setMsg(null); }}>{t[0].toUpperCase() + t.slice(1)}</button>
        ))}
      </div>
      {msg && <div className={msg.ok ? "success" : "error"}>{msg.text}</div>}

      {tab === "overview" && st && (
        <>
          <div className="kpis">
            <div className="kpi">Registered<b>{st.registered}</b></div>
            <div className="kpi">Finished<b>{st.finished}</b></div>
            <div className="kpi">Found them all<b>{st.complete}</b><span className="small muted">handkerchiefs out</span></div>
            <div className="kpi">Hot leads<b>{st.hot}</b></div>
            <div className="kpi">Eye camp requests<b>{st.eye_camp}</b></div>
            <div className="kpi">Premium prizes<b>{st.premium} / {overview.caps.premiumPerDay}</b></div>
            <div className="kpi">Vouchers left<b>{st.vouchersFree} / {st.vouchersTotal}</b></div>
            <div className="kpi">Wall · Screen · Maze<b>{st.wall} · {st.grid} · {st.maze}</b></div>
            <div className="kpi">Unique leads (all days)<b>{st.unique_leads_all_days}</b></div>
          </div>
          <div className="grid2">
            {(["wall", "grid", "maze"] as const).map((g) => (
              <div className="card" key={g}>
                <h2 style={{ fontSize: 20 }}>{g === "wall" ? "Wall game" : g === "maze" ? "Word Maze" : "Screen game"}: fastest today</h2>
                <table><tbody>
                  {overview.leaderboard[g].map((b: any, i: number) => (
                    <tr key={i}><td>{i + 1}</td><td>{b.name}</td><td>{b.company}</td><td className="num">{b.seconds.toFixed(1)}s</td></tr>
                  ))}
                </tbody></table>
                {!overview.leaderboard[g].length && <span className="muted small">No finishers yet.</span>}
              </div>
            ))}
          </div>
          <div className="card">
            <h2 style={{ fontSize: 20 }}>Grand prize draw</h2>
            <p className="muted small" style={{ margin: 0 }}>Picks one person at random from everyone who finished a game on the selected day (past winners excluded) and emails them.</p>
            <button className="btn orange" onClick={draw} style={{ alignSelf: "flex-start" }}>Draw the winner for {day}</button>
          </div>
          <div className="card small">
            <strong>Booth links</strong>
            <span>Phones (QR): <code>/play</code> · Wall only: <code>/play?game=wall</code> · Screen only: <code>/play?game=grid</code></span>
            <span>Booth tablets: <code>/play?kiosk=1</code> · TV grid: <code>/screen?key=SCREEN_KEY</code> · Lens test: <code>/screen/calibrate?key=SCREEN_KEY</code> · Leaderboard TV: <code>/leaderboard</code></span>
          </div>
        </>
      )}

      {tab === "leads" && (
        <>
          <div className="row" style={{ flexWrap: "wrap" }}>
            <label className="check" style={{ alignItems: "center" }}><input type="checkbox" checked={hotOnly} onChange={(e) => setHotOnly(e.target.checked)} />Hot leads only</label>
            <a className="btn" style={{ minHeight: 40 }} href={`/api/admin/export-xlsx?day=${day}${hotOnly ? "&hot=1" : ""}`}>Download Excel ({day})</a>
            <a className="btn" style={{ minHeight: 40 }} href="/api/admin/export-xlsx">Download Excel (all days)</a>
            <a className="btn secondary" style={{ minHeight: 40 }} href={`/api/admin/export-xlsx?game=maze`}>Word Maze only (Excel)</a>
            <a className="btn secondary" style={{ minHeight: 40 }} href={`/api/admin/export?day=${day}${hotOnly ? "&hot=1" : ""}`}>CSV</a>
          </div>
          <div className="tablebox">
            <table>
              <thead><tr><th>Time</th><th>Game</th><th>Name</th><th>Company</th><th>Role</th><th>Email</th><th>Mobile</th><th>Team</th><th>Score</th><th>Secs</th><th>Prize</th><th>Hot</th><th>Eye camp</th></tr></thead>
              <tbody>
                {players.map((p) => (
                  <tr key={p.id}>
                    <td>{new Date(p.created_at).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit" })}</td>
                    <td>{p.game}</td><td>{p.name}</td><td>{p.company}</td><td>{p.role}</td><td>{p.email}</td><td>{p.phone}</td><td>{p.team_size}</td>
                    <td className="num">{p.correct_count ?? "–"}/{p.total_count}</td>
                    <td className="num">{p.duration_ms ? (p.duration_ms / 1000).toFixed(1) : "–"}</td>
                    <td>{p.prize || "–"}{p.lucky ? ` + premium${p.voucher_code ? ` (${p.voucher_code})` : ""}` : ""}{p.grand_winner ? " + GRAND" : ""}</td>
                    <td>{p.hot_lead ? "Yes" : ""}</td><td>{p.eye_camp ? "Yes" : ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!players.length && <p className="muted" style={{ padding: 16 }}>No players yet for {day}.</p>}
          </div>
        </>
      )}

      {tab === "settings" && settings && (
        <form className="stack" onSubmit={saveSettings}>
          <div className="grid2">
            <div className="card">
              <h2 style={{ fontSize: 20 }}>Event day</h2>
              <label>Which answers are live
                <select value={settings.activeDay} onChange={(e) => setSettings({ ...settings, activeDay: e.target.value })}>
                  <option value="auto">Automatic, by date</option><option value="day1">Force Day 1</option><option value="day2">Force Day 2</option>
                </select>
              </label>
              <div className="row">
                <label style={{ flex: 1 }}>Day 1 date<input type="text" value={settings.day1Date} onChange={(e) => setSettings({ ...settings, day1Date: e.target.value })} /></label>
                <label style={{ flex: 1 }}>Day 2 date<input type="text" value={settings.day2Date} onChange={(e) => setSettings({ ...settings, day2Date: e.target.value })} /></label>
              </div>
            </div>
            <div className="card">
              <h2 style={{ fontSize: 20 }}>Prizes</h2>
              <label>Lucky draw: 1 in how many complete players wins?<input type="text" inputMode="numeric" value={settings.oddsN} onChange={(e) => setSettings({ ...settings, oddsN: e.target.value })} /></label>
              <label>Most premium prizes per day (lucky + secret word)<input type="text" inputMode="numeric" value={settings.premiumPerDay} onChange={(e) => setSettings({ ...settings, premiumPerDay: e.target.value })} /></label>
            </div>
            {(["day1", "day2"] as const).map((d) => (
              <div className="card" key={`wall-${d}`}>
                <h2 style={{ fontSize: 20 }}>Wall keywords · {d === "day1" ? "Day 1" : "Day 2"}</h2>
                <label>One per line, in panel order<textarea value={settings[`wall_${d}`]} onChange={(e) => setSettings({ ...settings, [`wall_${d}`]: e.target.value })} /></label>
                <label>Secret bonus word (both games)<input type="text" value={settings[`bonus_${d}`]} onChange={(e) => setSettings({ ...settings, [`bonus_${d}`]: e.target.value })} /></label>
              </div>
            ))}
            {(["day1", "day2"] as const).map((d) => (
              <div className="card" key={`grid-${d}`}>
                <h2 style={{ fontSize: 20 }}>Screen words · {d === "day1" ? "Day 1" : "Day 2"}</h2>
                <label>One per line: WORD | clue shown to guests<textarea style={{ minHeight: 150 }} value={settings[`grid_${d}`]} onChange={(e) => setSettings({ ...settings, [`grid_${d}`]: e.target.value })} /></label>
              </div>
            ))}
            <div className="card">
              <h2 style={{ fontSize: 20 }}>Word Maze (printed panel, both days)</h2>
              <label>One per line: WORD | sentence with ___ where the word goes
                <textarea style={{ minHeight: 200 }} value={settings.maze} onChange={(e) => setSettings({ ...settings, maze: e.target.value })} />
              </label>
              <span className="small muted">The words must match the maze printed on the panel.</span>
            </div>
            <div className="card">
              <h2 style={{ fontSize: 20 }}>Screen grid</h2>
              <label>Problem words (vanish through the lens), comma-separated<input type="text" value={settings.problemWords} onChange={(e) => setSettings({ ...settings, problemWords: e.target.value })} /></label>
              <div className="row">
                <label style={{ flex: 1 }}>Seconds per round<input type="text" inputMode="numeric" value={settings.roundSeconds} onChange={(e) => setSettings({ ...settings, roundSeconds: e.target.value })} /></label>
                <label style={{ flex: 1 }}>Secret word every N rounds<input type="text" inputMode="numeric" value={settings.bonusEveryRounds} onChange={(e) => setSettings({ ...settings, bonusEveryRounds: e.target.value })} /></label>
              </div>
              <label>Hook line<input type="text" value={settings.hookLine} onChange={(e) => setSettings({ ...settings, hookLine: e.target.value })} /></label>
            </div>
            <div className="card">
              <h2 style={{ fontSize: 20 }}>Colours (test on /screen/calibrate)</h2>
              <label>Hidden letters (turn dark through the lens)<input type="text" value={settings.hidden} onChange={(e) => setSettings({ ...settings, hidden: e.target.value })} /></label>
              <label>Decoy letters, comma-separated (vanish)<input type="text" value={settings.decoys} onChange={(e) => setSettings({ ...settings, decoys: e.target.value })} /></label>
              <label>Noise lines, comma-separated (vanish)<input type="text" value={settings.noise} onChange={(e) => setSettings({ ...settings, noise: e.target.value })} /></label>
            </div>
            <div className="card">
              <h2 style={{ fontSize: 20 }}>Registration</h2>
              <label>Consent text<textarea value={settings.consentText} onChange={(e) => setSettings({ ...settings, consentText: e.target.value })} /></label>
              <label>Privacy policy link<input type="text" value={settings.privacyUrl} onChange={(e) => setSettings({ ...settings, privacyUrl: e.target.value })} /></label>
              <label>Team size options, separated by ;<input type="text" value={settings.teamSizes} onChange={(e) => setSettings({ ...settings, teamSizes: e.target.value })} /></label>
              <label>Team sizes that count as hot leads (separated by ;)<input type="text" value={settings.hotTeamSizes} onChange={(e) => setSettings({ ...settings, hotTeamSizes: e.target.value })} /></label>
            </div>
          </div>
          <button className="btn" style={{ alignSelf: "flex-start" }}>Save settings</button>
        </form>
      )}

      {tab === "vouchers" && (
        <form className="card" onSubmit={addCodes} style={{ maxWidth: 640 }}>
          <h2 style={{ fontSize: 20 }}>Premium prize voucher codes</h2>
          <p className="muted small" style={{ margin: 0 }}>Paste codes from your eyewear partner, one per line. Each premium winner gets the next unused code by email. {st && `${st.vouchersFree} of ${st.vouchersTotal} unused.`}</p>
          <textarea style={{ minHeight: 200 }} value={codes} onChange={(e) => setCodes(e.target.value)} placeholder={"VS-NHRD-0001\nVS-NHRD-0002"} />
          <button className="btn" style={{ alignSelf: "flex-start" }} disabled={!codes.trim()}>Add codes</button>
        </form>
      )}
    </main>
  );
}

function toForm(s: any) {
  const grid = (d: string) => s.gridWords[d].map((w: string, i: number) => `${w} | ${s.gridClues[d][i] ?? ""}`).join("\n");
  return {
    activeDay: s.activeDay, day1Date: s.dayDates.day1, day2Date: s.dayDates.day2,
    oddsN: String(Math.round(1 / (s.luckyOdds || 0.05))), premiumPerDay: String(s.caps.premiumPerDay),
    wall_day1: s.wallKeywords.day1.join("\n"), wall_day2: s.wallKeywords.day2.join("\n"),
    bonus_day1: s.bonusWord.day1, bonus_day2: s.bonusWord.day2,
    grid_day1: grid("day1"), grid_day2: grid("day2"),
    maze: s.mazeWords.map((w: string, i: number) => `${w} | ${s.mazeBlanks[i] ?? ""}`).join("\n"),
    problemWords: s.problemWords.join(", "), roundSeconds: String(s.roundSeconds), bonusEveryRounds: String(s.bonusEveryRounds),
    hookLine: s.hookLine, hidden: s.colors.hidden, decoys: s.colors.decoys.join(", "), noise: s.colors.noise.join(", "),
    background: s.colors.background, consentText: s.consentText, privacyUrl: s.privacyUrl,
    teamSizes: s.teamSizes.join("; "), hotTeamSizes: s.hotTeamSizes.join("; "),
  };
}

function fromForm(f: any) {
  const grid = (txt: string) => {
    const rows = lines(txt).map((l) => l.split("|"));
    return { words: rows.map((r) => r[0].trim().toUpperCase()), clues: rows.map((r) => (r[1] || "").trim()) };
  };
  const g1 = grid(f.grid_day1), g2 = grid(f.grid_day2), mz = grid(f.maze);
  const n = Math.max(1, Number(f.oddsN) || 20);
  return {
    activeDay: f.activeDay,
    dayDates: { day1: f.day1Date.trim(), day2: f.day2Date.trim() },
    luckyOdds: 1 / n,
    caps: { premiumPerDay: Math.max(0, Number(f.premiumPerDay) || 0) },
    wallKeywords: { day1: lines(f.wall_day1).map((w) => w.toUpperCase()), day2: lines(f.wall_day2).map((w) => w.toUpperCase()) },
    bonusWord: { day1: f.bonus_day1.trim().toUpperCase(), day2: f.bonus_day2.trim().toUpperCase() },
    gridWords: { day1: g1.words, day2: g2.words },
    gridClues: { day1: g1.clues, day2: g2.clues },
    mazeWords: mz.words, mazeBlanks: mz.clues,
    problemWords: list(f.problemWords).map((w) => w.toUpperCase()),
    roundSeconds: Math.max(20, Number(f.roundSeconds) || 90),
    bonusEveryRounds: Math.max(0, Number(f.bonusEveryRounds) || 0),
    hookLine: f.hookLine,
    colors: { hidden: f.hidden.trim(), decoys: list(f.decoys), noise: list(f.noise), background: f.background || "#FFFFFF" },
    consentText: f.consentText, privacyUrl: f.privacyUrl.trim(),
    teamSizes: semi(f.teamSizes), hotTeamSizes: semi(f.hotTeamSizes),
  };
}
