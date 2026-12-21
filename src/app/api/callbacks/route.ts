import { adminBackend } from "@/lib/server/admin";
import { clientIp } from "@/lib/server/client-ip";
import { cleanPhone } from "@/lib/callback";

// "Tell me when it's back": the counter gives a customer's number for a request it has just recorded.
// The request's key is the proof: only the phone that recorded it knows it. Numbers are never stored for the
// sample café, and nothing here reads a number back: the owner sees them on the owner's week only.

const KEY_PATTERN = /^[A-Za-z0-9_-]{8,64}$/;
/** A number can be added (or removed) up to this long after the request was recorded. */
const WINDOW_MS = 30 * 60 * 1000;
const byClient = new Map<string, number[]>();

/** At most 20 a minute from one address on one server instance, in its own bucket. */
function tooMany(key: string): boolean {
  const now = Date.now();
  const recent = (byClient.get(key) ?? []).filter((at) => now - at < 60_000);
  recent.push(now);
  byClient.set(key, recent);
  if (byClient.size > 5000) byClient.clear();
  return recent.length > 20;
}

function reply(status: number, body: object) {
  return Response.json(body, { status, headers: { "cache-control": "no-store" } });
}

type Found = { error: Response } | { shop: { id: string; currency: string }; askId: number };

/** The shop and the request behind a counter code and key, or the reply to send instead. */
async function findAsk(body: Record<string, unknown>, request: Request): Promise<Found> {
  const code = typeof body.code === "string" ? body.code.trim().slice(0, 40) : "";
  const key = typeof body.key === "string" && KEY_PATTERN.test(body.key) ? body.key : null;
  if (!code) return { error: reply(400, { error: "no_shop", message: "This counter link is missing its shop. Scan the QR code again." }) };
  if (!key) return { error: reply(400, { error: "bad_key", message: "That request can't be found. Record it again, then add the number." }) };
  if (tooMany(clientIp(request))) {
    return { error: reply(429, { error: "slow_down", message: "That is a lot in a minute. Wait a moment, then try again." }) };
  }

  const backend = adminBackend();
  const unavailable = { error: reply(503, { error: "unavailable", message: "Couldn't reach the shop's records. Try again in a moment." }) };
  const shopResult = await backend.from("shops").select("id, currency, is_demo").eq("counter_code", code).maybeSingle();
  if (shopResult.error) {
    console.error("shop lookup failed", shopResult.error.code);
    return unavailable;
  }
  const shop = shopResult.data as { id: string; currency: string; is_demo: boolean } | null;
  if (!shop) return { error: reply(404, { error: "unknown_shop", message: "This counter link doesn't match a shop. Ask the owner for the current QR code." }) };
  if (shop.is_demo) {
    return { error: reply(400, { error: "demo", message: "The sample café doesn't keep phone numbers." }) };
  }

  const since = new Date(Date.now() - WINDOW_MS).toISOString();
  const ask = await backend.from("asks").select("id").eq("shop_id", shop.id).eq("client_key", key).gte("created_at", since).maybeSingle();
  if (ask.error) {
    console.error("ask lookup failed", ask.error.code);
    return unavailable;
  }
  const askRow = ask.data as { id: number } | null;
  if (!askRow) {
    return { error: reply(404, { error: "too_late", message: "That request can't be found any more. Record it again, then add the number." }) };
  }
  return { shop: { id: shop.id, currency: shop.currency }, askId: askRow.id };
}

async function readBody(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const body: unknown = await request.json();
    return body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** Saves (or replaces) the number for one request. */
export async function POST(request: Request) {
  const body = await readBody(request);
  if (!body) return reply(400, { error: "bad_request", message: "The request was not readable. Reload the page and try again." });
  const lang = body.lang === "ar" ? "ar" : "en";
  if (typeof body.phone !== "string") {
    return reply(400, { error: "bad_phone", message: "Type the customer's phone number." });
  }

  const found = await findAsk(body, request);
  if ("error" in found) return found.error;

  const phone = cleanPhone(body.phone, found.shop.currency);
  if (!phone) {
    return reply(400, {
      error: "bad_phone",
      message: "That doesn't look like a phone number. Type it with the country code, like +20 100 123 4567.",
    });
  }

  const saved = await adminBackend()
    .from("callbacks")
    .upsert({ shop_id: found.shop.id, ask_id: found.askId, phone, lang }, { onConflict: "ask_id" })
    .select("id")
    .single();
  if (saved.error) {
    console.error("callback save failed", saved.error.code);
    return reply(503, { error: "not_saved", message: "The number wasn't saved. Check the connection and try again." });
  }
  return reply(201, { saved: true });
}

/** Removes the number given for one request: the customer changed their mind, or it was typed wrong. */
export async function DELETE(request: Request) {
  const body = await readBody(request);
  if (!body) return reply(400, { error: "bad_request", message: "The request was not readable. Reload the page and try again." });
  const found = await findAsk(body, request);
  if ("error" in found) return found.error;
  const removed = await adminBackend().from("callbacks").delete().eq("ask_id", found.askId);
  if (removed.error) {
    console.error("callback remove failed", removed.error.code);
    return reply(503, { error: "unavailable", message: "Couldn't reach the shop's records. Try again in a moment." });
  }
  return reply(200, { removed: true });
}
