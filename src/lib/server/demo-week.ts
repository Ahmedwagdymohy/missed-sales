import "server-only";
import { adminBackend, DEMO_SHOP_ID, refreshDemoShop } from "./admin";
import { buildWeekReport, type ReportAsk, type ReportItem } from "../report";
import { heroWeek, type HeroWeek } from "../hero-week";

const DAY_MS = 24 * 60 * 60 * 1000;
const TIMEOUT_MS = 2500;

async function read(): Promise<HeroWeek | null> {
  // The same hourly date refresh the sample café's other pages run, so the week is never empty from old dates.
  await refreshDemoShop().catch(() => undefined);
  const backend = adminBackend();
  const since = new Date(Date.now() - 15 * DAY_MS).toISOString();
  const [items, asks] = await Promise.all([
    backend.from("items").select("id, name_en, name_ar, price, price_source, known_words").eq("shop_id", DEMO_SHOP_ID),
    backend.from("asks").select("id, item_id, said, via, visitor, created_at").eq("shop_id", DEMO_SHOP_ID).gte("created_at", since).limit(5000),
  ]);
  if (items.error || asks.error) return null;
  const rows = (items.data as ReportItem[]).map((item) => ({ ...item, price: item.price === null ? null : Number(item.price) }));
  return heroWeek(buildWeekReport(rows, asks.data as ReportAsk[]));
}

/**
 * The sample café's week for the landing hero, read on the server so the first HTML holds real figures.
 * Null when the read fails or takes over 2.5 seconds: the page then loads the week in the browser, as before.
 */
export async function loadDemoWeek(): Promise<HeroWeek | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      read(),
      new Promise<null>((resolve) => {
        timer = setTimeout(() => resolve(null), TIMEOUT_MS);
      }),
    ]);
  } catch (error) {
    console.error("Landing week read failed", error instanceof Error ? error.message : "unknown");
    return null;
  } finally {
    clearTimeout(timer);
  }
}
