import { redirect } from "next/navigation";

/** Short link for the Word Maze: /maze opens the maze game directly. Keeps ?src= or ?kiosk= if given. */
export default async function MazeLink({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const extra = new URLSearchParams();
  if (sp.kiosk === "1") extra.set("kiosk", "1");
  extra.set("src", sp.src || "link");
  redirect(`/play?game=maze&${extra.toString()}`);
}
