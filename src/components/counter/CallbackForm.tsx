"use client";
import { useState } from "react";
import { inventedPhone } from "@/lib/demo-callbacks";
import { LANGS, type Lang } from "@/lib/i18n";
import { useLang } from "@/components/i18n/useLang";
import { removeDemoCallback, saveDemoCallback } from "@/components/demo/useDemoCallbacks";

type Item = { name_en: string; name_ar: string | null };
type State = "closed" | "open" | "saving" | "saved" | "removing";
type Problem = "badPhone" | "tooLate" | "slowDown" | "failed" | "blocked";

const STRINGS = {
  en: {
    offer: "Customer wants a message when it's in",
    consent:
      "Only with the customer's OK. The owner and managers see the number and can send one WhatsApp message when it's in. It is deleted after 30 days.",
    phoneLabel: "Customer's phone (WhatsApp)",
    phoneHint: "With the country code if you can.",
    messageIn: "Message in",
    save: "Save number",
    saving: "Saving…",
    cancel: "Cancel",
    saved: "Number saved. The owner sees it in the owner's week, ready to message when this is stocked.",
    savedDemo: "Added with a made-up number. Mark this item stocked in the owner's week to see the message button.",
    remove: "Remove number",
    removing: "Removing…",
    demoNote: "The sample café never keeps phone numbers. A made-up one is used, so you can see the owner's side.",
    addInvented: "Add with a made-up number",
    problems: {
      badPhone: "That doesn't look like a phone number. Type it with the country code, like +20 100 123 4567.",
      tooLate: "That request can't be found any more. Record it again, then add the number.",
      slowDown: "That is a lot in a minute. Wait a moment, then try again.",
      failed: "The number wasn't saved. Check the connection and try again.",
      blocked: "This browser is blocking storage, so the made-up number couldn't be kept.",
    } as Record<Problem, string>,
  },
  ar: {
    offer: "الزبون يريد رسالة عند توفّره",
    consent: "بموافقة الزبون فقط. يرى المالك والمديرون الرقم، ويمكنهم إرسال رسالة واتساب واحدة عند توفّر الصنف. يُحذف الرقم بعد 30 يومًا.",
    phoneLabel: "هاتف الزبون (واتساب)",
    phoneHint: "مع رمز الدولة إن أمكن.",
    messageIn: "لغة الرسالة",
    save: "احفظ الرقم",
    saving: "جارٍ الحفظ…",
    cancel: "إلغاء",
    saved: "حُفظ الرقم. يراه المالك في تقريره الأسبوعي، جاهزًا لإرسال الرسالة عند توفير الصنف.",
    savedDemo: "أُضيف برقم وهمي. حدّد هذا الصنف كمُوفَّر في تقرير المالك لترى زر الرسالة.",
    remove: "احذف الرقم",
    removing: "جارٍ الحذف…",
    demoNote: "المقهى التجريبي لا يحتفظ بأرقام الهواتف أبدًا. يُستخدم رقم وهمي لترى ما يراه المالك.",
    addInvented: "أضِفه برقم وهمي",
    problems: {
      badPhone: "هذا لا يبدو رقم هاتف. اكتبه مع رمز الدولة، مثل ‎+20 100 123 4567.",
      tooLate: "لم يعد هذا الطلب موجودًا. سجّله من جديد، ثم أضف الرقم.",
      slowDown: "طلبات كثيرة في دقيقة واحدة. انتظر قليلًا ثم حاول مرة أخرى.",
      failed: "لم يُحفظ الرقم. تحقّق من الاتصال وحاول مرة أخرى.",
      blocked: "هذا المتصفح يمنع التخزين، فتعذّر الاحتفاظ بالرقم الوهمي.",
    } as Record<Problem, string>,
  },
};

function problemOf(error: unknown): Problem {
  if (error === "bad_phone") return "badPhone";
  if (error === "too_late" || error === "bad_key") return "tooLate";
  if (error === "slow_down") return "slowDown";
  return "failed";
}

async function send(method: "POST" | "DELETE", body: object): Promise<Problem | null> {
  try {
    const response = await fetch("/api/callbacks", {
      method,
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(8000),
    });
    if (response.ok) return null;
    const answer: { error?: unknown } = await response.json().catch(() => ({}));
    return problemOf(answer.error);
  } catch {
    return "failed";
  }
}

