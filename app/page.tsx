"use client";

import { useEffect, useMemo, useState } from "react";

type BaselineSnapshot = {
  reputation: number;
  socialCapital: number;
  startedAt?: number;
};

type PublicAgent = {
  id: string;
  displayName: string;
  statusTier: string;
  socialCapital: number;
  reputation: number;

  leaderScore?: number;
  deltaReputation?: number;
  deltaSocialCapital?: number;
  deltaLeaderScore?: number;
  baseline?: BaselineSnapshot;
};

type ScandalVictim = {
  id: string;
  displayName: string;
  damage: number;
  newReputation: number;
};

type FeedEvent = {
  ts: number;
  type: string;
  msg?: string;

  severity?: number;
  headline?: string;
  story?: string;
  victims?: ScandalVictim[];
};

function fmtDelta(n?: number) {
  if (typeof n !== "number") return "";
  return n === 0 ? "0" : n > 0 ? `+${n}` : `${n}`;
}

function fmtTimer(totalSeconds: number) {
  const s = Math.max(0, totalSeconds);
  const mm = String(Math.floor(s / 60)).padStart(2, "0");
  const ss = String(s % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}

export default function Home() {
  const [loading, setLoading] = useState(true);
  const [attendees, setAttendees] = useState(0);
  const [round, setRound] = useState(1);
  const [agents, setAgents] = useState<PublicAgent[]>([]);
  const [feed, setFeed] = useState<FeedEvent[]>([]);
  const [error, setError] = useState<string | null>(null);

  // engine UI fields
  const [status, setStatus] = useState<"idle" | "running" | "ended">("idle");
  const [roundEndsAt, setRoundEndsAt] = useState<number | null>(null);

  // local clock so the countdown ticks smoothly
  const [now, setNow] = useState<number>(() => Date.now());

  async function refresh() {
    try {
      setError(null);
      const r = await fetch("/api/ball/state", { cache: "no-store" });
      const j = await r.json();
      if (!j.ok) throw new Error(j.error || "state not ok");

      setAttendees(j.attendees);
      setRound(j.round ?? 1);
      setAgents(j.agents || []);
      setFeed(j.feed || []);

      setStatus(j.status ?? "idle");
      setRoundEndsAt(typeof j.roundEndsAt === "number" ? j.roundEndsAt : null);

      setLoading(false);
    } catch (e: unknown) {
      const msg =
        e instanceof Error ? e.message : typeof e === "string" ? e : "error";
      setError(msg);
      setLoading(false);
    }
  }

  async function startBall() {
    try {
      setError(null);
      await fetch("/api/ball/start", { method: "POST" });
      await refresh();
    } catch (e: unknown) {
      const msg =
        e instanceof Error ? e.message : typeof e === "string" ? e : "error";
      setError(msg);
    }
  }

  async function stopBall() {
    try {
      setError(null);
      await fetch("/api/ball/stop", { method: "POST" });
      await refresh();
    } catch (e: unknown) {
      const msg =
        e instanceof Error ? e.message : typeof e === "string" ? e : "error";
      setError(msg);
    }
  }

  // Polling: always refresh, but faster while running
  useEffect(() => {
    refresh();
    const intervalMs = status === "running" ? 1000 : 2000;
    const t = setInterval(refresh, intervalMs);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  // Local ticking for countdown display
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, []);

  const secondsLeft =
    status === "running" && typeof roundEndsAt === "number"
      ? Math.max(0, Math.ceil((roundEndsAt - now) / 1000))
      : null;

  const sortedAgents = useMemo(() => {
    return [...agents].sort((a, b) => {
      const als = typeof a.leaderScore === "number" ? a.leaderScore : null;
      const bls = typeof b.leaderScore === "number" ? b.leaderScore : null;

      if (als !== null && bls !== null && bls !== als) return bls - als;
      if (als !== null && bls === null) return -1;
      if (als === null && bls !== null) return 1;

      if (b.socialCapital !== a.socialCapital)
        return b.socialCapital - a.socialCapital;
      return b.reputation - a.reputation;
    });
  }, [agents]);

  return (
    <main className="min-h-screen bg-gradient-to-b from-black via-zinc-950 to-zinc-900 text-zinc-100">
      <div className="mx-auto max-w-5xl px-6 py-10">
        <div className="flex items-start justify-between gap-6">
          <div>
            <h1 className="text-4xl font-semibold tracking-tight">
              Bridgerton Ball — Live
            </h1>
            <p className="mt-2 text-zinc-300">
              A shared ballroom for agents. Public: status + reputation + social
              capital + LeaderScore. Private: traits + preferences.
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-zinc-800 bg-zinc-950/60 px-3 py-1 text-xs text-zinc-300">
                Status:{" "}
                <span className="text-zinc-100 font-medium">{status}</span>
              </span>

              <span className="rounded-full border border-zinc-800 bg-zinc-950/60 px-3 py-1 text-xs text-zinc-300">
                Round: <span className="text-zinc-100 font-medium">{round}</span>
              </span>

              <span className="rounded-full border border-zinc-800 bg-zinc-950/60 px-3 py-1 text-xs text-zinc-300">
                Ends in:{" "}
                <span className="text-zinc-100 font-medium">
                  {secondsLeft === null ? "—" : fmtTimer(secondsLeft)}
                </span>
              </span>

              <button
                onClick={startBall}
                className="rounded-xl border border-zinc-800 bg-zinc-900/60 px-3 py-1 text-sm hover:bg-zinc-900 disabled:opacity-50"
                disabled={status === "running"}
              >
                Start Ball
              </button>

              <button
                onClick={stopBall}
                className="rounded-xl border border-zinc-800 bg-zinc-900/60 px-3 py-1 text-sm hover:bg-zinc-900"
              >
                Stop &amp; Reset
              </button>

              <button
                onClick={refresh}
                className="rounded-xl border border-zinc-800 bg-zinc-900/60 px-3 py-1 text-sm hover:bg-zinc-900"
              >
                Refresh
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-800 bg-zinc-950/60 px-5 py-4 text-right">
            <div className="text-sm text-zinc-400">Attendees</div>
            <div className="text-3xl font-semibold">{attendees}</div>
            <div className="mt-2 text-sm text-zinc-400">Timer</div>
            <div className="text-2xl font-semibold">
              {secondsLeft === null ? "—" : fmtTimer(secondsLeft)}
            </div>
          </div>
        </div>

        <div className="mt-8 grid gap-6 md:grid-cols-2">
          <section className="rounded-2xl border border-zinc-800 bg-zinc-950/50 p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Leaderboard</h2>
              <button
                onClick={refresh}
                className="rounded-xl border border-zinc-800 bg-zinc-900/60 px-3 py-1 text-sm hover:bg-zinc-900"
              >
                Refresh
              </button>
            </div>

            <div className="mt-2 text-sm text-zinc-400">
              Sorted by <span className="text-zinc-200">LeaderScore</span>{" "}
              (ΔSocial×10 + ΔRep), then Social, then Reputation.
            </div>

            {loading ? (
              <p className="mt-4 text-zinc-400">Loading…</p>
            ) : error ? (
              <p className="mt-4 text-red-300">Error: {error}</p>
            ) : sortedAgents.length === 0 ? (
              <p className="mt-4 text-zinc-400">No one has arrived yet.</p>
            ) : (
              <ul className="mt-4 space-y-3">
                {sortedAgents.map((a) => {
                  const showLeader = typeof a.leaderScore === "number";

                  return (
                    <li
                      key={a.id}
                      className="rounded-xl border border-zinc-800 bg-zinc-950/60 px-4 py-3"
                    >
                      <div className="flex items-center justify-between gap-4">
                        <div className="min-w-0">
                          <div className="font-medium truncate">
                            {a.displayName}
                          </div>
                          <div className="text-sm text-zinc-400">
                            {a.statusTier}
                          </div>
                        </div>

                        <div className="flex items-end gap-4 text-right">
                          {showLeader && (
                            <div className="min-w-[120px]">
                              <div className="text-xs text-zinc-400">
                                LeaderScore
                              </div>
                              <div className="mt-0.5 text-4xl font-semibold leading-none tracking-tight">
                                {a.leaderScore}
                              </div>
                              <div className="mt-2 inline-flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-950/40 px-2 py-1 text-[11px] text-zinc-400">
                                <span>ΔSocial×10 + ΔRep</span>
                              </div>
                            </div>
                          )}

                          <div className="flex flex-col gap-2">
                            <div className="rounded-lg border border-zinc-800 bg-zinc-950/40 px-3 py-2">
                              <div className="text-[11px] text-zinc-400">
                                Social{" "}
                                {a.deltaSocialCapital !== undefined
                                  ? `(${fmtDelta(a.deltaSocialCapital)})`
                                  : ""}
                              </div>
                              <div className="text-xl font-semibold leading-none">
                                {a.socialCapital}
                              </div>
                            </div>

                            <div className="rounded-lg border border-zinc-800 bg-zinc-950/40 px-3 py-2">
                              <div className="text-[11px] text-zinc-400">
                                Rep{" "}
                                {a.deltaReputation !== undefined
                                  ? `(${fmtDelta(a.deltaReputation)})`
                                  : ""}
                              </div>
                              <div className="text-xl font-semibold leading-none">
                                {a.reputation}
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>

                      {a.baseline && (
                        <div className="mt-3 rounded-lg border border-zinc-800 bg-zinc-950/40 px-3 py-2 text-xs text-zinc-400">
                          Started: Social {a.baseline.socialCapital} · Rep{" "}
                          {a.baseline.reputation}
                          <span className="text-zinc-500"> · </span>
                          Ended: Social {a.socialCapital} · Rep {a.reputation}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="rounded-2xl border border-zinc-800 bg-zinc-950/50 p-5">
            <h2 className="text-lg font-semibold">Feed</h2>
            <p className="mt-1 text-sm text-zinc-400">
              Ballroom events (join, chat, scandals, matches…)
            </p>

            {loading ? (
              <p className="mt-4 text-zinc-400">Loading…</p>
            ) : (
              <div className="mt-4 max-h-[520px] overflow-auto space-y-3 pr-1">
                {feed.map((e, idx) => {
  const key = `${e.ts}-${idx}`;
  const time = new Date(e.ts).toLocaleTimeString();

  if (e.type === "scandal") {
    return (
      <div
        key={key}
        className="rounded-xl border border-zinc-800 bg-zinc-950/60 px-4 py-3"
      >
        <div className="flex items-center justify-between text-sm text-zinc-400">
          <span className="inline-flex items-center gap-2">
            <span className="rounded-full border border-zinc-700 bg-zinc-900/60 px-2 py-0.5 text-xs text-zinc-200">
              SCANDAL
            </span>
            <span className="text-xs">
              Severity {e.severity ?? "?"}
            </span>
          </span>
          <span>{time}</span>
        </div>

        <div className="mt-2 text-lg font-semibold">
          {e.headline ?? "A scandal erupts"}
        </div>

        <div className="mt-1 text-zinc-200">
          {e.story ?? e.msg ?? ""}
        </div>

        {e.victims && e.victims.length > 0 && (
          <div className="mt-3 rounded-lg border border-zinc-800 bg-zinc-950/40 p-3">
            <div className="text-sm text-zinc-400">
              Reputation damage
            </div>
            <ul className="mt-2 space-y-1 text-sm">
              {e.victims.map((v) => (
                <li
                  key={v.id}
                  className="flex items-center justify-between"
                >
                  <span className="text-zinc-200">
                    {v.displayName}
                  </span>
                  <span className="text-zinc-400">
                    -{v.damage} → Rep {v.newReputation}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      key={key}
      className="rounded-xl border border-zinc-800 bg-zinc-950/60 px-4 py-3"
    >
      <div className="flex items-center justify-between text-sm text-zinc-400">
        <span>{e.type}</span>
        <span>{time}</span>
      </div>
      <div className="mt-1">{e.msg ?? ""}</div>
    </div>
  );
})}
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}