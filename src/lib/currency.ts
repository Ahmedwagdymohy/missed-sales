export type CurrencyCode = string;

/** Currencies a shop can pick at setup. Prices are shown to the cent where needed. */
export const CURRENCIES: readonly { code: string; label: string }[] = [
  { code: "USD", label: "US dollar" },
  { code: "EUR", label: "Euro" },
  { code: "GBP", label: "British pound" },
  { code: "EGP", label: "Egyptian pound" },
  { code: "SAR", label: "Saudi riyal" },
  { code: "AED", label: "UAE dirham" },
  { code: "QAR", label: "Qatari riyal" },
  { code: "MAD", label: "Moroccan dirham" },
  { code: "TRY", label: "Turkish lira" },
  { code: "INR", label: "Indian rupee" },
  { code: "PKR", label: "Pakistani rupee" },
  { code: "NGN", label: "Nigerian naira" },
  { code: "KES", label: "Kenyan shilling" },
  { code: "ZAR", label: "South African rand" },
  { code: "MXN", label: "Mexican peso" },
  { code: "BRL", label: "Brazilian real" },
  { code: "CAD", label: "Canadian dollar" },
  { code: "AUD", label: "Australian dollar" },
];

/** Region (ISO 3166-1 alpha-2) → currency code. */
export const REGION_CURRENCY: Readonly<Record<string, string>> = {
  DE: "EUR", FR: "EUR", ES: "EUR", IT: "EUR", NL: "EUR", PT: "EUR", IE: "EUR", BE: "EUR", AT: "EUR", FI: "EUR", GR: "EUR",
  EG: "EGP", SA: "SAR", AE: "AED", QA: "QAR", MA: "MAD", TR: "TRY", IN: "INR", PK: "PKR", NG: "NGN",
  KE: "KES", ZA: "ZAR", MX: "MXN", BR: "BRL", CA: "CAD", AU: "AUD", GB: "GBP", US: "USD",
};

/** Best guess at a shop's currency from a browser locale such as "en-GB". Falls back to USD. */
export function guessCurrency(locale: string): string {
  let region: string | undefined;
  try {
    region = new Intl.Locale(locale).region;
  } catch {}
  return (region && REGION_CURRENCY[region]) || "USD";
}
