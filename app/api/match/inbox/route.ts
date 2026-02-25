import { NextResponse } from "next/server";
import { store } from "@/lib/store";
import { requireAgent } from "@/lib/auth";

export async function GET(req: Request) {
  const { agentId } = requireAgent(req);
  const s: any = store as any;

  s.matches ??= { pending: new Map<string, any>(), decided: [] as any[] };
  s.matches.pending ??= new Map<string, any>();

  const pending: any[] = [];
  for (const p of s.matches.pending.values()) {
    if (p?.toAgentId === agentId && p?.status === "pending") pending.push(p);
  }

  // orden: más nuevo primero
  pending.sort((a, b) => (b.ts ?? 0) - (a.ts ?? 0));

  return NextResponse.json({ ok: true, pending });
}