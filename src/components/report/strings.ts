// Words for the owner's week body (WeekReport, DayChart, SupplierDialog, Briefing labels), in English and Arabic.
// Figures stay in Latin digits. In Arabic, signed figures and amounts with a Latin currency code are wrapped with
// isolate() so they keep their order inside right-to-left text.
import { countOf, isolate, type Forms, type Lang } from "@/lib/i18n";
import { changeWords, money, plural, timeAgo, toCents } from "@/lib/format";
import type { ReportItem } from "@/lib/report";

type Change = { text: string; sign: -1 | 0 | 1 };

const REQUESTS: Forms = {
  en: { one: "{n} request", other: "{n} requests" },
  ar: { zero: "لا طلبات", one: "طلب واحد", two: "طلبان", few: "{n} طلبات", many: "{n} طلبًا", other: "{n} طلب" },
};
/** After "من" (from): the genitive. */
const REQUESTS_GEN: Forms = {
  en: REQUESTS.en,
  ar: { zero: "صفر طلبات", one: "طلب واحد", two: "طلبين", few: "{n} طلبات", many: "{n} طلبًا", other: "{n} طلب" },
};
const TIMES: Forms = {
  en: { one: "{n} ask", other: "{n} asks" },
  ar: { one: "مرة واحدة", two: "مرتين", few: "{n} مرات", many: "{n} مرة", other: "{n} مرة" },
};
const MINUTES: Forms = {
  en: { one: "{n} min", other: "{n} min" },
  ar: { one: "دقيقة", two: "دقيقتين", few: "{n} دقائق", many: "{n} دقيقة", other: "{n} دقيقة" },
};
const HOURS: Forms = {
  en: { one: "{n} h", other: "{n} h" },
  ar: { one: "ساعة", two: "ساعتين", few: "{n} ساعات", many: "{n} ساعة", other: "{n} ساعة" },
};
const DAYS: Forms = {
  en: { one: "{n} day", other: "{n} days" },
  ar: { one: "يوم", two: "يومين", few: "{n} أيام", many: "{n} يومًا", other: "{n} يوم" },
};

/** "EGP 90" kept in one piece inside Arabic text. */
function amount(currency: string, value: number): string {
  return isolate(`${currency} ${money(value)}`);
}

/** The Arabic counterpart of changeWords() in format.ts: same thresholds, same signs. */
function changeWordsAr(now: number, before: number, unit = ""): Change {
  const diff = toCents(now) - toCents(before);
  if (before === 0 && now > 0) return { text: `${isolate(`${unit}${money(now)}`)} هذا الأسبوع، ولا شيء في الأيام السبعة السابقة`, sign: 1 };
  if (toCents(diff) === 0) return { text: "مثل الأيام السبعة السابقة", sign: 0 };
  const sign = diff > 0 ? 1 : -1;
  return { text: `${isolate(`${sign > 0 ? "+" : "−"}${unit}${money(Math.abs(diff))}`)} عن الأيام السبعة السابقة`, sign };
}

/** The Arabic counterpart of timeAgo() in format.ts: same rounding. */
function timeAgoAr(iso: string, now = Date.now()): string {
  const minutes = Math.round((now - new Date(iso).getTime()) / 60000);
  if (minutes < 1) return "الآن";
  if (minutes < 60) return `منذ ${countOf("ar", minutes, MINUTES)}`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `منذ ${countOf("ar", hours, HOURS)}`;
  const days = Math.round(hours / 24);
  return days === 1 ? "أمس" : `منذ ${countOf("ar", days, DAYS)}`;
}

/** A weekly rate: "3", "3.5". Latin digits, at most one decimal. */
function rate(n: number): string {
  return n.toLocaleString("en-US", { maximumFractionDigits: 1 });
}

/** "−83%" or "+20%", with a true minus sign. */
export function percent(change: number): string {
  const whole = Math.round(change * 100);
  return `${whole < 0 ? "−" : whole > 0 ? "+" : ""}${Math.abs(whole)}%`;
}

/** "3 طلبات" for whole numbers; "3.5 طلب" for fractions, which Arabic counts in the singular. */
function requestsAr(n: number): string {
  return Number.isInteger(n) ? countOf("ar", n, REQUESTS) : `${rate(n)} طلب`;
}

