import { countOf, isolate, type Forms, type Lang } from "@/lib/i18n";
import { plural } from "@/lib/format";

const ASKS: Forms = {
  en: { one: "{n} ask", other: "{n} asks" },
  ar: { zero: "لا طلبات", one: "طلب واحد", two: "طلبان", few: "{n} طلبات", many: "{n} طلبًا", other: "{n} طلب" },
};

const WAITING: Forms = {
  en: { one: "{n} customer wants", other: "{n} customers want" },
  ar: { one: "زبون واحد ينتظر", two: "زبونان ينتظران", few: "{n} زبائن ينتظرون", many: "{n} زبونًا ينتظرون", other: "{n} زبون ينتظرون" },
};

/** Strings for the stock list and the "Share this week" button (slice D). */
const en = {
  empty: "Nothing turned away in the last 7 days. Requests appear here the moment the counter records them.",
  headItem: "Item and the words customers used",
  headAsks: "Asks",
  headLost: "Lost",
  saidAria: "Customers said",
  more: (n: number) => `+${n} more`,
  lessWords: "Show fewer",
  howWords: "How grouped",
  hideWords: "Hide",
  howTitle: "How each word was grouped",
  how: { known: "word heard before", ai: "grouped by AI", fuzzy: "close spelling", new: "new item" },
  times: (n: number) => `×${n}`,
  asks: (n: number) => plural(n, "ask"),
  beforeWeek: (n: number) => `${n} the week before`,
  noneBefore: "none the week before",
  newThisWeek: "new this week",
  monthly: (currency: string, amount: string) => `About ${currency} ${amount} a month if stocked (estimate)`,
  beforeShort: (n: number) => `${n} before`,
  newShort: "new",
  showTop: (n: number) => `Show the top ${n}`,
  showAll: (n: number) => `Show all ${n} items`,
  goneFoot: (n: number) => `${plural(n, "item")} asked for the week before and not since.`,
  methodNote: "Monthly estimate: this week’s asks × price × 4.3 weeks, as if every ask had been a sale.",
  trendNote: (before: string) =>
    ` Rising: 3 or more asks this week and at least twice the weekly average of the ${before}. New: no asks in the ${before}.`,
  weeksBefore: (weeks: number) => (weeks === 1 ? "week before" : `${weeks} weeks before`),
  rising: "Rising",
  newTrend: "New",
  risingDetail: (asks: number, average: string, before: string) =>
    `${plural(asks, "ask")} this week, ${average} a week on average over the ${before}`,
  newDetail: (before: string) => `no asks in the ${before}`,
  noPrice: "no price",
  each: (price: string, estimate: boolean) => `${price} each${estimate ? ", est." : ""}`,
  setPriceAria: (name: string, label: string) => `Set price for ${name}, now ${label}`,
  setPrice: "Set price",
  priceRange: "Enter a price from 0 to 99,999, or leave it empty.",
  priceOf: (name: string, currency: string) => `Price of one ${name} in ${currency}`,
  saving: "Saving…",
  save: "Save",
  markStocked: "Mark stocked",
  stocked: "Stocked ✓",
  stockedOn: (date: string) => `Stocked ${date}`,
  waitingToHear: (n: number) => `${countOf("en", n, WAITING)} a message when it's in. Mark it stocked to send it.`,
  chipMeasuring: "measuring",
  chipTitle: "Requests a week since stocking, against before stocking",
  // ShareWeekButton: the labels and status only; the picture itself stays English.
  share: "Share this week",
  making: "Making the picture…",
  saved: (fileName: string) => `Saved ${fileName} to your downloads.`,
  shareFailed: "Couldn't make the picture on this device. Try again, or take a screenshot of this page instead.",
  nothingToShare: "Nothing to share yet: no requests in the last 7 days.",
  // Merge ("these are the same")
  merge: "Merge…",
  mergeAria: (name: string) => `Merge ${name} into another item`,
  mergeTitle: (name: string) => `Merge “${name}” into…`,
  mergeIntro: (name: string) =>
    `Pick the item it is the same as. Its requests and words move there and “${name}” is removed. Later requests in either spelling go to that item.`,
  mergeFilter: "Find an item",
  mergeNone: "No other item matches.",
  mergeConfirm: (name: string) => `Merge into “${name}”`,
  mergePick: "Pick an item",
  mergeBusy: "Merging…",
  cancel: "Cancel",
  mergeFailed: "The items weren't merged. Check the connection and try again.",
  merged: (source: string, target: string) => `Merged “${source}” into “${target}”.`,
  undoMerge: "Undo",
  undoingMerge: "Undoing…",
  unmerged: "Merge undone.",
  unmergeFailed: "The merge couldn't be undone. Reload the page; the requests are safe on the merged item.",
};

/** "the week before", "the 2 weeks before", ... as the object of "in" / "over". */
function arWeeksBefore(weeks: number): string {
  if (weeks === 1) return "الأسبوع السابق";
  if (weeks === 2) return "الأسبوعين السابقين";
  return `الأسابيع الـ${weeks} السابقة`;
}

