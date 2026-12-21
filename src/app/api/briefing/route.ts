import { aiAvailable, writeBriefing } from "@/lib/server/ai";
import { clientIp } from "@/lib/server/client-ip";
import { sanitizeFacts, templateBriefing, type Briefing, type BriefingFacts } from "@/lib/briefing";

// Rewords facts the browser already has. It never reads shop data, so it can leak nothing.

const BODY_MAX = 2048;
const CACHE_MAX = 200;
const CACHE_TTL_MS = 60 * 60 * 1000;
const AI_CALLS_MAX = 60;
const AI_WINDOW_MS = 10 * 60 * 1000;

const recentByClient = new Map<string, number[]>();
const aiCalls: number[] = [];
const cache = new Map<string, { at: number; briefing: Briefing }>();
const inFlight = new Map<string, Promise<Briefing | undefined>>();

/** At most 10 requests a minute from one address on one server instance. */
function tooMany(key: string): boolean {
  const now = Date.now();
  const recent = (recentByClient.get(key) ?? []).filter((at) => now - at < 60_000);
  recent.push(now);
  recentByClient.set(key, recent);
  if (recentByClient.size > 5000) recentByClient.clear();
  return recent.length > 10;
}

/** At most 60 Bedrock calls per 10 minutes on one server instance; past that the template is served. */
function aiBudgetLeft(): boolean {
  const now = Date.now();
  while (aiCalls.length > 0 && now - aiCalls[0] >= AI_WINDOW_MS) aiCalls.shift();
  return aiCalls.length < AI_CALLS_MAX;
}

function cached(key: string): Briefing | undefined {
  const hit = cache.get(key);
  if (!hit) return undefined;
  if (Date.now() - hit.at >= CACHE_TTL_MS) {
    cache.delete(key);
    return undefined;
  }
  return hit.briefing;
}

function remember(key: string, briefing: Briefing) {
  cache.delete(key);
  while (cache.size >= CACHE_MAX) {
    const oldest = cache.keys().next();
    if (oldest.done) break;
    cache.delete(oldest.value);
  }
  cache.set(key, { at: Date.now(), briefing });
}

async function aiBriefing(key: string, facts: BriefingFacts): Promise<Briefing | undefined> {
  const hit = cached(key);
  if (hit) return hit;
  const pending = inFlight.get(key);
  if (pending) return pending;
  if (!aiBudgetLeft()) return undefined;
  aiCalls.push(Date.now());
  const call = writeBriefing(facts)
    .then((briefing) => {
      if (briefing?.source === "ai") remember(key, briefing);
      return briefing;
    })
    .catch(() => undefined)
    .finally(() => inFlight.delete(key));
  inFlight.set(key, call);
  return call;
}

function reply(status: number, body: object) {
  return Response.json(body, { status, headers: { "cache-control": "no-store" } });
}

export async function POST(request: Request) {
  const client = clientIp(request);
  if (tooMany(client)) {
    return reply(429, { error: "slow_down", message: "That is a lot of requests in a minute. Wait a moment, then try again." });
  }

  if (Number(request.headers.get("content-length") ?? 0) > BODY_MAX) {
    return reply(413, { error: "too_large", message: "That request was too large. Reload the page and try again." });
  }
  let text: string;
  try {
    text = await request.text();
  } catch {
    return reply(400, { error: "bad_request", message: "The request was not readable. Reload the page and try again." });
  }
  if (text.length > BODY_MAX) {
    return reply(413, { error: "too_large", message: "That request was too large. Reload the page and try again." });
  }

  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return reply(400, { error: "bad_request", message: "The request was not readable. Reload the page and try again." });
  }
  const facts = sanitizeFacts(typeof body === "object" && body !== null ? (body as { facts?: unknown }).facts : null);
  if (!facts) {
    return reply(400, { error: "bad_facts", message: "The week's numbers were not readable. Reload the page and try again." });
  }

  if (aiAvailable()) {
    const briefing = await aiBriefing(JSON.stringify(facts), facts);
    if (briefing) return reply(200, { briefing });
  }
  return reply(200, { briefing: templateBriefing(facts) });
}
