"use client";
import { use, useEffect, useState } from "react";
import QRCode from "qrcode";
import { useLang } from "@/components/i18n/useLang";
import { OwnerShell } from "@/components/owner/OwnerShell";
import type { Lang } from "@/lib/i18n";
import type { OwnerShop } from "@/lib/useOwner";
import "./qr.css";

const COPY: Record<
  Lang,
  {
    title: string;
    finding: string;
    print: string;
    cardAria: string;
    askPrimary: string;
    askSecondary: string;
    askSecondaryLang: Lang;
    askSecondaryDir: "ltr" | "rtl";
    howTitle: string;
    steps: readonly string[];
    note: string;
    noteOwner: string;
    openCounter: string;
  }
> = {
  en: {
    title: "Counter QR code",
    finding: "Print it and keep it by the till. Staff scan it, no account needed, and type or say what a customer asked for.",
    print: "Print the card",
    cardAria: "Printable counter card",
    askPrimary: "Didn't have what they asked for?",
    askSecondary: "مش موجود؟ سجّله هنا",
    askSecondaryLang: "ar",
    askSecondaryDir: "rtl",
    howTitle: "How staff use it",
    steps: [
      "Scan the code once and add the page to the phone's home screen.",
      "When a customer asks for something you don't have, type it or press Say it. Any language or spelling.",
      "Missed Sales groups it with what others asked for. You see the total here each week.",
    ],
    note: "Anyone with this link can add requests to your shop, so keep it at the counter.",
    noteOwner: "To stop an old link working, add a new shop.",
    openCounter: "Open the counter page",
  },
  ar: {
    title: "رمز QR للكاشير",
    finding: "اطبعه وضعه عند الصندوق. يمسحه الموظفون دون حساب، ويكتبون أو يقولون ما طلبه الزبون.",
    print: "اطبع البطاقة",
    cardAria: "بطاقة كاشير قابلة للطباعة",
    askPrimary: "مش موجود؟ سجّله هنا",
    askSecondary: "Didn't have what they asked for?",
    askSecondaryLang: "en",
    askSecondaryDir: "ltr",
    howTitle: "كيف يستخدمه الموظفون",
    steps: [
      "امسح الرمز مرة واحدة وأضف الصفحة إلى الشاشة الرئيسية للهاتف.",
      "عندما يطلب زبون شيئًا غير متوفر، اكتبه أو اضغط «تحدّث». بأي لغة وبأي تهجئة.",
      "يجمعه Missed Sales مع ما طلبه الآخرون، وترى الإجمالي هنا كل أسبوع.",
    ],
    note: "أي شخص لديه هذا الرابط يمكنه إضافة طلبات إلى متجرك، لذا أبقِه عند الصندوق.",
    noteOwner: "لإيقاف رابط قديم، أضف متجرًا جديدًا.",
    openCounter: "افتح صفحة الكاشير",
  },
};

export default function CounterQrPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return (
    <OwnerShell shopId={id} current="qr">
      {(shop) => <CounterCard shop={shop} />}
    </OwnerShell>
  );
}

/** A card to print and tape by the till: the QR code opens this shop's counter page. */
function CounterCard({ shop }: { shop: OwnerShop }) {
  const [svg, setSvg] = useState<string | null>(null);
  const [url, setUrl] = useState("");
  const { lang, dir } = useLang();
  const t = COPY[lang];

  useEffect(() => {
    const link = `${window.location.origin}/c/${shop.counter_code}`;
    QRCode.toString(link, { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: "#0a0a0a", light: "#ffffff" } }).then((markup) => {
      setUrl(link);
      setSvg(markup);
    });
  }, [shop.counter_code]);

  return (
    <div dir={dir} lang={lang}>
      <header className="title-row no-print">
        <div>
          <h1>{t.title}</h1>
          <p className="finding">{t.finding}</p>
        </div>
        <div className="title-actions">
          <button className="button button-primary" type="button" onClick={() => window.print()} disabled={!svg}>
            {t.print}
          </button>
        </div>
      </header>
      <div className="qr-layout">
        <section className="qr-card" aria-label={t.cardAria}>
          <p className="qr-shop">
            <bdi>{shop.name}</bdi>
          </p>
          <p className="qr-ask">
            {t.askPrimary}
            <span className="ar" lang={t.askSecondaryLang} dir={t.askSecondaryDir}>
              {t.askSecondary}
            </span>
          </p>
          <div className="qr-code" aria-hidden={!svg}>
            {svg ? <div dangerouslySetInnerHTML={{ __html: svg }} /> : <div className="loading-block" style={{ width: "100%", aspectRatio: "1" }} />}
          </div>
          <p className="qr-url" dir="ltr">
            {url}
          </p>
        </section>
        <section className="panel no-print qr-notes" aria-labelledby="qr-notes-title">
          <h2 id="qr-notes-title">{t.howTitle}</h2>
          <ul className="qr-steps">
            {t.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ul>
          <p className="muted">{shop.role === "owner" ? `${t.note} ${t.noteOwner}` : t.note}</p>
          <a className="button" href={`/c/${shop.counter_code}`}>
            {t.openCounter}
          </a>
        </section>
      </div>
    </div>
  );
}