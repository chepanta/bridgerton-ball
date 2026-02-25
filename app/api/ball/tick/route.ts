import { NextResponse } from "next/server";
import { store } from "@/lib/store";
import { tickBallEngine } from "@/lib/engine";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST() {
  // tickBallEngine ya maneja "no-op" si no está running
  tickBallEngine(Date.now());

  const s: any = store as any;

  return NextResponse.json({
    ok: true,
    status: typeof s.engine?.status === "string" ? s.engine.status : "idle",
    round: s.ball?.round ?? 1,
    roundEndsAt:
      typeof s.engine?.roundEndsAt === "number" ? s.engine.roundEndsAt : null,
  });
}

// opcional: permitir GET también (por si querés probar rápido en browser)
export async function GET() {
  return POST();
}