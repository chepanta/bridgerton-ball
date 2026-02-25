import { NextResponse } from "next/server";
import { store } from "@/lib/store";
import { tickBallEngine } from "@/lib/engine";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const s: any = store as any;

  // ---- Ensure core structures exist (dev hot reload safety) ----
  s.ball ??= { round: 1, attendees: [], feed: [], baselines: new Map() };
  s.ball.round ??= 1;
  s.ball.attendees ??= [];
  s.ball.feed ??= [];
  s.ball.baselines ??= new Map();

  s.agents ??= new Map();

  // Engine container (created by /start). Do NOT auto-create here.
  s.engine ??= { status: "idle" };

  // ✅ Advance rounds only if running (tickBallEngine should be a no-op otherwise)
  tickBallEngine(Date.now());

  // ---- Build public agents payload ----
  const attendees: string[] = s.ball.attendees;
  const feed: any[] = s.ball.feed;

  const agents = attendees
    .map((id: string) => s.agents?.get?.(id))
    .filter(Boolean)
    .map((a: any) => {
      const baseline = s.ball.baselines?.get?.(a.id);

      const startedSocial =
        baseline && typeof baseline.socialCapital === "number"
          ? baseline.socialCapital
          : a.socialCapital;

      const startedRep =
        baseline && typeof baseline.reputation === "number"
          ? baseline.reputation
          : a.reputation;

      // ✅ LeaderScore formula: (ΔSocial * 10) + (ΔRep)
      const deltaSocial = a.socialCapital - startedSocial;
      const deltaRep = a.reputation - startedRep;
      const leaderScore = deltaSocial * 10 + deltaRep;

      return {
        id: a.id,
        displayName: a.displayName,
        statusTier: a.statusTier,
        socialCapital: a.socialCapital,
        reputation: a.reputation,

        baseline: baseline
          ? {
              socialCapital: startedSocial,
              reputation: startedRep,
              startedAt: baseline.startedAt,
            }
          : undefined,

        deltaSocialCapital: deltaSocial,
        deltaReputation: deltaRep,
        leaderScore,
      };
    });

  // ---- Engine status + timer for UI ----
  const now = Date.now();
  const status = typeof s.engine?.status === "string" ? s.engine.status : "idle";

  const roundEndsAt =
    typeof s.engine?.roundEndsAt === "number" ? s.engine.roundEndsAt : null;

  const roundDurationMs =
    typeof s.engine?.roundDurationMs === "number" ? s.engine.roundDurationMs : null;

  const maxRounds =
    typeof s.engine?.maxRounds === "number" ? s.engine.maxRounds : null;

  const scandalRound =
    typeof s.engine?.scandalRound === "number" ? s.engine.scandalRound : null;

  const msLeft =
    status === "running" && typeof roundEndsAt === "number"
      ? Math.max(0, roundEndsAt - now)
      : null;

  // ✅ Always return feed newest-first, regardless of push/unshift usage
  const feedSorted = [...feed]
    .filter((e: any) => e && typeof e.ts === "number")
    .sort((a: any, b: any) => b.ts - a.ts)
    .slice(0, 50);

  return NextResponse.json({
    ok: true,

    // engine info for UI
    status, // "idle" | "running" | "ended"
    round: s.ball.round ?? 1,
    roundEndsAt,
    msLeft,
    roundDurationMs,
    maxRounds,
    scandalRound,

    attendees: attendees.length,
    agents,
    feed: feedSorted,
  });
}