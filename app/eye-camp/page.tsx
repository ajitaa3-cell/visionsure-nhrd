"use client";

import { useState } from "react";
import Wordmark from "@/components/Wordmark";

export default function EyeCampPage() {
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const p = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("p") : null;

  async function book() {
    setState("sending");
    const res = await fetch("/api/eye-camp", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ playerId: p }) });
    setState(res.ok ? "done" : "error");
  }

  return (
    <main className="wrap">
      <div className="brandbar"><Wordmark size={26} /><span className="tag">NHRD 2026</span></div>
      <div className="card">
        <h1 style={{ fontSize: 28 }}>A free eye camp for your office</h1>
        <p className="muted" style={{ margin: 0 }}>
          Our partner optometrists come to your office and screen your team's eyes. It's free for NHRD 2026 visitors.
        </p>
        {state === "done" ? (
          <div className="success">Thank you. Our team will call you within 24 hours to plan a date.</div>
        ) : (
          <button className="btn block" onClick={book} disabled={!p || state === "sending"}>
            {state === "sending" ? "Sending…" : "Yes, contact me to book it"}
          </button>
        )}
        {state === "error" && <div className="error">That link didn't work. Please reply to our email instead.</div>}
      </div>
    </main>
  );
}
