import { NextResponse } from "next/server";
import { store } from "@/lib/store";

export async function POST() {
  const s: any = store as any;
  s.ball ??= { round: 1, attendees: [], feed: [] };

  s.ball.round = (s.ball.round ?? 1) + 1;

  const event = {
    type: "round",
    ts: Date.now(),
    round: s.ball.round,
    msg: `🕯️ The ball advances to Round ${s.ball.round}.`,
  };

  s.ball.feed.unshift(event);

  return NextResponse.json({ ok: true, round: s.ball.round, lastEvent: event });
}