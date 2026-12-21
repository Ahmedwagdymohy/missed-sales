import { adminBackend, refreshDemoShop } from "@/lib/server/admin";
import { clientIp } from "@/lib/server/client-ip";
import { aiOn } from "@/lib/server/ai";
import { GroupError, groupSaid, type GroupResult, type Shop } from "@/lib/server/group";
import { cleanSaid, normalizeSaid } from "@/lib/normalize";

const VIA = new Set(["typed", "voice", "repeat"]);
const KEY_PATTERN = /^[A-Za-z0-9_-]{8,64}$/;
const VISITOR_PATTERN = /^[A-Za-z0-9_-]{1,40}$/;
const TIME_PATTERN = /^\d{4}-\d{2}-\d{2}T/;
const DAY = 24 * 60 * 60 * 1000;
const UNDO_WINDOW_MS = 15 * 60 * 1000;
const recentByClient = new Map<string, number[]>();
const keyLookupsByClient = new Map<string, number[]>();
const undosByClient = new Map<string, number[]>();

function overLimit(buckets: Map<string, number[]>, key: string, limit: number): boolean {
  const now = Date.now();
  const recent = (buckets.get(key) ?? []).filter((at) => now - at < 60_000);
  recent.push(now);
  buckets.set(key, recent);
  if (buckets.size > 5000) buckets.clear();
  return recent.length > limit;
}

/** At most 20 new requests a minute from one address on one server instance: enough for a busy counter. */
function tooMany(key: string): boolean {
  return overLimit(recentByClient, key, 20);
}

/** Replays of requests saved offline only look up a key, so they get a looser limit: 120 a minute. */
function tooManyKeyLookups(key: string): boolean {
  return overLimit(keyLookupsByClient, key, 120);
}

/** Undo has its own bucket, 30 a minute, so undoing never eats into recording. */
function tooManyUndos(key: string): boolean {
  return overLimit(undosByClient, key, 30);
}

function timeOf(value: unknown): number | null {
  if (typeof value !== "string" || value.length > 40 || !TIME_PATTERN.test(value)) return null;
  const at = Date.parse(value);
  return Number.isFinite(at) ? at : null;
}

/**
 * When the request was really made, from how long the phone held it (sentAt - askedAt), not from the
 * phone's clock. At most 7 days back, 2 for the demo shop, which clears older visitor requests.
 */
function createdAt(askedAt: unknown, sentAt: unknown, isDemo: boolean): string | null {
  const asked = timeOf(askedAt);
  const sent = timeOf(sentAt);
  if (asked === null || sent === null) return null;
  const age = Math.min(Math.max(sent - asked, 0), (isDemo ? 2 : 7) * DAY);
  return age > 0 ? new Date(Date.now() - age).toISOString() : null;
}

type Backend = ReturnType<typeof adminBackend>;
type GroupedItem = GroupResult["item"];

async function weekCountFor(backend: Backend, itemId: string): Promise<number | null> {
  const weekAgo = new Date(Date.now() - 7 * DAY).toISOString();
  const { count } = await backend
    .from("asks")
    .select("id", { count: "exact", head: true })
    .eq("item_id", itemId)
    .gte("created_at", weekAgo);
  return count ?? null;
}

type DuplicateLookup = { found: Response } | { found: null } | { failed: true };

/** The reply for a request this shop already has under this key, the same shape as a new one. */
async function findDuplicate(backend: Backend, shopId: string, key: string): Promise<DuplicateLookup> {
  const existing = await backend
    .from("asks")
    .select("id, created_at, matched_by, item:items(id, name_en, name_ar)")
    .eq("shop_id", shopId)
    .eq("client_key", key)
    .maybeSingle();
  if (existing.error) {
    console.error("ask key lookup failed", existing.error.code);
    return { failed: true };
  }
  const row = existing.data as unknown as
    | { id: number; created_at: string; matched_by: string; item: GroupedItem | GroupedItem[] | null }
    | null;
  if (!row) return { found: null };
  const item = Array.isArray(row.item) ? (row.item[0] ?? null) : row.item;
  const weekCount = item ? await weekCountFor(backend, item.id) : null;
  return {
    found: reply(200, {
      ask: { id: row.id, created_at: row.created_at },
      item,
      matchedBy: row.matched_by,
      isNew: false,
      weekCount: weekCount ?? 1,
      aiOn: aiOn(),
      duplicate: true,
    }),
  };
}