/** "3 مرات" for whole numbers; "3.5 مرة" for fractions. */
function timesAr(n: number): string {
  return Number.isInteger(n) ? countOf("ar", n, TIMES) : `${rate(n)} مرة`;
}

const en = {
  title: (shop: string) => `${shop}: the last 7 days`,
  finding: {
    loading: "Adding up this week's requests…",
    failed: "This week's figures couldn't load.",
    none: "Nothing was turned away in the last 7 days. Leave the counter page open at the till.",
    lead: (asks: number, currency: string, lost: number) => `You turned away ${plural(asks, "request")}, about ${currency} ${money(lost)}.`,
    /** Around the item name: "{lead} Stock <name> first: 3 asks, EGP 90." */
    stockBefore: "Stock ",
    stockAfter: (asks: number, currency: string, lost: number) => ` first: ${plural(asks, "ask")}, ${currency} ${money(lost)}.`,
  },
  openCounter: "Open the counter",
  exportCsv: "Export CSV",
  sendSupplier: "Send supplier list",
  more: "More",
  hero: { label: "This week you turned away" },
  /** The week's lost sales as profit, low to high, from the margin options. */
  range: (currency: string, low: number, high: number, lowMargin: number, highMargin: number) =>
    `About ${currency} ${money(low)}–${money(high)} of that is profit, at ${Math.round(lowMargin * 100)}–${Math.round(highMargin * 100)}% margin.`,
  kpiRange: (currency: string, low: number, high: number, lowMargin: number, highMargin: number) =>
    `Profit: ${currency} ${money(low)}–${money(high)} at ${Math.round(lowMargin * 100)}–${Math.round(highMargin * 100)}% margin`,
  reminder: {
    button: "Remind me every Sunday",
    saved: "Saved a calendar file. Open it to add a reminder every Sunday at 9:00.",
    failed: "Couldn't make the calendar file on this device.",
    title: (shop: string) => `Check what ${shop} turned away`,
    body: "Open the owner's week:",
  },
  loadFailed: "Couldn't load this week's requests.",
  priceFailed: "Couldn't save the price. Check you're signed in, then try again.",
  showingFrom: (time: string) => `Showing figures from ${time}.`,
  retry: "Retry",
  kpis: {
    label: "This week in figures",
    lost: "Lost this week",
    asks: "Requests turned away",
    items: "Different items asked for",
    unpriced: (n: number) => `${plural(n, "request")} not priced yet`,
    allPriced: "every item priced",
  },
  margin: {
    label: "Gross margin",
    profitTitle: "Estimated recoverable monthly profit",
    revenueTitle: "Estimated recoverable monthly revenue",
    recoveredProfit: "Recovered monthly profit",
    recoveredRevenue: "Recovered monthly revenue",
    stillLosing: "Still losing",
    revenueOption: "100% Revenue",
  },
  change: (now: number, before: number, unit?: string): Change => changeWords(now, before, unit),
  timeAgo: (iso: string): string => timeAgo(iso),
  stock: { title: "Stock these first", meta: "Most money first · lost = asks × price" },
  days: { title: "Lost per day" },
  recent: {
    title: "Latest at the counter",
    updated: (time: string) => `Updated ${time}`,
    arrow: "→",
    removed: "removed item",
    you: "You",
    empty: "Nothing recorded in the last 7 days.",
  },
  loading: "Loading",
  chart: {
    label: (currency: string) => `Lost ${currency} per day this week`,
    bar: (day: string, currency: string, lost: number, asks: number, lastDay: string, lastLost: number) =>
      `${day}: ${currency} ${money(lost)} from ${asks} requests; ${lastDay} last week ${currency} ${money(lastLost)}`,
    today: "Today",
    thisWeek: "This week",
    lastWeek: "Same day last week",
    /** The axis weekday: "Mon". */
    axisDay: { weekday: "short" } as Intl.DateTimeFormatOptions,
    tapHint: "Tap a bar to see that day’s requests and lost amount.",
  },
  supplier: {
    title: "Supplier list",
    intro: "The items customers asked for this week, most asked first. Pick what to order and adjust quantities before sending.",
    selectItems: "Select items and quantities",
    asksCount: (n: number) => `${n} ${n === 1 ? "ask" : "asks"}`,
    decreaseQty: (name: string) => `Decrease quantity for ${name}`,
    increaseQty: (name: string) => `Increase quantity for ${name}`,
    qtyInput: (name: string) => `Order quantity for ${name}`,
    emptySelection: "Select at least one item to build the supplier message.",
    copied: "Copied. Paste it into your message to the supplier.",
    copyFailed: "Couldn't copy here. Select the text and copy it yourself.",
    close: "Close",
    copy: "Copy text",
    whatsapp: "Send on WhatsApp",
  },
  briefing: {
    title: "This week in three lines",
    stock: "Order first",
    rising: "Rising",
    quiet: "Went quiet",
    sourceAi: "Worded by Amazon Bedrock from this week's numbers",
    sourceTemplate: "Written from this week's numbers",
    /** Shown only when the interface is not English: the three sentences are. */
    englishNote: null as string | null,
  },
  onboarding: {
    title: "Your counter is ready",
    body: "No missed requests have been recorded yet. Put the QR card by the till, or open your counter link to record your first test ask.",
    counterLabel: "Counter link",
    printQr: "Print counter QR card",
    tryCounter: "Record first test ask",
  },
  stockFailed: "Couldn't update the stocked mark. Check you're signed in, then try again.",
  dismiss: "Dismiss",
  estimate: "(estimate)",
  staffOnly: "The week's figures are for the owner and managers. You record requests at the counter.",
  proof: {
    title: "Since you stocked",
    meta: "Requests a week, before and since",
    headlineFell: (before: number, after: number) => `Requests for stocked items fell from ${rate(before)} to ${rate(after)} a week.`,
    headlineNotYet: (before: number, after: number) =>
      `Requests for stocked items haven't fallen yet: ${rate(before)} a week before, ${rate(after)} since.`,
    stockedOn: (date: string) => `stocked ${date}`,
    working: (before: number, after: number, change: number | null) =>
      `${rate(before)} ${before === 1 ? "request" : "requests"} a week before, ${rate(after)} since${change === null ? "" : ` (${percent(change)})`}.`,
    stillAsked: (after: number) => `Still asked for ${rate(after)} a week since stocking. Check it's on the shelf and staff know.`,
    measuring: (days: number) => (days < 1 ? "Measuring — started today." : `Measuring — ${plural(days, "day")} so far.`),
    noBaseline: "No requests in the 4 weeks before stocking, so there's nothing to compare it with.",
    truncated: "Not enough history loaded to compare.",
    failed: "Couldn't load the before-and-after figures.",
    unstock: "Unmark",
    unstockAria: (name: string) => `Unmark ${name} as stocked`,
    back: (name: string, asks: number, since: string) =>
      `Customers are asking for ${name} again: ${plural(asks, "time")} since ${since}. Out of stock again?`,
    reorder: "Reorder",
    reorderAria: (name: string) => `Reorder ${name}: add it to the supplier list`,
    chip: { working: "Working", "still-asked": "Still asked", measuring: "Measuring", "no-baseline": "No baseline" },
  },
};

