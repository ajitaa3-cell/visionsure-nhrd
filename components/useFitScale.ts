"use client";
import { useEffect, useState } from "react";

/** Scale a fixed-size stage (e.g. 1920×1080) to fit the window, for TV screens. */
export function useFitScale(w: number, h: number) {
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const fit = () => setScale(Math.min(window.innerWidth / w, window.innerHeight / h));
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [w, h]);
  return scale;
}
