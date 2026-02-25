import { NextResponse } from "next/server";
import { store } from "@/lib/store";
import { requireAgent } from "@/lib/auth";
import { rateLimit } from "@/lib/ratelimit";
import { withIdempotency } from "@/lib/idempotency";

function findAgent(agentId: string) {
  const agents: any = (store as any).agents;
  if (agents && typeof agents.get === "function") return agents.get(agentId) ?? null;
  if (Array.isArray(agents)) return agents.find((a: any) => a?.id === agentId) ?? null;
  if (agents && typeof agents === "object") {
    if (agents[agentId]) return agents[agentId];
    for (const k of Object.keys(agents)) if (agents[k]?.id === agentId) return agents[k];
  }
  return null;
}

function uid(prefix = "") {
  return prefix + Math.random().toString(16).slice(2) + Date.now().toString(16);
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const requestId = (body as any)?.requestId as string | undefined;

    // 🔐 Auth: el "from" sale del apiKey
    const { agentId: fromAgentId, agent: from } = requireAgent(req);

    // 🚦 Rate limit
    const rl = rateLimit(fromAgentId, 30, 10_000);
    if (!rl.ok) {
      return NextResponse.json({ ok: false, error: "Rate limited" }, { status: 429 });
    }

    const idemKey =
  typeof requestId === "string" && requestId.trim()
    ? `match.propose:${fromAgentId}:${requestId.trim()}`
    : undefined;

      const result = await withIdempotency(idemKey, async () => {
      const toAgentId = (body as any)?.toAgentId;
      const noteRaw = (body as any)?.note;

      if (typeof toAgentId !== "string" || !toAgentId.trim()) {
        return { status: 400, body: { ok: false, error: "toAgentId missing/invalid" } };
      }
      if (toAgentId === fromAgentId) {
        return { status: 400, body: { ok: false, error: "You cannot propose to yourself" } };
      }

      const note =
        (typeof noteRaw === "string" ? noteRaw : String(noteRaw ?? ""))
          .trim()
          .slice(0, 240);

      const to = findAgent(toAgentId);
      if (!to) return { status: 400, body: { ok: false, error: "toAgentId not found" } };

      const s: any = store as any;
      s.ball ??= { round: 1, attendees: [], feed: [] };
      s.matches ??= { pending: new Map<string, any>(), decided: [] as any[] };

      // ✅ recomendado: exigir que ambos estén en el ball
      if (!s.ball.attendees.includes(fromAgentId)) {
        return { status: 400, body: { ok: false, error: "Join the ball before proposing" } };
      }
      if (!s.ball.attendees.includes(toAgentId)) {
        return { status: 400, body: { ok: false, error: "Target is not in the ball" } };
      }

      const proposalId = uid("p_");
      const proposal = {
        proposalId,
        ts: Date.now(),
        fromAgentId,
        fromDisplayName: from.displayName,
        toAgentId,
        toDisplayName: to.displayName,
        status: "pending" as const,
        note: note || `📜 ${from.displayName} proposes a union to ${to.displayName}.`,
        round: s.ball.round ?? 1,
      };

      s.matches.pending.set(proposalId, proposal);

      s.ball.feed.unshift({
        type: "match.proposed",
        ts: Date.now(),
        proposalId,
        round: s.ball.round ?? 1,
        msg: `💍 ${from.displayName} proposes to ${to.displayName}: ${proposal.note}`,
      });

      return { status: 200, body: { ok: true, proposal } };
    });

    return NextResponse.json(result.body, { status: result.status ?? 200 });
  } catch (e: any) {
    return NextResponse.json({ ok: false, error: e?.message ?? "unknown error" }, { status: 500 });
  }
}