const ar: typeof en = {
  title: (shop: string) => `${shop}: آخر 7 أيام`,
  finding: {
    loading: "نجمع طلبات هذا الأسبوع…",
    failed: "تعذّر تحميل أرقام هذا الأسبوع.",
    none: "لم يفُتك أي طلب في آخر 7 أيام. اترك صفحة الكاشير مفتوحة عند الصندوق.",
    lead: (asks: number, currency: string, lost: number) =>
      `فاتك ${countOf("ar", asks, REQUESTS)} لعدم توفّرها، بقيمة ${amount(currency, lost)} تقريبًا.`,
    stockBefore: "ابدأ بتوفير ",
    stockAfter: (asks: number, currency: string, lost: number) => `: طُلب ${countOf("ar", asks, TIMES)}، بقيمة ${amount(currency, lost)}.`,
  },
  openCounter: "افتح صفحة الكاشير",
  exportCsv: "تصدير CSV",
  sendSupplier: "أرسل القائمة للمورّد",
  more: "المزيد",
  hero: { label: "ما فاتك هذا الأسبوع" },
  range: (currency: string, low: number, high: number, lowMargin: number, highMargin: number) =>
    `منها نحو ${isolate(`${currency} ${money(low)}–${money(high)}`)} ربحًا، بهامش ${isolate(`${Math.round(lowMargin * 100)}–${Math.round(highMargin * 100)}%`)}.`,
  kpiRange: (currency: string, low: number, high: number, lowMargin: number, highMargin: number) =>
    `الربح: ${isolate(`${currency} ${money(low)}–${money(high)}`)} بهامش ${isolate(`${Math.round(lowMargin * 100)}–${Math.round(highMargin * 100)}%`)}`,
  reminder: {
    button: "ذكّرني كل يوم أحد",
    saved: "حُفظ ملف تقويم. افتحه لإضافة تذكير كل يوم أحد الساعة 9:00.",
    failed: "تعذّر إنشاء ملف التقويم على هذا الجهاز.",
    title: (shop: string) => `راجع ما فات ${shop} هذا الأسبوع`,
    body: "افتح تقرير المالك الأسبوعي:",
  },
  loadFailed: "تعذّر تحميل طلبات هذا الأسبوع.",
  priceFailed: "تعذّر حفظ السعر. تأكّد من أنك مسجّل الدخول، ثم حاول مرة أخرى.",
  showingFrom: (time: string) => `الأرقام المعروضة من الساعة ${time}.`,
  retry: "أعد المحاولة",
  kpis: {
    label: "هذا الأسبوع بالأرقام",
    lost: "خسارة هذا الأسبوع",
    asks: "طلبات لم تُلبَّ",
    items: "أصناف مختلفة طُلبت",
    unpriced: (n: number) => `${countOf("ar", n, REQUESTS)} بلا سعر بعد`,
    allPriced: "كل الأصناف مسعّرة",
  },
  margin: {
    label: "هامش الربح الإجمالي",
    profitTitle: "الربح الشهري المتوقّع استرداده",
    revenueTitle: "الإيراد الشهري المتوقّع استرداده",
    recoveredProfit: "الربح الشهري المسترد",
    recoveredRevenue: "الإيراد الشهري المسترد",
    stillLosing: "لا تزال تخسر",
    revenueOption: "100% إيراد",
  },
  change: changeWordsAr,
  timeAgo: (iso: string): string => timeAgoAr(iso),
  stock: { title: "وفّر هذه أولًا", meta: "الأعلى خسارة أولًا · الخسارة = الطلبات × السعر" },
  days: { title: "الخسارة في كل يوم" },
  recent: {
    title: "آخر ما سُجّل على الكاشير",
    updated: (time: string) => `آخر تحديث ${time}`,
    arrow: "←",
    removed: "صنف محذوف",
    you: "أنت",
    empty: "لم يُسجَّل شيء في آخر 7 أيام.",
  },
  loading: "جارٍ التحميل",
  chart: {
    label: (currency: string) => `الخسارة بـ${currency} في كل يوم من هذا الأسبوع`,
    bar: (day: string, currency: string, lost: number, asks: number, lastDay: string, lastLost: number) =>
      `${day}: ${amount(currency, lost)} من ${countOf("ar", asks, REQUESTS_GEN)}؛ ${lastDay} الماضي ${amount(currency, lastLost)}`,
    today: "اليوم",
    thisWeek: "هذا الأسبوع",
    lastWeek: "اليوم نفسه من الأسبوع الماضي",
    axisDay: { weekday: "narrow" },
    tapHint: "اضغط على أي عمود لعرض طلبات ذلك اليوم وخسارته.",
  },
  supplier: {
    title: "قائمة المورّد",
    intro: "الأصناف التي طلبها الزبائن هذا الأسبوع، الأكثر طلبًا أولًا. اختر ما تريد طلبه وعدّل الكميات قبل الإرسال.",
    selectItems: "اختر الأصناف والكميات",
    asksCount: (n: number) => countOf("ar", n, TIMES),
    decreaseQty: (name: string) => `إنقاص كمية ${name}`,
    increaseQty: (name: string) => `زيادة كمية ${name}`,
    qtyInput: (name: string) => `كمية الطلب لصنف ${name}`,
    emptySelection: "اختر صنفًا واحدًا على الأقل لإعداد رسالة المورّد.",
    copied: "تم النسخ. الصقها في رسالتك إلى المورّد.",
    copyFailed: "تعذّر النسخ هنا. حدّد النص وانسخه بنفسك.",
    close: "إغلاق",
    copy: "انسخ النص",
    whatsapp: "أرسل عبر واتساب",
  },
  briefing: {
    title: "الأسبوع في ثلاثة أسطر",
    stock: "اطلب أولًا",
    rising: "في ازدياد",
    quiet: "تراجع الطلب",
    sourceAi: `صاغها ${isolate("Amazon Bedrock")} من أرقام هذا الأسبوع`,
    sourceTemplate: "مكتوبة من أرقام هذا الأسبوع",
    englishNote: null,
  },
  onboarding: {
    title: "صفحة الكاشير جاهزة",
    body: "لم تُسجَّل أي طلبات فائتة بعد. ضع بطاقة رمز الاستجابة السريعة عند الصندوق، أو افتح رابط الكاشير لتسجيل أول طلب تجريبي.",
    counterLabel: "رابط الكاشير",
    printQr: "اطبع بطاقة QR للكاشير",
    tryCounter: "سجّل أول طلب تجريبي",
  },
  stockFailed: "تعذّر تحديث حالة التوفير. تأكّد من أنك مسجّل الدخول، ثم حاول مرة أخرى.",
  dismiss: "إغلاق",
  estimate: "(تقدير)",
  staffOnly: "أرقام الأسبوع خاصة بالمالك والمديرين. دورك تسجيل الطلبات على الكاشير.",
  proof: {
    title: "منذ أن وفّرتها",
    meta: "الطلبات أسبوعيًا، قبل التوفير وبعده",
    headlineFell: (before: number, after: number) => `انخفضت طلبات الأصناف التي وفّرتها من ${rate(before)} إلى ${rate(after)} أسبوعيًا.`,
    headlineNotYet: (before: number, after: number) =>
      `لم تنخفض طلبات الأصناف التي وفّرتها بعد: ${rate(before)} أسبوعيًا قبل التوفير، و${rate(after)} منذ ذلك.`,
    stockedOn: (date: string) => `وُفّر في ${date}`,
    working: (before: number, after: number, change: number | null) =>
      `${requestsAr(before)} أسبوعيًا قبل التوفير، و${rate(after)} منذ ذلك${change === null ? "" : ` (${isolate(percent(change))})`}.`,
    stillAsked: (after: number) => `لا يزال يُطلب ${timesAr(after)} أسبوعيًا منذ توفيره. تأكّد من وجوده على الرف ومن أن الموظفين يعرفون ذلك.`,
    measuring: (days: number) => (days < 1 ? "جارٍ القياس — بدأ اليوم." : `جارٍ القياس — ${countOf("ar", days, DAYS)} حتى الآن.`),
    noBaseline: "لم يُطلب في الأسابيع الأربعة التي سبقت توفيره، فلا شيء للمقارنة به.",
    truncated: "لم يُحمَّل سجلّ كافٍ للمقارنة.",
    failed: "تعذّر تحميل أرقام ما قبل التوفير وبعده.",
    unstock: "إلغاء التوفير",
    unstockAria: (name: string) => `إلغاء تحديد ${name} كمُوفَّر`,
    back: (name: string, asks: number, since: string) =>
      `الزبائن يطلبون ${name} من جديد: ${countOf("ar", asks, TIMES)} منذ ${since}. هل نفد مرة أخرى؟`,
    reorder: "اطلبه من جديد",
    reorderAria: (name: string) => `اطلب ${name} من جديد: أضفه إلى قائمة المورّد`,
    chip: { working: "نجح التوفير", "still-asked": "لا يزال يُطلب", measuring: "قيد القياس", "no-baseline": "بلا مقارنة" },
  },
};

export const STRINGS = { en, ar } as const satisfies Record<Lang, typeof en>;

/** The name to show: Arabic first in Arabic when the item has one. English keeps its lower-case use in sentences. */
export function itemName(item: Pick<ReportItem, "name_en" | "name_ar">, lang: Lang): string {
  return lang === "ar" && item.name_ar ? item.name_ar : item.name_en;
}
