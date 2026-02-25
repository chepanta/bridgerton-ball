import { NextResponse } from "next/server";
import { runScandal } from "@/lib/scandal";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST() {
  const r = runScandal({ enforceRound4: true });
  return NextResponse.json(
    r.ok
      ? { ok: true, severity: r.severity, headline: r.headline, story: r.story, victims: r.victims }
      : { ok: false, error: r.error },
    { status: r.status ?? (r.ok ? 200 : 500) }
  );
}