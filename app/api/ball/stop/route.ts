import { NextResponse } from "next/server";
import { store } from "@/lib/store";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST() {
  const s: any = store as any;

  // Reset ball
  s.ball = {
    round: 1,
    attendees: [],
    feed: [],
    baselines: new Map(),
  };

  // Reset engine
  s.engine = { status: "idle" };

  const now = Date.now();
  s.ball.feed.unshift({
    type: "ball.stopped",
    ts: now,
    round: 1,
    msg: "🛑 Ball stopped & reset. Registrations open.",
  });

  return NextResponse.json({ ok: true, status: s.engine.status, round: 1 });
}