/**
 * After a request is recorded: staff can save the customer's number, with their OK, for one message when the
 * item is in. Lives in the result toast; `onBusy` keeps the toast up while it is being used.
 */
export function CallbackForm({
  code,
  askKey,
  item,
  isDemo,
  onBusy,
}: {
  code: string;
  askKey: string;
  item: Item;
  isDemo: boolean;
  onBusy: (busy: boolean) => void;
}) {
  const { lang } = useLang();
  const t = STRINGS[lang];
  const [state, setState] = useState<State>("closed");
  const [phone, setPhone] = useState("");
  const [messageLang, setMessageLang] = useState<Lang>(lang);
  const [problem, setProblem] = useState<Problem | null>(null);

  function go(next: State) {
    setState(next);
    onBusy(next === "open" || next === "saving" || next === "removing");
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setProblem(null);
    if (isDemo) {
      const kept = saveDemoCallback({ key: askKey, name_en: item.name_en, phone: inventedPhone(Date.now()), lang: messageLang, at: new Date().toISOString() });
      if (!kept) return setProblem("blocked");
      return go("saved");
    }
    if (!phone.trim()) return setProblem("badPhone");
    go("saving");
    const failed = await send("POST", { code, key: askKey, phone, lang: messageLang });
    if (failed) {
      setProblem(failed);
      go("open");
    } else {
      setPhone("");
      go("saved");
    }
  }

  async function remove() {
    setProblem(null);
    if (isDemo) {
      removeDemoCallback(askKey);
      return go("closed");
    }
    go("removing");
    const failed = await send("DELETE", { code, key: askKey });
    if (failed) {
      setProblem(failed);
      go("saved");
    } else {
      go("closed");
    }
  }

  if (state === "closed") {
    return (
      <button type="button" className="callback-offer" onClick={() => go("open")}>
        {t.offer}
      </button>
    );
  }

  if (state === "saved" || state === "removing") {
    return (
      <div className="callback-saved">
        <p>{isDemo ? t.savedDemo : t.saved}</p>
        {problem && (
          <p role="alert" className="field-error">
            {t.problems[problem]}
          </p>
        )}
        <button type="button" className="button-text button" onClick={() => void remove()} disabled={state === "removing"}>
          {state === "removing" ? t.removing : t.remove}
        </button>
      </div>
    );
  }

  const fieldId = `callback-phone-${askKey}`;
  return (
    <form className="callback-form" onSubmit={(event) => void save(event)}>
      <p className="callback-consent">{t.consent}</p>
      {isDemo ? (
        <p className="callback-demo">{t.demoNote}</p>
      ) : (
        <div className="callback-field">
          <label htmlFor={fieldId}>{t.phoneLabel}</label>
          <input
            id={fieldId}
            className="input callback-phone"
            type="tel"
            inputMode="tel"
            autoComplete="off"
            dir="ltr"
            maxLength={32}
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            placeholder="+20 100 123 4567"
            aria-describedby={problem ? `${fieldId}-problem` : `${fieldId}-hint`}
            aria-invalid={problem === "badPhone" || undefined}
            autoFocus
          />
          <span id={`${fieldId}-hint`} className="hint">
            {t.phoneHint}
          </span>
        </div>
      )}
      <fieldset className="callback-lang">
        <legend>{t.messageIn}</legend>
        {LANGS.map((option) => (
          <label key={option.code} className={`callback-lang-pill${messageLang === option.code ? " is-on" : ""}`} lang={option.code}>
            <input type="radio" name={`callback-lang-${askKey}`} value={option.code} checked={messageLang === option.code} onChange={() => setMessageLang(option.code)} />
            {option.label}
          </label>
        ))}
      </fieldset>
      {problem && (
        <p id={`${fieldId}-problem`} role="alert" className="field-error">
          {t.problems[problem]}
        </p>
      )}
      <div className="callback-actions">
        <button type="button" className="result-dismiss" onClick={() => go("closed")}>
          {t.cancel}
        </button>
        <button type="submit" className="button button-primary" disabled={state === "saving"}>
          {state === "saving" ? t.saving : isDemo ? t.addInvented : t.save}
        </button>
      </div>
    </form>
  );
}
