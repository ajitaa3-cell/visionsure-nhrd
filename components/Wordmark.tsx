/** Same wordmark as the booklet and wall panels: "VisionSure" in Space Grotesk Bold, navy. */
export default function Wordmark({ size = 22, color }: { size?: number; color?: string }) {
  return (
    <span className="wordmark" style={{ fontSize: size, color }}>
      VisionSure
    </span>
  );
}
