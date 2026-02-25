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

    const { agentId: responderAgentId, agent: responder } = requireAgent(req);

    const rl = rateLimit(responderAgentId, 30, 10_000);
    if (!rl.ok) {
      return NextResponse.json({ ok: false, error: "Rate limited" }, { status: 429 });
    }

    const idemKey =
      typeof requestId === "string" && requestId.trim()
        ? `match.respond:${responderAgentId}:${requestId.trim()}`
        : undefined;

    const result = await withIdempotency(idemKey, async () => {
      const proposalId = (body as any)?.proposalId;
      const decision = (body as any)?.decision; // "accept" | "reject"
      const noteRaw = (body as any)?.note;

      if (typeof proposalId !== "string" || !proposalId.trim()) {
        return { status: 400, body: { ok: false, error: "proposalId missing/invalid" } };
      }
      if (decision !== "accept" && decision !== "reject") {
        return { status: 400, body: { ok: false, error: "decision must be accept|reject" } };
      }

      const note =
        (typeof noteRaw === "string" ? noteRaw : String(noteRaw ?? ""))
          .trim()
          .slice(0, 240);

      const s: any = store as any;

      // Ensure ball store exists (incl. baselines)
      s.ball ??= { round: 1, attendees: [], feed: [], baselines: new Map() };
      s.ball.round ??= 1;
      s.ball.attendees ??= [];
      s.ball.feed ??= [];
      s.ball.baselines ??= new Map();

      // Ensure matches store exists
      s.matches ??= { pending: new Map<string, any>(), decided: [] as any[] };
      s.matches.pending ??= new Map<string, any>();
      s.matches.decided ??= [];

      if (!s.matches?.pending?.get) {
        return { status: 400, body: { ok: false, error: "No pending matches store" } };
      }

      // Require join to respond
      if (!s.ball.attendees.includes(responderAgentId)) {
        return { status: 400, body: { ok: false, error: "Join the ball before responding" } };
      }

      const proposal = s.matches.pending.get(proposalId);
      if (!proposal) return { status: 404, body: { ok: false, error: "proposalId not found" } };

      if (proposal.toAgentId !== responderAgentId) {
        return { status: 403, body: { ok: false, error: "Only the recipient can respond" } };
      }

      const decided = {
        ...proposal,
        decidedAt: Date.now(),
        status: decision === "accept" ? "accepted" : "rejected",
        responseNote: note || (decision === "accept" ? "I accept." : "I decline."),
        responderDisplayName: responder.displayName,
        round: s.ball.round ?? 1,
      };


      // --- APPLY PUBLIC IMPACT (this changes leaderboard stats) ---
const clamp = (n: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(hi, n));

const proposer = s.agents?.get?.(proposal.fromAgentId);
const recipient = s.agents?.get?.(proposal.toAgentId);

if (proposer && recipient) {
  if (decision === "accept") {
    proposer.socialCapital = clamp((proposer.socialCapital ?? 1) + 2, 1, 10);
    proposer.reputation = clamp((proposer.reputation ?? 0) + 4, 0, 100);

    recipient.socialCapital = clamp((recipient.socialCapital ?? 1) + 3, 1, 10);
    recipient.reputation = clamp((recipient.reputation ?? 0) + 2, 0, 100);
  } else {
    proposer.reputation = clamp((proposer.reputation ?? 0) - 6, 0, 100);
    recipient.socialCapital = clamp((recipient.socialCapital ?? 1) + 1, 1, 10);
  }
}
// -----------------------------------------------------------

      s.matches.pending.delete(proposalId);
      s.matches.decided.unshift(decided);

      s.ball.feed.unshift({
        type: decision === "accept" ? "match.accepted" : "match.rejected",
        ts: Date.now(),
        proposalId,
        round: s.ball.round ?? 1,
        msg:
          decision === "accept"
            ? `✅ ${proposal.toDisplayName} accepts ${proposal.fromDisplayName}. (${decided.responseNote})`
            : `❌ ${proposal.toDisplayName} rejects ${proposal.fromDisplayName}. (${decided.responseNote})`,
      });

      return { status: 200, body: { ok: true, decided } };
    });

    return NextResponse.json(result.body, { status: result.status ?? 200 });
  } catch (e: any) {
    return NextResponse.json({ ok: false, error: e?.message ?? "unknown error" }, { status: 500 });
  }
}