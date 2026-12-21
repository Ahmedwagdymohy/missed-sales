"use client";
import { LANGS } from "@/lib/i18n";
import { useLang } from "./useLang";
import "./lang-switch.css";

/** A quiet two-button switch between English and Arabic. */
export function LangSwitch({ className }: { className?: string }) {
  const { lang, setLang } = useLang();
  return (
    <div role="group" aria-label="Language" className={className ? `lang-switch ${className}` : "lang-switch"}>
      {LANGS.map((option) => (
        <button
          key={option.code}
          type="button"
          lang={option.code}
          dir={option.code === "ar" ? "rtl" : "ltr"}
          aria-pressed={lang === option.code}
          onClick={() => setLang(option.code)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