const ar: typeof en = {
  empty: "لم يفُتك أي طلب في آخر 7 أيام. تظهر الطلبات هنا لحظة تسجيلها عند الكاشير.",
  headItem: "الصنف والكلمات التي استخدمها الزبائن",
  headAsks: "الطلبات",
  headLost: "الخسارة",
  saidAria: "قال الزبائن",
  more: (n: number) => `${isolate(`+${n}`)} أخرى`,
  lessWords: "عرض أقل",
  howWords: "كيف جُمعت",
  hideWords: "إخفاء",
  howTitle: "كيف جُمعت كل كلمة",
  how: { known: "كلمة سُمعت من قبل", ai: "جمعها الذكاء الاصطناعي", fuzzy: "تهجئة قريبة", new: "صنف جديد" },
  times: (n: number) => isolate(`×${n}`),
  asks: (n: number) => countOf("ar", n, ASKS),
  beforeWeek: (n: number) => `${n} في الأسبوع السابق`,
  noneBefore: "لا شيء في الأسبوع السابق",
  newThisWeek: "جديد هذا الأسبوع",
  monthly: (currency: string, amount: string) => `نحو ${isolate(`${currency} ${amount}`)} شهريًا لو توفّر (تقدير)`,
  beforeShort: (n: number) => `${n} قبله`,
  newShort: "جديد",
  showTop: (n: number) => `اعرض أعلى ${n} فقط`,
  showAll: (n: number) => `اعرض كل الأصناف (${n})`,
  goneFoot: (n: number) => `أصناف طُلبت في الأسبوع السابق ولم تُطلب منذ ذلك: ${n}.`,
  methodNote: "التقدير الشهري: طلبات هذا الأسبوع × السعر × 4.3 أسبوع، على افتراض أن كل طلب كان سيصبح عملية بيع.",
  trendNote: (before: string) =>
    ` في ازدياد: 3 طلبات أو أكثر هذا الأسبوع، وضعف المتوسط الأسبوعي في ${before} على الأقل. جديد: لا طلبات في ${before}.`,
  weeksBefore: arWeeksBefore,
  rising: "في ازدياد",
  newTrend: "جديد",
  risingDetail: (asks: number, average: string, before: string) =>
    `${countOf("ar", asks, ASKS)} هذا الأسبوع، بمتوسط ${average} أسبوعيًا في ${before}`,
  newDetail: (before: string) => `لا طلبات في ${before}`,
  noPrice: "بلا سعر",
  each: (price: string, estimate: boolean) => `${price} للقطعة${estimate ? "، تقديري" : ""}`,
  setPriceAria: (name: string, label: string) => `حدّد سعر ${name}، حاليًا ${label}`,
  setPrice: "حدّد السعر",
  priceRange: "أدخل سعرًا من 0 إلى 99,999، أو اترك الخانة فارغة.",
  priceOf: (name: string, currency: string) => `سعر القطعة من ${name} بـ${currency}`,
  saving: "جارٍ الحفظ…",
  save: "حفظ",
  markStocked: "تحديد كمُوفَّر",
  stocked: "تم التوفير ✓",
  stockedOn: (date: string) => `وُفّر في ${date}`,
  waitingToHear: (n: number) => `${countOf("ar", n, WAITING)} رسالة عند توفّره. حدّده كمُوفَّر لإرسالها.`,
  chipMeasuring: "قيد القياس",
  chipTitle: "الطلبات أسبوعيًا منذ التوفير، مقارنةً بما قبل التوفير",
  share: "شارك هذا الأسبوع",
  making: "جارٍ تجهيز الصورة…",
  saved: (fileName: string) => `حُفظت الصورة ${isolate(fileName)} في مجلد التنزيلات.`,
  shareFailed: "تعذّر تجهيز الصورة على هذا الجهاز. حاول مرة أخرى، أو التقط صورة للشاشة بدلًا من ذلك.",
  nothingToShare: "لا شيء للمشاركة بعد: لا طلبات في آخر 7 أيام.",
  merge: "دمج…",
  mergeAria: (name: string) => `دمج ${name} مع صنف آخر`,
  mergeTitle: (name: string) => `دمج «${name}» مع…`,
  mergeIntro: (name: string) =>
    `اختر الصنف المطابق له. تنتقل طلباته وكلماته إليه ويُحذف «${name}». وتذهب الطلبات اللاحقة بأي من التهجئتين إلى ذلك الصنف.`,
  mergeFilter: "ابحث عن صنف",
  mergeNone: "لا يوجد صنف آخر مطابق.",
  mergeConfirm: (name: string) => `دمج مع «${name}»`,
  mergePick: "اختر صنفًا",
  mergeBusy: "جارٍ الدمج…",
  cancel: "إلغاء",
  mergeFailed: "لم يتم الدمج. تحقق من الاتصال وحاول مرة أخرى.",
  merged: (source: string, target: string) => `دُمج «${source}» مع «${target}».`,
  undoMerge: "تراجع",
  undoingMerge: "جارٍ التراجع…",
  unmerged: "أُلغي الدمج.",
  unmergeFailed: "تعذّر إلغاء الدمج. أعد تحميل الصفحة؛ الطلبات محفوظة في الصنف المدموج.",
};

export const STRINGS = { en, ar } as const satisfies Record<Lang, typeof en>;
