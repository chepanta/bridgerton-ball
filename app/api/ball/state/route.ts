import { NextResponse } from "next/server";
import { store } from "@/lib/store";

export async function GET() {
  const s: any = store as any;

  // Ensure core structures exist (dev hot reload safety)
  s.ball ??= { round: 1, attendees: [], feed: [], baselines: new Map() };
  s.ball.round ??= 1;
  s.ball.attendees ??= [];
  s.ball.feed ??= [];
  s.ball.baselines ??= new Map();

  s.agents ??= new Map();

  const attendees: string[] = s.ball.attendees;
  const feed: any[] = s.ball.feed;

  const agents = attendees
    .map((id: string) => s.agents?.get?.(id))
    .filter(Boolean)
    .map((a: any) => {
      // Baseline snapshot captured on join
      const baseline = s.ball.baselines?.get?.(a.id);

      const startedSocial =
        baseline && typeof baseline.socialCapital === "number"
          ? baseline.socialCapital
          : a.socialCapital;

      const startedRep =
        baseline && typeof baseline.reputation === "number"
          ? baseline.reputation
          : a.reputation;

      const startedLeaderScore =
        baseline && typeof baseline.leaderScore === "number"
          ? baseline.leaderScore
          : 0;

      const deltaSocial = a.socialCapital - startedSocial;
      const deltaRep = a.reputation - startedRep;

      // ✅ LeaderScore formula
      const leaderScore = deltaSocial * 10 + deltaRep;

      const deltaLeaderScore = leaderScore - startedLeaderScore;

      return {
        id: a.id,
        displayName: a.displayName,
        statusTier: a.statusTier,
        socialCapital: a.socialCapital,
        reputation: a.reputation,

        // Baseline shown in UI
        baseline: {
          socialCapital: startedSocial,
          reputation: startedRep,
          leaderScore: startedLeaderScore,
          startedAt: baseline?.startedAt,
        },

        // Public deltas
        deltaSocialCapital: deltaSocial,
        deltaReputation: deltaRep,
        leaderScore,
        deltaLeaderScore,
      };
    });

  return NextResponse.json({
    ok: true,
    round: s.ball.round ?? 1,
    attendees: attendees.length,
    agents,
    feed: feed.slice(-50),
  });
}