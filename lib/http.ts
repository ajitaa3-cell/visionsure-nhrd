import "server-only";
import { NextResponse } from "next/server";
import { GameError } from "./game";

export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

export function handle(fn: () => Promise<unknown>) {
  return fn()
    .then((data) => json(data))
    .catch((e: unknown) => {
      if (e instanceof GameError) return json({ error: e.message }, e.status);
      console.error(e);
      return json({ error: "Something went wrong. Please try again." }, 500);
    });
}

export async function body<T = any>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    throw new GameError("Invalid request.");
  }
}
