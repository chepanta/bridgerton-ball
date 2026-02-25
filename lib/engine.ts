// lib/engine.ts
import { store } from "@/lib/store";
import { runScandal } from "@/lib/scandal";

export function ensureBallEngine(opts: {
  roundDurationMs: number;
  maxRounds: number;
  scandalRound: number;
}) {
  const s: any = store as any;
  s.engine ??= { status: "idle" };

  // defaults para /state
  s.engine.roundDurationMs ??= opts.roundDurationMs;
  s.engine.maxRounds ??= opts.maxRounds;
  s.engine.scandalRound ??= opts.scandalRound;

  // anti-dup (evita doble scandal si state/tick se llama varias veces)
  s.engine.lastScandalRound ??= null;
}

export function startBallEngine(opts?: {
  roundDurationMs?: number;
  maxRounds?: number;
  scandalRound?: number;
}) {
  const s: any = store as any;
  s.engine ??= { status: "idle" };

  if (typeof opts?.roundDurationMs === "number") {
    s.engine.roundDurationMs = opts.roundDurationMs;
  }
  if (typeof opts?.maxRounds === "number") {
    s.engine.maxRounds = opts.maxRounds;
  }
  if (typeof opts?.scandalRound === "number") {
    s.engine.scandalRound = opts.scandalRound;
  }

  // reset anti-dup
  s.engine.lastScandalRound = null;

  const now = Date.now();
  s.engine.status = "running";
  s.engine.startedAt = now;
  s.engine.roundEndsAt = now + (s.engine.roundDurationMs ?? 60_000);

  // ball core
  s.ball ??= { round: 1, attendees: [], feed: [], baselines: new Map() };
  s.ball.round = 1;

  s.ball.feed ??= [];
  s.ball.feed.unshift({
    type: "ball.started",
    ts: now,
    round: 1,
    msg: `🕯️ The ball begins. Round 1 starts.`,
  });
}

export function stopAndResetBall() {
  const s: any = store as any;
  const now = Date.now();

  // reset ball
  s.ball ??= { round: 1, attendees: [], feed: [], baselines: new Map() };
  s.ball.round = 1;
  s.ball.attendees = [];
  s.ball.feed = [];
  s.ball.baselines = new Map();

  // reset engine
  s.engine ??= { status: "idle" };
  s.engine.status = "idle";
  s.engine.startedAt = undefined;
  s.engine.roundEndsAt = undefined;
  s.engine.lastScandalRound = null;

  // (opcional) limpiar matches/proposals si querés arrancar 100% limpio
  // s.matches = { pending: new Map(), decided: [] };

  return now;
}

/**
 * Tick:
 * - Solo avanza si engine.status === "running"
 * - Avanza SOLO 1 round por tick (sin catch-up)
 * - Dispara scandal 1 vez en scandalRound
 */
export function tickBallEngine(now = Date.now()) {
  const s: any = store as any;
  if (!s.engine || s.engine.status !== "running") return;

  // aseguro estructuras
  s.ball ??= { round: 1, attendees: [], feed: [], baselines: new Map() };
  s.ball.feed ??= [];

  const roundEndsAt =
    typeof s.engine.roundEndsAt === "number" ? s.engine.roundEndsAt : null;

  const roundDurationMs =
    typeof s.engine.roundDurationMs === "number"
      ? s.engine.roundDurationMs
      : 60_000;

  const maxRounds =
    typeof s.engine.maxRounds === "number" ? s.engine.maxRounds : 6;

  const scandalRound =
    typeof s.engine.scandalRound === "number" ? s.engine.scandalRound : 4;

  if (!roundEndsAt) {
    // si por algún bug falta, lo reparamos
    s.engine.roundEndsAt = now + roundDurationMs;
    return;
  }

  // si todavía no terminó el round, no hacemos nada
  if (now < roundEndsAt) return;

  // avanzar SOLO 1 ronda por tick
  const current = s.ball.round ?? 1;
  const next = current + 1;

  if (next > maxRounds) {
    s.engine.status = "ended";
    s.engine.roundEndsAt = undefined;

    s.ball.feed.unshift({
      type: "ball.ended",
      ts: now,
      round: current,
      msg: `🏁 The ball ends. Final results are in.`,
    });
    return;
  }

  // avanzar round y setear fin del round siguiente
  s.ball.round = next;
  s.engine.roundEndsAt = now + roundDurationMs;

  s.ball.feed.unshift({
    type: "round",
    ts: now,
    round: next,
    msg: `🕯️ The ball advances to Round ${next}.`,
  });

  // ✅ auto-scandal UNA sola vez (usa lib/scandal.ts)
  s.engine.lastScandalRound ??= null;
  if (next === scandalRound && s.engine.lastScandalRound !== next) {
    s.engine.lastScandalRound = next;

    // no enforceRound4 porque ya lo controlamos por next===scandalRound
    runScandal({ now, enforceRound4: false });
  }
}