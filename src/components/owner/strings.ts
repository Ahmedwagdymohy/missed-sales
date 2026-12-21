import type { Forms, Lang } from "@/lib/i18n";

/** Strings for the owner shell (AppShell, OwnerShell) and the demo page around it (slice D). */
const en = {
  // AppShell
  sidebarAria: "Main",
  screensAria: "Screens",
  menu: "Menu",
  close: "Close",
  // Nav
  theWeek: "The week",
  myShift: "My shift",
  counterQr: "Counter QR code",
  team: "Team",
  yourShops: "Your shops",
  counter: "Counter",
  setUpOwn: "Set up your own shop",
  signOut: "Sign out",
  // OwnerShell states
  checkingSignIn: "Checking sign-in…",
  signInTitle: "Sign in to see this shop",
  belongsToOwner: "This page belongs to a shop owner's account.",
  signIn: "Sign in",
  notYourShop: "This shop isn't on your account",
  goToShops: "Go to your shops",
  // Roles
  roleOwner: "Owner",
  roleManager: "Manager",
  roleStaff: "Staff",
  // Demo
  demoMeta: "Maadi, Cairo · sample shop",
  demoNoteBefore: "A sample café with invented requests. Prices are set by the owner, or estimated by AI where marked “est.”.",
  demoNoteLink: "Be a customer at its counter",
  demoNoteAfter: "and your requests appear here within 10 seconds.",
  aiStatus: { checking: "AI grouping: checking", on: "AI grouping: on", off: "AI grouping: off" },
  aiStatusHelp: {
    on: "New words are grouped by Amazon Bedrock, after words heard before and close spellings.",
    off: "Words heard before and close spellings are grouped; other new words become new items the owner can merge.",
  },
};

const ar: typeof en = {
  sidebarAria: "القائمة الرئيسية",
  screensAria: "الشاشات",
  menu: "القائمة",
  close: "إغلاق",
  theWeek: "الأسبوع",
  myShift: "ورديتي",
  counterQr: "رمز QR للكاشير",
  team: "الفريق",
  yourShops: "متاجرك",
  counter: "الكاشير",
  setUpOwn: "أنشئ متجرك",
  signOut: "تسجيل الخروج",
  checkingSignIn: "جارٍ التحقق من تسجيل الدخول…",
  signInTitle: "سجّل الدخول لعرض هذا المتجر",
  belongsToOwner: "هذه الصفحة تخص حساب صاحب متجر.",
  signIn: "تسجيل الدخول",
  notYourShop: "هذا المتجر ليس ضمن حسابك",
  goToShops: "انتقل إلى متاجرك",
  roleOwner: "المالك",
  roleManager: "مدير",
  roleStaff: "موظف",
  demoMeta: "المعادي، القاهرة · متجر تجريبي",
  demoNoteBefore: "مقهى تجريبي بطلبات افتراضية. الأسعار يحددها صاحب المتجر، أو يقدّرها الذكاء الاصطناعي حيث تظهر كلمة «تقديري».",
  demoNoteLink: "جرّب دور الزبون عند كاشيره",
  demoNoteAfter: "وستظهر طلباتك هنا خلال 10 ثوانٍ.",
  aiStatus: { checking: "التجميع بالذكاء الاصطناعي: جارٍ التحقق", on: "التجميع بالذكاء الاصطناعي: يعمل", off: "التجميع بالذكاء الاصطناعي: متوقف" },
  aiStatusHelp: {
    on: "تُجمَّع الكلمات الجديدة عبر Amazon Bedrock، بعد الكلمات المسموعة من قبل والتهجئات القريبة.",
    off: "تُجمَّع الكلمات المسموعة من قبل والتهجئات القريبة، وتصبح الكلمات الجديدة الأخرى أصنافًا جديدة يمكن للمالك دمجها.",
  },
};

export const STRINGS = { en, ar } as const satisfies Record<Lang, typeof en>;

/** "{key}" placeholders filled in order of the object given. */
export function fill(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => values[key] ?? match);
}

export const REQUESTS: Forms = {
  en: { one: "{n} request", other: "{n} requests" },
  ar: { zero: "لا طلبات", one: "طلب واحد", two: "طلبان", few: "{n} طلبات", many: "{n} طلبًا", other: "{n} طلب" },
};