function reply(status: number, body: object) {
  return Response.json(body, { status, headers: { "cache-control": "no-store" } });
}

/**
 * Deletes an item nothing points at any more. With `keepOwned`, an item the owner has priced or
 * marked stocked stays even when it has no requests left (an undo must not erase the owner's work).
 */
/** Drops an item no request uses, in one statement (see drop_unused_item); keeps owner-priced or stocked items. */
async function dropUnusedItem(backend: Backend, itemId: string): Promise<void> {
  const removed = await backend.rpc("drop_unused_item", { p_item: itemId });
  if (removed.error) console.error("Could not drop unused item", removed.error.code);
}

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return reply(400, { error: "bad_request", message: "The request was not readable. Reload the page and try again." });
  }

  const code = typeof body.code === "string" ? body.code.trim().slice(0, 40) : "";
  const said = typeof body.said === "string" ? cleanSaid(body.said) : "";
  const via = typeof body.via === "string" && VIA.has(body.via) ? body.via : "typed";
  let visitor: string | null = null;
  if (body.visitor !== undefined && body.visitor !== null) {
    if (typeof body.visitor !== "string" || !VISITOR_PATTERN.test(body.visitor)) {
      return reply(400, { error: "bad_visitor", message: "The visitor tag was not valid. Reload the page and try again." });
    }
    visitor = body.visitor;
  }
  const key = typeof body.key === "string" && KEY_PATTERN.test(body.key) ? body.key : null;

  if (!code) return reply(400, { error: "no_shop", message: "This counter link is missing its shop. Scan the QR code again." });
  if (!normalizeSaid(said)) {
    return reply(400, { error: "empty", message: "Type or say what the customer asked for." });
  }

  const client = clientIp(request);
  const slowDown = () =>
    reply(429, { error: "slow_down", message: "That is a lot of requests in a minute. Wait a moment, then try again." });
  // Without a key, the usual limit now. With one, only the looser lookup limit here: a replay of a
  // request already saved is answered before the usual limit, which then counts new requests only.
  if (key ? tooManyKeyLookups(client) : tooMany(client)) return slowDown();

  const backend = adminBackend();
  const shopResult = await backend
    .from("shops")
    .select("id, name, kind, currency, is_demo")
    .eq("counter_code", code)
    .maybeSingle();
  const unavailable = () =>
    reply(503, { error: "unavailable", message: "Couldn't reach the shop's records. Try again in a moment." });
  if (shopResult.error) {
    console.error("shop lookup failed", shopResult.error.code);
    return unavailable();
  }
  const shop = shopResult.data as Shop | null;
  if (!shop) return reply(404, { error: "unknown_shop", message: "This counter link doesn't match a shop. Ask the owner for the current QR code." });

  if (key) {
    const duplicate = await findDuplicate(backend, shop.id, key);
    if ("failed" in duplicate) return unavailable();
    if (duplicate.found) return duplicate.found;
    if (tooMany(client)) return slowDown();
  }

  if (shop.is_demo) {
    void refreshDemoShop().catch((error) => {
      console.error("refreshDemoShop failed", error instanceof Error ? error.message : error);
    });
  }

  const backdatedTo = createdAt(body.askedAt, body.sentAt, shop.is_demo);

  try {
    const grouped = await groupSaid(shop, said);
    const insert = await backend
      .from("asks")
      .insert({
        shop_id: shop.id,
        item_id: grouped.item.id,
        said,
        via,
        matched_by: grouped.matchedBy,
        visitor,
        client_key: key,
        ...(backdatedTo ? { created_at: backdatedTo } : {}),
      })
      .select("id, created_at")
      .single();
    if (insert.error?.code === "23505" && key) {
      // Another send of the same request won the race. Drop the item this one made, if nothing uses it.
      if (grouped.isNew) await dropUnusedItem(backend, grouped.item.id);
      const duplicate = await findDuplicate(backend, shop.id, key);
      if ("found" in duplicate && duplicate.found) return duplicate.found;
      throw new GroupError("Could not find the ask that won the race");
    }
    if (insert.error) throw new GroupError(`Could not save ask: ${insert.error.code}`);

    const weekCount = await weekCountFor(backend, grouped.item.id);

    // aiOn: whether Bedrock answered the last call, so the counter can say honestly how a new word was grouped.
    return reply(201, { ask: insert.data, ...grouped, weekCount: weekCount ?? 1, aiOn: aiOn() });
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    return reply(503, { error: "not_saved", message: "That request wasn't saved. Check the connection and press Record again." });
  }
}

