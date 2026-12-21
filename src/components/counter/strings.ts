import { countOf, type Lang } from "@/lib/i18n";
import { MATCHED_BY_LABELS, type Matched } from "@/lib/report";
import { plural } from "@/lib/format";
import type { ShopRole } from "@/lib/team";


function howLabels(lang: Lang): Record<Matched, string> {
  const labels = MATCHED_BY_LABELS[lang];
  return {
    known: `${labels.known}.`,
    ai: `${labels.ai}.`,
    fuzzy: `${labels.fuzzy}.`,
    new: `${labels.new}.`,
  };
}

/** "Asked for N times": the part in bold is `count`. */
type Asked = { lead: string; count: string; tail: string };

const en = {
  offline: "You're offline. Requests are saved on this phone and sent when you're back online, with this page open.",
  demoBefore:
    "This is the counter of Café Nour, a sample café. A customer just asked for something it doesn't have: type it in any language, or say it. Do it three times, then ",
  demoLink: "open the owner's week",
  demoAfter: ".",
  title: "What did they ask for?",
  saidLabel: "What the customer asked for, in any language",
  placeholder: "oat milk, leche de avena, a brand…",
  sayIt: "Say it",
  listening: "Listening…",
  listenIn: "Listen in",
  hint: "Any language or spelling. Similar requests are grouped for the owner.",
  record: "Record",
  recording: "Recording…",
  empty: "Type or say what the customer asked for.",
  recorded: "Recorded",
  how: howLabels("en"),
  asked: (n: number): Asked => ({ lead: "Asked for ", count: String(n), tail: ` ${n === 1 ? "time" : "times"} in the last 7 days.` }),
  queued: "Saved on this phone. It will send when you're back online, with this page open.",
  queuedOnline: "Saved on this phone. The server didn't answer, so it will try again shortly, with this page open.",
  notStoredOnline: "The server didn't answer, and this phone couldn't store the request. Press Record again in a moment.",
  notStored: "No connection, and this phone couldn't store the request. Keep this page open and press Record again when you're back online.",
  gaveUp: "It couldn't be sent for 24 hours, so it was dropped. Record it again if the customer still wants it.",
  refused: "The server refused this request.",
  couldntSend: "Couldn't send",
  openQuote: "“",
  closeQuote: "”",
  frequentTitle: "Asked again? One tap",
  shiftTitle: "Recorded on this phone",
  waiting: (n: number): string => `${plural(n, "request")} waiting to send`,
  retrySoon: "· trying again shortly",
  retryOnline: "· they'll go when you're back online",
  nothingYet: "Nothing yet this shift.",
  arrow: "→",
  sending: "Sending…",
  waitingToSend: "Waiting to send",
  couldntSendColon: "Couldn't send:",
  logAnother: "Log another",
  ownerLink: "See it in the owner's week",
  undo: "Undo",
  undoFor: (said: string): string => `Undo “${said}”`,
  undoing: "Undoing…",
  undone: "Undone",
  undoneAnnounce: (said: string): string => `Undone. “${said}” won't count.`,
  undoNetwork: "Couldn't undo: no connection. Try again.",
  recordingAs: "Recording as",
  roles: { owner: "Owner", manager: "Manager", staff: "Staff" } as Record<ShopRole, string>,
};

const ar: typeof en = {
  offline: "أنت غير متصل الآن. تُحفظ الطلبات على هذا الهاتف وتُرسَل عند عودة الاتصال، ما دامت هذه الصفحة مفتوحة.",
  demoBefore:
    "هذه شاشة الكاشير في مقهى نور، وهو مقهى تجريبي. طلب زبون للتو شيئًا غير متوفر: اكتبه بأي لغة، أو قله بصوتك. كرّر ذلك ثلاث مرات، ثم ",
  demoLink: "افتح تقرير المالك الأسبوعي",
  demoAfter: ".",
  title: "ماذا طلب الزبون؟",
  saidLabel: "ما طلبه الزبون، بأي لغة",
  placeholder: "حليب شوفان، oat milk، اسم ماركة…",
  sayIt: "تحدّث",
  listening: "أستمع…",
  listenIn: "الاستماع بلغة",
  hint: "بأي لغة وبأي تهجئة. نجمع الطلبات المتشابهة معًا ليراها المالك.",
  record: "سجّل",
  recording: "جارٍ التسجيل…",
  empty: "اكتب ما طلبه الزبون أو قله بصوتك.",
  recorded: "سُجّل",
  how: howLabels("ar"),
  asked: (n: number): Asked => ({
    lead: "طُلب ",
    count: countOf("ar", n, {
      en: { one: "{n} time", other: "{n} times" },
      ar: { one: "مرة واحدة", two: "مرتين", few: "{n} مرات", many: "{n} مرة", other: "{n} مرة" },
    }),
    tail: " خلال آخر 7 أيام.",
  }),
  queued: "حُفظ على هذا الهاتف، وسيُرسَل عند عودة الاتصال ما دامت هذه الصفحة مفتوحة.",
  queuedOnline: "حُفظ على هذا الهاتف. لم يردّ الخادم، لذا سنعيد المحاولة بعد قليل ما دامت هذه الصفحة مفتوحة.",
  notStoredOnline: "لم يردّ الخادم، ولم يتمكن هذا الهاتف من حفظ الطلب. اضغط «سجّل» مرة أخرى بعد لحظات.",
  notStored: "لا يوجد اتصال، ولم يتمكن هذا الهاتف من حفظ الطلب. أبقِ هذه الصفحة مفتوحة واضغط «سجّل» مرة أخرى عند عودة الاتصال.",
  gaveUp: "تعذّر إرساله طوال 24 ساعة، فحُذف. سجّله من جديد إن كان الزبون لا يزال يريده.",
  refused: "رفض الخادم هذا الطلب.",
  couldntSend: "تعذّر إرسال",
  openQuote: "«",
  closeQuote: "»",
  frequentTitle: "طُلب مرة أخرى؟ بلمسة واحدة",
  shiftTitle: "ما سُجّل على هذا الهاتف",
  waiting: (n: number): string =>
    countOf("ar", n, {
      en: { one: "{n} request waiting to send", other: "{n} requests waiting to send" },
      ar: {
        one: "طلب واحد بانتظار الإرسال",
        two: "طلبان بانتظار الإرسال",
        few: "{n} طلبات بانتظار الإرسال",
        many: "{n} طلبًا بانتظار الإرسال",
        other: "{n} طلب بانتظار الإرسال",
      },
    }),
  retrySoon: "· نعيد المحاولة بعد قليل",
  retryOnline: "· ستُرسَل عند عودة الاتصال",
  nothingYet: "لا شيء بعد في هذه الوردية.",
  arrow: "←",
  sending: "جارٍ الإرسال…",
  waitingToSend: "بانتظار الإرسال",
  couldntSendColon: "تعذّر الإرسال:",
  logAnother: "سجّل طلبًا آخر",
  ownerLink: "شاهده في تقرير المالك الأسبوعي",
  undo: "تراجع",
  undoFor: (said: string): string => `تراجع عن «${said}»`,
  undoing: "جارٍ التراجع…",
  undone: "أُلغي",
  undoneAnnounce: (said: string): string => `أُلغي «${said}» ولن يُحتسب.`,
  undoNetwork: "تعذّر التراجع لعدم وجود اتصال. حاول مرة أخرى.",
  recordingAs: "تسجّل باسم",
  roles: { owner: "المالك", manager: "المدير", staff: "الموظف" },
};

export const STRINGS = { en, ar } as const satisfies Record<Lang, unknown>;
