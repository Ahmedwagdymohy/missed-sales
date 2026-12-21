// Turns what a customer said into a comparable key: "Oatly!" and "oatly", "حليبُ شوفان" and "حليب شوفان".

const ARABIC_DIACRITICS = /[ؐ-ًؚ-ٰٟۖ-ۭ]/g;
const TATWEEL = /ـ/g;
const PUNCTUATION = /[^\p{L}\p{M}\p{N}\s]/gu;

const ARABIC_LETTER_FORMS: Record<string, string> = {
  "أ": "ا",
  "إ": "ا",
  "آ": "ا",
  "ٱ": "ا",
  "ى": "ي",
  "ة": "ه",
  "ؤ": "و",
  "ئ": "ي",
};

const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";

export function normalizeSaid(text: string): string {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .replace(ARABIC_DIACRITICS, "")
    .replace(TATWEEL, "")
    .replace(/[أإآٱىةؤئ]/g, (letter) => ARABIC_LETTER_FORMS[letter] ?? letter)
    .replace(/[٠-٩]/g, (digit) => String(ARABIC_DIGITS.indexOf(digit)))
    .replace(/-/g, " ")
    .replace(PUNCTUATION, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Keeps what the person typed readable for display, only trimmed and length-capped. */
export function cleanSaid(text: string, maxLength = 120): string {
  return text.replace(/\s+/g, " ").trim().slice(0, maxLength);
}

export function hasArabic(text: string): boolean {
  return /[؀-ۿ]/.test(text);
}

/** A new item keeps the AI's Arabic name only where the shop works in Arabic: the words were Arabic, or it already has Arabic names. */
export function keepArabicName(said: string, shopHasArabicNames: boolean): boolean {
  return hasArabic(said) || shopHasArabicNames;
}
