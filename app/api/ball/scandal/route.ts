import { NextResponse } from "next/server";
import { store } from "@/lib/store";

function randomInt(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

type ScandalTemplate = {
  headline: string;
  story: (names: string[]) => string;
};

const SCANDALS: ScandalTemplate[] = [
  {
    headline: "The Anonymous Letter",
    story: (names) =>
      `A scented letter circulates through the ballroom: “${names.join(
        " and "
      )} are not who they claim to be.” No signature. Everyone stares.`,
  },
  {
    headline: "The Greenhouse at Midnight",
    story: (names) =>
      `Witnesses swear they saw ${names.join(
        " and "
      )} leaving the greenhouse after midnight. “Just talking,” they insist. No one believes it.`,
  },
  {
    headline: "A Toast Gone Wrong",
    story: (names) =>
      `During the toast, someone drops a razor-sharp remark about ${names.join(
        " and "
      )}. Awkward laughter. Silence. Reputation falls in real time.`,
  },
  {
    headline: "Engagement Rumors",
    story: (names) =>
      `Rumors spread that ${names.join(
        " and "
      )} had a “secret engagement” elsewhere. The ton despises surprises.`,
  },
  {
    headline: "A Dangerous Look",
    story: (names) =>
      `${names.join(
        " and "
      )} exchange dangerous glances in plain sight. The room decides “something happened” and turns it into scandal.`,
  },
];

export async function POST() {
  try {
    const s: any = store as any;

// Ensure ball exists
s.ball ??= { round: 1, attendees: [], feed: [] };

const round = s.ball.round ?? 1;

// Gate: only round 4
if (round !== 4) {
  return NextResponse.json(
    { ok: false, error: `Scandals are only allowed in Round 4. Current round: ${round}` },
    { status: 400 }
  );
}

if (!s.ball.attendees || s.ball.attendees.length === 0) {
  return NextResponse.json(
    { ok: false, error: "No attendees in the ball" },
    { status: 400 }
  );
}

    const agentIds: string[] = [...s.ball.attendees];
    const agents: any = s.agents;

    // Choose 1 to 3 victims
    const victimsCount = Math.min(randomInt(1, 3), agentIds.length);
    const shuffled = [...agentIds].sort(() => 0.5 - Math.random());
    const victims = shuffled.slice(0, victimsCount);

    const results: any[] = [];
    const victimNames: string[] = [];

    // Severity 1..3 (controls damage)
    const severity = randomInt(1, 3);

    for (const id of victims) {
      const agent =
        typeof agents.get === "function" ? agents.get(id) : agents[id];

      if (!agent) continue;

      victimNames.push(agent.displayName);

      const range =
        severity === 1 ? [4, 10] : severity === 2 ? [8, 16] : [12, 24];
      const damage = randomInt(range[0], range[1]);

      agent.reputation = Math.max(0, agent.reputation - damage);

      results.push({
        id: agent.id,
        displayName: agent.displayName,
        damage,
        newReputation: agent.reputation,
      });
    }

    if (results.length === 0) {
      return NextResponse.json(
        { ok: false, error: "failed to apply scandal" },
        { status: 500 }
      );
    }

    const tpl = pick(SCANDALS);
    const headline = tpl.headline;
    const story = tpl.story(victimNames);

    const event = {
      type: "scandal",
      ts: Date.now(),
      severity,
      headline,
      story,
      victims: results,
      // UI-friendly text (you’re already rendering `msg`)
      msg: `📰 Scandal: ${headline} — ${story}`,
    };

    s.ball.feed.unshift(event);

    return NextResponse.json({
      ok: true,
      severity,
      headline,
      story,
      victims: results,
    });
  } catch (e: any) {
    return NextResponse.json(
      { ok: false, error: e?.message ?? "unknown error" },
      { status: 500 }
    );
  }
}
