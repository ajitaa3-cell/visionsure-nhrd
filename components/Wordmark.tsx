/* eslint-disable @next/next/no-img-element */
/**
 * The VisionSure logo. `size` is roughly the logo's height in px.
 * Pass color="#FFFFFF" (or any light colour) on dark backgrounds to get the white version.
 */
export default function Wordmark({ size = 22, color }: { size?: number; color?: string }) {
  const light = !!color && /^f{3}(f{3})?$/i.test(color.replace("#", ""));
  return (
    <img
      src={light ? "/visionsure-logo-white.png" : "/visionsure-logo.png"}
      alt="VisionSure"
      height={Math.round(size)}
      width={Math.round(size * 6.52)}
      style={{ display: "block", height: Math.round(size), width: Math.round(size * 6.52), flex: "0 0 auto", alignSelf: "flex-start", objectFit: "contain" }}
    />
  );
}
