/** Languages the counter can listen in, with each label in its own language. */
export const SPEECH_LANGS = [
  { code: "ar-EG", label: "العربية" },
  { code: "en-US", label: "English" },
  { code: "es-ES", label: "Español" },
  { code: "fr-FR", label: "Français" },
  { code: "hi-IN", label: "हिन्दी" },
  { code: "tr-TR", label: "Türkçe" },
  { code: "pt-BR", label: "Português" },
  { code: "ur-PK", label: "اردو" },
] as const satisfies readonly { code: string; label: string }[];

/** Picks the listening language for a browser locale: exact match, then same language, else en-US. */
export function pickSpeechLang(browser: string, list: readonly { code: string }[] = SPEECH_LANGS): string {
  const wanted = browser.trim().toLowerCase();
  if (!wanted) return "en-US";
  const exact = list.find((entry) => entry.code.toLowerCase() === wanted);
  if (exact) return exact.code;
  const primary = wanted.split(/[-_]/)[0];
  const same = list.find((entry) => entry.code.toLowerCase().split("-")[0] === primary);
  return same ? same.code : "en-US";
}
