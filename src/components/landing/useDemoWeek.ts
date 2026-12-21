"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { backend, DEMO_SHOP_ID } from "@/lib/backend";
import { buildWeekReport, type ReportAsk, type ReportItem } from "@/lib/report";

/** The sample café's last two weeks, read as anon (its rows are public). */
export function useDemoWeek() {
  const [items, setItems] = useState<ReportItem[] | null>(null);
  const [asks, setAsks] = useState<ReportAsk[]>([]);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    const since = new Date(Date.now() - 15 * 24 * 60 * 60 * 1000).toISOString();
    const [itemRows, askRows] = await Promise.all([
      backend().from("items").select("id, name_en, name_ar, price, price_source, known_words").eq("shop_id", DEMO_SHOP_ID),
      backend().from("asks").select("id, item_id, said, via, visitor, created_at").eq("shop_id", DEMO_SHOP_ID).gte("created_at", since).limit(5000),
    ]);
    if (itemRows.error || askRows.error) {
      setFailed(true);
      return;
    }
    setFailed(false);
    setItems((itemRows.data as ReportItem[]).map((item) => ({ ...item, price: item.price === null ? null : Number(item.price) })));
    setAsks(askRows.data as ReportAsk[]);
  }, []);

  useEffect(() => {
    let active = true;
    const run = () => active && load();
    run();
    return () => {
      active = false;
    };
  }, [load]);

  const report = useMemo(() => (items ? buildWeekReport(items, asks) : null), [items, asks]);
  return { items, report, failed, reload: load };
}
