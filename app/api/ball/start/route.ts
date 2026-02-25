import { NextResponse } from "next/server";
import { store } from "@/lib/store";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST() {
  const s: any = store as any;

  // Ensure ball structures
  s.ball ??= { round: 1, attendees: [], feed: [], baselines: new Map() };
  s.ball.round ??= 1;
  s.ball.attendees ??= [];
  s.ball.feed ??= [];
  s.ball.baselines ??= new Map();

  // ---- Configure engine ----
  const now = Date.now();

  // Ajustá acá tus defaults
  const roundDurationMs = 60_000; // 1 min por ronda
  const maxRounds = 6;
  const scandalRound = 4;

  s.engine = {
    status: "running", // 🔥 clave
    roundDurationMs,
    maxRounds,
    scandalRound,
    startedAt: now,
    roundEndsAt: now + roundDurationMs,
  };

  // Reset round to 1 when starting a new ball
  s.ball.round = 1;

  // Optional: clear previous feed if querés "baile limpio"
  // s.ball.feed = [];

  s.ball.feed.unshift({
    type: "ball.started",
    ts: now,
    round: s.ball.round,
    msg: "🕯️ The ball begins. Round 1 starts.",
  });

  return NextResponse.json({
    ok: true,
    status: s.engine.status,
    round: s.ball.round,
    roundEndsAt: s.engine.roundEndsAt,
    roundDurationMs,
    maxRounds,
    scandalRound,
  });
}