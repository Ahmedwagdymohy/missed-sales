import type { Metadata } from "next";
import { connection } from "next/server";
import Link from "next/link";
import { Counter } from "@/components/counter/Counter";
import { LangProvider } from "@/components/i18n/LangProvider";
import { langFromRequest } from "@/lib/i18n-server";
import { Mark } from "@/components/Mark";
import { adminBackend, refreshDemoShop } from "@/lib/server/admin";
import { isStarterKind, STARTER_ITEMS } from "@/lib/starter-items";

export const metadata: Metadata = { title: "Counter · Missed Sales" };

type ShopRow = { id: string; name: string; area: string | null; kind: string; currency: string; is_demo: boolean };

export default async function CounterPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await connection();
  const { code } = await params;
  // Words typed on the landing page arrive as ?said=…; they fill the field, and nothing is recorded until Record is pressed.
  const saidParam = (await searchParams).said;
  const initialSaid = typeof saidParam === "string" ? saidParam.replace(/\s+/g, " ").trim().slice(0, 120) : "";
  const backend = adminBackend();
  const shopResult = await backend
    .from("shops")
    .select("id, name, area, kind, currency, is_demo")
    .eq("counter_code", code.slice(0, 40))
    .maybeSingle();
  const shop = shopResult.data as ShopRow | null;

  if (shopResult.error || !shop) {
    return (
      <main className="counter-page">
        <div className="counter-column">
          <Link className="brand" href="/">
            <Mark /> Missed Sales
          </Link>
          <h1 className="counter-title">{shopResult.error ? "The counter can't open right now" : "This counter link doesn't match a shop"}</h1>
          <p className="counter-lead">
            {shopResult.error
              ? "The shop's records didn't answer. Reload the page in a minute."
              : "Ask the owner for the current QR code, or try the sample café's counter."}
          </p>
          <Link className="button button-large button-primary" href="/c/cafe-nour">
            Open the sample café&apos;s counter
          </Link>
        </div>
      </main>
    );
  }

  if (shop.is_demo) await refreshDemoShop().catch(() => undefined);

  const weekAgo = daysAgoIso(7);
  const recent = await backend
    .from("asks")
    .select("item_id, items(name_en, name_ar)")
    .eq("shop_id", shop.id)
    .gte("created_at", weekAgo)
    .limit(2000);
  const counts = new Map<string, { name_en: string; name_ar: string | null; asks: number }>();
  for (const row of (recent.data ?? []) as unknown as { item_id: string; items: { name_en: string; name_ar: string | null } | null }[]) {
    if (!row.items) continue;
    const entry = counts.get(row.item_id) ?? { ...row.items, asks: 0 };
    entry.asks += 1;
    counts.set(row.item_id, entry);
  }
  const frequent = [...counts.values()].sort((a, b) => b.asks - a.asks).slice(0, 8);
  // A shop with no requests this week still gets one-tap chips: the common requests for its kind (none for "other").
  const starters =
    frequent.length === 0 && isStarterKind(shop.kind)
      ? STARTER_ITEMS[shop.kind].slice(0, 8).map((item) => ({ name_en: item.en, name_ar: item.ar }))
      : [];

  const lang = await langFromRequest();

  return (
    <main className="counter-page">
      <LangProvider initial={lang}>
        <Counter code={code} shop={{ name: shop.name, area: shop.area, isDemo: shop.is_demo }} frequent={frequent} starters={starters} initialSaid={initialSaid} />
      </LangProvider>
    </main>
  );
}

function daysAgoIso(days: number): string {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
}
