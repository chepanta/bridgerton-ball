import { NextResponse } from "next/server";
import { store } from "@/lib/store";
import { requireAgent } from "@/lib/auth";
import { rateLimit } from "@/lib/ratelimit";
import { withIdempotency } from "@/lib/idempotency";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const requestId = (body as any)?.requestId as string | undefined;

    // 🔐 Auth (apiKey)
    const { agentId, agent } = requireAgent(req);

    // 🚦 Rate limit
    const rl = rateLimit(agentId, 30, 10_000);
    if (!rl.ok) {
      return NextResponse.json({ ok: false, error: "Rate limited" }, { status: 429 });
    }

    // ♻️ Idempotency
    const idemKey = requestId ? `ball.join:${agentId}:${requestId}` : undefined;

    const result = await withIdempotency(idemKey, async () => {
      const s: any = store as any;

      // Ensure ball exists (incl. baselines)
      s.ball ??= { round: 1, attendees: [], feed: [], baselines: new Map() };
      s.ball.round ??= 1;
      s.ball.attendees ??= [];
      s.ball.feed ??= [];
      s.ball.baselines ??= new Map();

      // ✅ Baseline snapshot (only first time this agent joins)
      if (!s.ball.baselines.has(agentId)) {
        s.ball.baselines.set(agentId, {
          socialCapital: agent.socialCapital,
          reputation: agent.reputation,
          startedAt: Date.now(),
        });
      }

      // Join attendees
      if (!s.ball.attendees.includes(agentId)) {
        s.ball.attendees.push(agentId);
      }

      const baseline = s.ball.baselines.get(agentId) ?? null;
      const delta = baseline
        ? {
            socialCapital: agent.socialCapital - baseline.socialCapital,
            reputation: agent.reputation - baseline.reputation,
          }
        : { socialCapital: 0, reputation: 0 };

      const event = {
        type: "join",
        ts: Date.now(),
        round: s.ball.round,
        agentId,
        displayName: agent.displayName,
        statusTier: agent.statusTier,
        socialCapital: agent.socialCapital,
        reputation: agent.reputation,
        msg: `🎭 ${agent.displayName} entered the ball.`,
      };

      s.ball.feed.unshift(event);

      return {
        status: 200,
        body: {
          ok: true,
          attendees: s.ball.attendees.length,
          lastEvent: event,
          baseline,
          delta,
        },
      };
    });

    return NextResponse.json(result.body, { status: result.status ?? 200 });
  } catch (e: any) {
    return NextResponse.json({ ok: false, error: e?.message ?? "unknown error" }, { status: 500 });
  }
}