/** StaffHome: a team member's own shift, with no money anywhere. */
const staffEn = {
  title: "My shift",
  lead: "Record what customers ask for and you don't have. The owner sees the totals.",
  openCounter: "Open the counter",
  counterLink: "Your counter link",
  recorded: "You recorded {today} today, {week} this week.",
  recentTitle: "Your last requests",
  empty: "Nothing recorded yet. When a customer asks for something you don't have, add it on the counter page.",
  loading: "Loading your requests…",
  error: "Couldn't load your requests. Check the connection and try again.",
  retry: "Try again",
  refresh: "Refresh",
  unmatched: "Not matched yet",
};
const staffAr: typeof staffEn = {
  title: "ورديتي",
  lead: "سجّل ما يطلبه الزبائن ولا يتوفر لديكم. يرى صاحب المتجر الإجماليات.",
  openCounter: "افتح الكاشير",
  counterLink: "رابط الكاشير الخاص بك",
  recorded: "سجّلت {today} اليوم، و{week} هذا الأسبوع.",
  recentTitle: "آخر طلباتك",
  empty: "لم تسجّل شيئًا بعد. عندما يطلب زبون شيئًا غير متوفر، أضفه في صفحة الكاشير.",
  loading: "جارٍ تحميل طلباتك…",
  error: "تعذّر تحميل طلباتك. تحقق من الاتصال وحاول مرة أخرى.",
  retry: "حاول مرة أخرى",
  refresh: "تحديث",
  unmatched: "لم يُطابَق بعد",
};
export const STAFF_STRINGS = { en: staffEn, ar: staffAr } as const satisfies Record<Lang, typeof staffEn>;

/** TeamPage: invites, pending invites and members (owner only). */
const teamEn = {
  title: "Team",
  lead: "Invite a manager to run the week with you, or staff to record requests under their own name.",
  ownerOnly: "Only the owner manages the team.",
  inviteTitle: "Invite someone",
  inviteManager: "Invite a manager",
  inviteStaff: "Invite staff",
  inviteManagerHint: "Managers see the week, set prices and mark items stocked.",
  inviteStaffHint: "Staff record requests and see only their own.",
  creating: "Creating the link…",
  linkLabel: "Invite link",
  copy: "Copy link",
  copied: "Link copied.",
  copyFailed: "Couldn't copy. Select the link and copy it by hand.",
  share: "Share",
  shareText: "Join {shop} on Missed Sales",
  linkNote: "Works once, for 7 days. Anyone with this link can join, so send it only to them.",
  pendingTitle: "Pending invites",
  pendingEmpty: "No invites waiting.",
  expires: "expires {date}",
  revoke: "Revoke",
  revoked: "Invite revoked.",
  membersTitle: "Members",
  membersMeta: "Recorded this week",
  you: "You",
  noName: "Team member",
  remove: "Remove",
  removeConfirm: "Remove {name} from this shop?",
  removeYes: "Yes, remove",
  cancel: "Cancel",
  removed: "{name} was removed.",
  noMembers: "No one else yet. Invite a manager or staff above.",
  counterLink: "Counter link (no sign-in): {n}",
  former: "Requests by former team members: {n}",
  loading: "Loading the team…",
  error: "Couldn't load the team. Check the connection and try again.",
  actionError: "That didn't work. Check the connection and try again.",
  retry: "Try again",
};
const teamAr: typeof teamEn = {
  title: "الفريق",
  lead: "ادعُ مديرًا ليتابع الأسبوع معك، أو موظفين ليسجّلوا الطلبات بأسمائهم.",
  ownerOnly: "صاحب المتجر وحده يدير الفريق.",
  inviteTitle: "ادعُ شخصًا",
  inviteManager: "ادعُ مديرًا",
  inviteStaff: "ادعُ موظفًا",
  inviteManagerHint: "يرى المدير الأسبوع، ويحدد الأسعار، ويعلّم الأصناف المتوفرة.",
  inviteStaffHint: "يسجّل الموظف الطلبات ولا يرى إلا طلباته.",
  creating: "جارٍ إنشاء الرابط…",
  linkLabel: "رابط الدعوة",
  copy: "انسخ الرابط",
  copied: "تم نسخ الرابط.",
  copyFailed: "تعذّر النسخ. حدّد الرابط وانسخه يدويًا.",
  share: "مشاركة",
  shareText: "انضم إلى {shop} على Missed Sales",
  linkNote: "يعمل مرة واحدة، لمدة 7 أيام. أي شخص لديه هذا الرابط يمكنه الانضمام، فأرسله إلى الشخص المقصود فقط.",
  pendingTitle: "دعوات بانتظار القبول",
  pendingEmpty: "لا توجد دعوات معلّقة.",
  expires: "تنتهي {date}",
  revoke: "إلغاء الدعوة",
  revoked: "أُلغيت الدعوة.",
  membersTitle: "الأعضاء",
  membersMeta: "ما سجّلوه هذا الأسبوع",
  you: "أنت",
  noName: "عضو في الفريق",
  remove: "إزالة",
  removeConfirm: "إزالة {name} من هذا المتجر؟",
  removeYes: "نعم، أزِل",
  cancel: "إلغاء",
  removed: "تمت إزالة {name}.",
  noMembers: "لا أحد غيرك بعد. ادعُ مديرًا أو موظفًا من الأعلى.",
  counterLink: "رابط الكاشير (دون تسجيل دخول): {n}",
  former: "طلبات أعضاء سابقين في الفريق: {n}",
  loading: "جارٍ تحميل الفريق…",
  error: "تعذّر تحميل الفريق. تحقق من الاتصال وحاول مرة أخرى.",
  actionError: "لم ينجح ذلك. تحقق من الاتصال وحاول مرة أخرى.",
  retry: "حاول مرة أخرى",
};
export const TEAM_STRINGS = { en: teamEn, ar: teamAr } as const satisfies Record<Lang, typeof teamEn>;

