"use client";
import { useState } from "react";
import { callbackMessage, maskPhone, summarize, waLink, type Callback } from "@/lib/callback";
import { countOf, dateIn, type Forms, type Lang } from "@/lib/i18n";
import type { ReportItem } from "@/lib/report";
import { useLang } from "@/components/i18n/useLang";

/** A callback as the owner's week shows it: `mine` marks the visitor's own in the sample café. */
export type ShownCallback = Callback & { mine?: boolean };

const ASKED_TO_HEAR: Forms = {
  en: { one: "{n} customer asked to hear when it's in", other: "{n} customers asked to hear when it's in" },
  ar: {
    one: "زبون واحد طلب أن نخبره عند توفّره",
    two: "زبونان طلبا أن نخبرهما عند توفّره",
    few: "{n} زبائن طلبوا أن نخبرهم عند توفّره",
    many: "{n} زبونًا طلبوا أن نخبرهم عند توفّره",
    other: "{n} زبون طلبوا أن نخبرهم عند توفّره",
  },
};

const STRINGS = {
  en: {
    asked: (n: number) => countOf("en", n, ASKED_TO_HEAR),
    cameBackOf: (back: number, told: number) => `${back} of ${told} came back`,
    tell: "Message on WhatsApp",
    tellAria: (phone: string) => `Message ${phone} on WhatsApp`,
    told: (date: string) => `Told ${date}`,
    cameBack: "Came back",
    remove: "Remove",
    removeAria: (phone: string) => `Remove ${phone}`,
    language: { en: "English", ar: "Arabic" } as Record<Lang, string>,
    you: "You",
    askedOn: (date: string) => `asked ${date}`,
    note: "Numbers are kept 30 days from when they were given, then deleted. They are never exported.",
    demoNote: "Sample café, invented numbers: nothing is sent. In your shop this button opens WhatsApp with this message ready:",
    failed: "Couldn't save that. Check you're signed in, then try again.",
  },
  ar: {
    asked: (n: number) => countOf("ar", n, ASKED_TO_HEAR),
    cameBackOf: (back: number, told: number) => `عاد ${back} من ${told}`,
    tell: "راسله على واتساب",
    tellAria: (phone: string) => `راسل ${phone} على واتساب`,
    told: (date: string) => `أُبلغ في ${date}`,
    cameBack: "عاد للشراء",
    remove: "احذف",
    removeAria: (phone: string) => `احذف ${phone}`,
    language: { en: "الإنجليزية", ar: "العربية" } as Record<Lang, string>,
    you: "أنت",
    askedOn: (date: string) => `طلب في ${date}`,
    note: "تُحفظ الأرقام 30 يومًا من تاريخ إعطائها ثم تُحذف، ولا تُصدَّر أبدًا.",
    demoNote: "مقهى تجريبي بأرقام وهمية: لا يُرسَل شيء. في متجرك يفتح هذا الزر واتساب وفيه هذه الرسالة جاهزة:",
    failed: "تعذّر الحفظ. تأكّد من أنك مسجّل الدخول، ثم حاول مرة أخرى.",
  },
};

type Props = {
  item: ReportItem;
  shopName: string;
  callbacks: readonly ShownCallback[];
  isDemo: boolean;
  /** Absent for viewers who can't act (never the case today: only owners, managers and the demo see this). */
  onTell?: (callback: ShownCallback) => Promise<boolean>;
  onCameBack?: (callback: ShownCallback, on: boolean) => Promise<boolean>;
  onRemove?: (callback: ShownCallback) => Promise<boolean>;
};

/** "3 customers asked to hear": one WhatsApp button each, then "told" and "came back" ticks. */
export function CallbackList({ item, shopName, callbacks, isDemo, onTell, onCameBack, onRemove }: Props) {
  const { lang } = useLang();
  const t = STRINGS[lang];
  const [preview, setPreview] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  if (callbacks.length === 0) return null;
  const summary = summarize(callbacks);

  async function run(action: Promise<boolean> | undefined) {
    if (!action) return;
    setFailed(!(await action));
  }

  return (
    <div className="callback-block">
      <p className="callback-head">
        <span>{t.asked(summary.total)}</span>
        {summary.told > 0 && <span className="pill proof-chip is-good">{t.cameBackOf(summary.cameBack, summary.told)}</span>}
      </p>
      <ul className="callback-list">
        {callbacks.map((callback) => {
          const shown = maskPhone(callback.phone);
          const name = callback.lang === "ar" && item.name_ar ? item.name_ar : item.name_en;
          const message = callbackMessage(callback.lang, name, shopName);
          return (
            <li key={callback.id} className={`callback-row${callback.told_at ? " is-told" : ""}`}>
              <div className="callback-who">
                <span className="callback-phone-text num" dir="ltr">
                  {shown}
                </span>
                <span className="sub">
                  {t.language[callback.lang]} · {t.askedOn(dateIn(lang, new Date(callback.created_at), { day: "numeric", month: "short" }))}
                </span>
                {callback.mine && <span className="pill pill-hue">{t.you}</span>}
              </div>
              <div className="callback-actions-row">
                {callback.told_at ? (
                  <>
                    <span className="sub">{t.told(dateIn(lang, new Date(callback.told_at), { day: "numeric", month: "short" }))}</span>
                    <label className="callback-back">
                      <input type="checkbox" checked={Boolean(callback.came_back_at)} onChange={(event) => void run(onCameBack?.(callback, event.target.checked))} />
                      {t.cameBack}
                    </label>
                  </>
                ) : isDemo ? (
                  <button
                    type="button"
                    className="button whatsapp-button"
                    onClick={() => {
                      setPreview(message);
                      void run(onTell?.(callback));
                    }}
                  >
                    {t.tell}
                  </button>
                ) : (
                  <a
                    className="button whatsapp-button"
                    href={waLink(callback.phone, message)}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={t.tellAria(shown)}
                    onClick={() => void run(onTell?.(callback))}
                  >
                    {t.tell}
                  </a>
                )}
                {onRemove && (
                  <button type="button" className="callback-remove" aria-label={t.removeAria(shown)} onClick={() => void run(onRemove(callback))}>
                    {t.remove}
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {failed && (
        <p role="alert" className="field-error">
          {t.failed}
        </p>
      )}
      {isDemo && preview && (
        <div className="callback-preview">
          <p className="sub">{t.demoNote}</p>
          <p className="callback-preview-text" dir="auto">
            {preview}
          </p>
        </div>
      )}
      <p className="sub callback-note">{t.note}</p>
    </div>
  );
}
