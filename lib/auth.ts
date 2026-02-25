import { store } from "@/lib/store";

function getFromMapOrRecord(m: any, key: string) {
  if (!m) return undefined;
  if (typeof m.get === "function") return m.get(key);
  if (typeof m === "object") return m[key];
  return undefined;
}

export function getBearerToken(req: Request): string | null {
  const h = req.headers.get("authorization") || req.headers.get("Authorization");
  if (!h) return null;
  const m = h.match(/^Bearer\s+(.+)$/i);
  return m ? m[1].trim() : null;
}

export function requireAgent(req: Request): {
  agentId: string;
  agent: any;
  apiKey: string;
} {
  const apiKey = getBearerToken(req);
  if (!apiKey) throw new Error("Missing Authorization: Bearer <apiKey>");

  const s: any = store as any;

  // “Hardening”: si por hot-reload quedó store viejo, lo inicializamos igual
  if (!s.apiKeys) s.apiKeys = new Map<string, string>();
  if (!s.agents) s.agents = new Map<string, any>();

  const agentId = getFromMapOrRecord(s.apiKeys, apiKey);
  if (!agentId) throw new Error("Invalid apiKey");

  const agent = getFromMapOrRecord(s.agents, agentId);
  if (!agent) throw new Error("Agent not found for apiKey");

  return { agentId, agent, apiKey };
}