/**
 * Undo from the counter: removes the request this phone sent under `key`, if it is under 15 minutes old.
 * The key is the secret: only the phone that made it knows it. In the sample café the visitor tag must match too.
 */
export async function DELETE(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return reply(400, { error: "bad_request", message: "The request was not readable. Reload the page and try again." });
  }

  const code = typeof body.code === "string" ? body.code.trim().slice(0, 40) : "";
  const key = typeof body.key === "string" && KEY_PATTERN.test(body.key) ? body.key : null;
  let visitor: string | null = null;
  if (body.visitor !== undefined && body.visitor !== null) {
    if (typeof body.visitor !== "string" || !VISITOR_PATTERN.test(body.visitor)) {
      return reply(400, { error: "bad_visitor", message: "The visitor tag was not valid. Reload the page and try again." });
    }
    visitor = body.visitor;
  }

  if (!code) return reply(400, { error: "no_shop", message: "This counter link is missing its shop. Scan the QR code again." });
  if (!key) return reply(400, { error: "bad_key", message: "That request can't be found. Reload the page and try again." });

  if (tooManyUndos(clientIp(request))) {
    return reply(429, { error: "slow_down", message: "That is a lot of requests in a minute. Wait a moment, then try again." });
  }

  const backend = adminBackend();
  const shopResult = await backend.from("shops").select("id, is_demo").eq("counter_code", code).maybeSingle();
  if (shopResult.error) {
    console.error("shop lookup failed", shopResult.error.code);
    return reply(503, { error: "unavailable", message: "Couldn't reach the shop's records. Try again in a moment." });
  }
  const shop = shopResult.data as { id: string; is_demo: boolean } | null;
  if (!shop) return reply(404, { error: "unknown_shop", message: "This counter link doesn't match a shop. Ask the owner for the current QR code." });

  const tooLate = () =>
    reply(404, { error: "too_late", message: "That request can't be undone any more. Ask the owner to remove it." });
  // In the sample café every visitor shares one counter link, so the visitor tag must match as well.
  if (shop.is_demo && !visitor) return tooLate();

  const since = new Date(Date.now() - UNDO_WINDOW_MS).toISOString();
  let remove = backend.from("asks").delete().eq("shop_id", shop.id).eq("client_key", key).gte("created_at", since);
  if (shop.is_demo && visitor) remove = remove.eq("visitor", visitor);
  const removed = await remove.select("id, item_id, matched_by");
  if (removed.error) {
    console.error("ask undo failed", removed.error.code);
    return reply(503, { error: "unavailable", message: "Couldn't reach the shop's records. Try again in a moment." });
  }
  const rows = (removed.data ?? []) as { id: number; item_id: string | null; matched_by: string }[];
  if (rows.length === 0) return tooLate();

  for (const row of rows) {
    // A request that made its own item (new or AI-named) leaves no orphan behind, unless the owner has used it.
    if (row.item_id && (row.matched_by === "new" || row.matched_by === "ai")) await dropUnusedItem(backend, row.item_id);
  }
  return reply(200, { removed: true });
}
