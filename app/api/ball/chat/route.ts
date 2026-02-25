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
    if ((agents as any)[agentId]) return (agents as any)[agentId];
    for (const k of Object.keys(agents)) if (agents[k]?.id === agentId) return agents[k];
  }
  return null;
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const requestId = (body as any)?.requestId as string | undefined;

    // 🔐 fromAgentId sale del apiKey
    const { agentId: fromAgentId, agent: fromAgent } = requireAgent(req);

    // 🚦 rate limit por agente
    const rl = rateLimit(fromAgentId, 60, 10_000);
    if (!rl.ok) {
      return NextResponse.json({ ok: false, error: "Rate limited" }, { status: 429 });
    }

    // ♻️ idempotency (namespaced)
    const idemKey = requestId ? `ball.chat:${fromAgentId}:${requestId}` : undefined;

    const result = await withIdempotency(idemKey, async () => {
      const toAgentId = (body as any)?.toAgentId;
      const messageRaw = (body as any)?.message;

      if (typeof toAgentId !== "string" || !toAgentId.trim()) {
        return { status: 400, body: { ok: false, error: "toAgentId missing/invalid" } };
      }

      const message =
        (typeof messageRaw === "string" ? messageRaw : String(messageRaw ?? ""))
          .trim()
          .slice(0, 240);

      if (!message) {
        return { status: 400, body: { ok: false, error: "message empty" } };
      }

      const s: any = store as any;

      // Ensure ball exists (+ baselines)
      s.ball ??= { round: 1, attendees: [], feed: [], baselines: new Map() };
      s.ball.round ??= 1;
      s.ball.attendees ??= [];
      s.ball.feed ??= [];
      s.ball.baselines ??= new Map();

      // ✅ Exigir join para hablar
      if (!s.ball.attendees.includes(fromAgentId)) {
        return { status: 400, body: { ok: false, error: "Join the ball before chatting" } };
      }

      const to = findAgent(toAgentId);
      if (!to) return { status: 400, body: { ok: false, error: "toAgentId not found" } };

      // ✅ Exigir que el target esté en el ball
      if (!s.ball.attendees.includes(toAgentId)) {
        return { status: 400, body: { ok: false, error: "Target is not in the ball" } };
      }

      const event = {
        type: "chat",
        ts: Date.now(),
        round: s.ball.round ?? 1,
        fromAgentId,
        fromDisplayName: fromAgent.displayName,
        toAgentId,
        toDisplayName: to.displayName,
        msg: `💬 ${fromAgent.displayName} → ${to.displayName}: ${message}`,
        text: message,
      };

      s.ball.feed.unshift(event);

      return { status: 200, body: { ok: true, event } };
    });

    return NextResponse.json(result.body, { status: result.status ?? 200 });
  } catch (e: any) {
    return NextResponse.json(
      { ok: false, error: e?.message ?? "unknown error" },
      { status: 500 }
    );
  }
}