import GameApp from "./GameApp";

export const dynamic = "force-dynamic";

export default async function PlayPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const game = sp.game === "wall" || sp.game === "grid" || sp.game === "maze" ? sp.game : null;
  const kiosk = sp.kiosk === "1";
  return <GameApp initialGame={game} kiosk={kiosk} source={kiosk ? "kiosk" : sp.src || "qr"} />;
}
