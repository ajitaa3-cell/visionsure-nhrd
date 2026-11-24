"use client";
import { useEffect, useState } from "react";
import QRCode from "qrcode";

export default function QR({ url, size = 220, color = "#13263A" }: { url: string; size?: number; color?: string }) {
  const [svg, setSvg] = useState("");
  useEffect(() => {
    QRCode.toString(url, { type: "svg", margin: 1, color: { dark: color, light: "#FFFFFF" }, errorCorrectionLevel: "M" })
      .then(setSvg)
      .catch(() => setSvg(""));
  }, [url, color]);
  return (
    <div
      role="img"
      aria-label={`QR code for ${url}`}
      style={{ width: size, height: size, background: "#fff", borderRadius: 12, overflow: "hidden" }}
      dangerouslySetInnerHTML={{ __html: svg.replace("<svg", `<svg width="${size}" height="${size}"`) }}
    />
  );
}
