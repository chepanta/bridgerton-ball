import { NextResponse } from "next/server";
import { store, createAgent } from "@/lib/store";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function genKey() {
  // key simple; suficiente para clase
  return "k_" + Math.random().toString(16).slice(2) + Date.now().toString(16);
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const displayName = (body as any)?.displayName;

    const agent = createAgent(displayName);

    const apiKey = genKey();
    (store as any).apiKeys.set(apiKey, agent.id);

    return NextResponse.json({
      ok: true,
      agent,
      apiKey,        // <-- IMPORTANT
      totalAgents: (store as any).agents.size,
    });
  } catch (e: any) {
    return NextResponse.json(
      { ok: false, error: e?.message ?? "unknown error" },
      { status: 500 }
    );
  }
}