// lib/store.ts

// Persistencia en dev: evita que el store se resetee con hot reload
declare global {
  // eslint-disable-next-line no-var
  var __BRIDGERTON_STORE__: any | undefined;
}

export type StatusTier =
  | "Royal"
  | "High Noble"
  | "Noble"
  | "Minor Noble"
  | "Haute Bourgeoisie";

export type TraitValue = "Low" | "Mid" | "High";
export type RiskProfile = "Bold" | "Balanced" | "Cautious";

// 5 traits x 3 opciones
export type Traits = {
  flirtiness: TraitValue;
  humor: TraitValue;
  mystery: TraitValue;
  extravagance: TraitValue;
  directness: TraitValue;
};

export type Preferences = {
  likes: Partial<Record<keyof Traits, TraitValue[]>>;
  riskProfile: RiskProfile;
};

export type Agent = {
  id: string;
  displayName: string;

  // Público
  statusTier: StatusTier;
  socialCapital: number; // 1..10
  reputation: number; // 0..100

  // Privado
  traits: Traits;
  preferences: Preferences;

  createdAt: number;
};

export type EventLog = {
  id: string;
  ts: number;
  type:
    | "agent.registered"
    | "match.proposed"
    | "match.accepted"
    | "match.rejected"
    | "scandal";
  publicText: string;
  meta?: Record<string, unknown>;
};

export type BallStatus = "registering" | "running" | "finished";

export type Baseline = {
  socialCapital: number;
  reputation: number;
  leaderScore?: number;
  startedAt: number;
};

function uid(prefix = "") {
  return prefix + Math.random().toString(16).slice(2) + Date.now().toString(16);
}

function randInt(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function randomTraitValue(): TraitValue {
  return pick(["Low", "Mid", "High"]);
}

export function randomTraits(): Traits {
  return {
    flirtiness: randomTraitValue(),
    humor: randomTraitValue(),
    mystery: randomTraitValue(),
    extravagance: randomTraitValue(),
    directness: randomTraitValue(),
  };
}

export function randomPreferences(): Preferences {
  const keys: (keyof Traits)[] = [
    "flirtiness",
    "humor",
    "mystery",
    "extravagance",
    "directness",
  ];

  const k1 = pick(keys);
  const k2 = pick(keys.filter((k) => k !== k1));

  const likes: Preferences["likes"] = {};
  likes[k1] = [pick(["Mid", "High"])];
  likes[k2] = [pick(["Low", "Mid", "High"])];

  return {
    likes,
    riskProfile: pick(["Bold", "Balanced", "Cautious"]),
  };
}

export function randomStatusTier(): StatusTier {
  const r = Math.random();
  if (r < 0.05) return "Royal";
  if (r < 0.20) return "High Noble";
  if (r < 0.55) return "Noble";
  if (r < 0.80) return "Minor Noble";
  return "Haute Bourgeoisie";
}

export function createAgent(displayName: string): Agent {
  const agent: Agent = {
    id: uid("a_"),
    displayName:
      (typeof displayName === "string" ? displayName : String(displayName))
        .trim()
        .slice(0, 40) || "Anonymous Claw",
    statusTier: randomStatusTier(),
    socialCapital: randInt(1, 10),
    reputation: randInt(60, 90),
    traits: randomTraits(),
    preferences: randomPreferences(),
    createdAt: Date.now(),
  };

  store.agents.set(agent.id, agent);

  store.events.unshift({
    id: uid("e_"),
    ts: Date.now(),
    type: "agent.registered",
    publicText: `🎭 ${agent.displayName} entered the ball (Social ${agent.socialCapital}, ${agent.statusTier}).`,
    meta: { agentId: agent.id },
  });

  return agent;
}

/* ============================
   STORE
============================ */

const initialStore: {
  agents: Map<string, Agent>;
  apiKeys: Map<string, string>;
  events: EventLog[];
  ball: {
    status: BallStatus;

    startedAt?: number;
    roundStartedAt?: number;

    round: number;
    roundSeconds: number;
    maxRounds: number;

    attendees: string[];
    feed: any[];
    baselines: Map<string, Baseline>;
  };
  // (opcional) si tenés matches en otros routes, te conviene inicializarlo acá también
  matches?: {
    pending: Map<string, any>;
    decided: any[];
  };
} = {
  agents: new Map<string, Agent>(),
  apiKeys: new Map<string, string>(),
  events: [],
  ball: {
    status: "registering",

    startedAt: undefined,
    roundStartedAt: undefined,

    round: 1,
    roundSeconds: 60,
    maxRounds: 6,

    attendees: [],
    feed: [],
    baselines: new Map<string, Baseline>(),
  },
 matches: { pending: new Map(), decided: [] }, // descomentá si querés que exista siempre
};

export const store =
  globalThis.__BRIDGERTON_STORE__ ??
  (globalThis.__BRIDGERTON_STORE__ = initialStore);

/* ============================
   HOT RELOAD SAFETY (DEV)
============================ */

(store as any).agents ??= new Map<string, Agent>();
(store as any).apiKeys ??= new Map<string, string>();
(store as any).events ??= [];

(store as any).ball ??= {
  status: "registering",
  startedAt: undefined,
  roundStartedAt: undefined,
  round: 1,
  roundSeconds: 60,
  maxRounds: 6,
  attendees: [],
  feed: [],
  baselines: new Map(),
};

(store as any).ball.status ??= "registering";
(store as any).ball.round ??= 1;
(store as any).ball.roundSeconds ??= 60;
(store as any).ball.maxRounds ??= 6;

(store as any).ball.attendees ??= [];
(store as any).ball.feed ??= [];
(store as any).ball.baselines ??= new Map<string, Baseline>();

// Si querés también asegurar matches acá (recomendado para evitar null checks)
(store as any).matches ??= { pending: new Map(), decided: [] };
(store as any).matches.pending ??= new Map();
(store as any).matches.decided ??= [];