/** JoinInvite: the page an invite link opens. */
const joinEn = {
  checking: "Checking the invite…",
  invitedAs: "{shop} invited you as {role}",
  signedOutLead: "Create an account or sign in, then you'll join the shop.",
  createAccount: "Create an account",
  haveAccount: "I have an account",
  nameLabel: "Your name",
  nameHint: "The owner sees it next to the requests you record.",
  nameError: "Enter a name of up to 80 characters.",
  join: "Join {shop}",
  joining: "Joining…",
  signedInAs: "Signed in as {email}.",
  notYou: "Not you? Sign out",
  invalidTitle: "This invite link doesn't work",
  invalidBody: "Check you copied the whole link, or ask the owner for a new one.",
  usedTitle: "This invite has already been used",
  usedBody: "Each invite works once. Ask the owner of {shop} for a new link.",
  expiredTitle: "This invite has expired",
  expiredBody: "Invites last 7 days. Ask the owner of {shop} for a new link.",
  notAllowed: "You can't join this shop with this account.",
  signInAgain: "Your sign-in has ended. Sign in again, then open the link.",
  error: "Couldn't reach the shop. Check the connection and try again.",
  retry: "Try again",
  home: "Go to the home page",
  yourShops: "Go to your shops",
  theShop: "the shop",
};
const joinAr: typeof joinEn = {
  checking: "جارٍ التحقق من الدعوة…",
  invitedAs: "دعاك {shop} للانضمام بدور {role}",
  signedOutLead: "أنشئ حسابًا أو سجّل الدخول، ثم تنضم إلى المتجر.",
  createAccount: "أنشئ حسابًا",
  haveAccount: "لديّ حساب",
  nameLabel: "اسمك",
  nameHint: "يراه صاحب المتجر بجانب الطلبات التي تسجّلها.",
  nameError: "أدخل اسمًا لا يزيد على 80 حرفًا.",
  join: "انضم إلى {shop}",
  joining: "جارٍ الانضمام…",
  signedInAs: "مسجّل الدخول باسم {email}.",
  notYou: "لست أنت؟ سجّل الخروج",
  invalidTitle: "رابط الدعوة هذا لا يعمل",
  invalidBody: "تأكد من نسخ الرابط كاملًا، أو اطلب رابطًا جديدًا من صاحب المتجر.",
  usedTitle: "استُخدمت هذه الدعوة من قبل",
  usedBody: "كل دعوة تعمل مرة واحدة. اطلب رابطًا جديدًا من صاحب {shop}.",
  expiredTitle: "انتهت صلاحية هذه الدعوة",
  expiredBody: "تبقى الدعوات صالحة 7 أيام. اطلب رابطًا جديدًا من صاحب {shop}.",
  notAllowed: "لا يمكنك الانضمام إلى هذا المتجر بهذا الحساب.",
  signInAgain: "انتهت جلسة الدخول. سجّل الدخول مرة أخرى ثم افتح الرابط.",
  error: "تعذّر الوصول إلى المتجر. تحقق من الاتصال وحاول مرة أخرى.",
  retry: "حاول مرة أخرى",
  home: "انتقل إلى الصفحة الرئيسية",
  yourShops: "انتقل إلى متاجرك",
  theShop: "المتجر",
};
export const JOIN_STRINGS = { en: joinEn, ar: joinAr } as const satisfies Record<Lang, typeof joinEn>;

/** "Owner", "Manager" or "Staff" in the chosen language. */
export function roleLabel(lang: Lang, role: "owner" | "manager" | "staff"): string {
  const t = STRINGS[lang];
  return role === "owner" ? t.roleOwner : role === "manager" ? t.roleManager : t.roleStaff;
}
