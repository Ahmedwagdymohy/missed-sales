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

/** Time zones of the regions above. A browser set to English in Cairo still says Africa/Cairo. */
export const ZONE_REGION: Readonly<Record<string, string>> = {
  "Africa/Cairo": "EG", "Asia/Riyadh": "SA", "Asia/Dubai": "AE", "Asia/Qatar": "QA", "Africa/Casablanca": "MA",
  "Europe/Istanbul": "TR", "Asia/Kolkata": "IN", "Asia/Calcutta": "IN", "Asia/Karachi": "PK", "Africa/Lagos": "NG",
  "Africa/Nairobi": "KE", "Africa/Johannesburg": "ZA", "America/Mexico_City": "MX", "America/Sao_Paulo": "BR",
  "America/Toronto": "CA", "America/Vancouver": "CA", "America/Edmonton": "CA", "America/Winnipeg": "CA", "America/Halifax": "CA",
  "Australia/Sydney": "AU", "Australia/Melbourne": "AU", "Australia/Brisbane": "AU", "Australia/Perth": "AU", "Australia/Adelaide": "AU",
  "Europe/London": "GB", "Europe/Dublin": "IE", "Europe/Berlin": "DE", "Europe/Paris": "FR", "Europe/Madrid": "ES", "Europe/Rome": "IT",
  "Europe/Amsterdam": "NL", "Europe/Lisbon": "PT", "Europe/Brussels": "BE", "Europe/Vienna": "AT", "Europe/Helsinki": "FI", "Europe/Athens": "GR",
  "America/New_York": "US", "America/Chicago": "US", "America/Denver": "US", "America/Los_Angeles": "US", "America/Phoenix": "US",
  "America/Anchorage": "US", "Pacific/Honolulu": "US",
};

export type CurrencyGuess = { currency: string; from: "zone" | "language" | "none" };

/**
 * A shop's currency from the browser: its time zone first (where the phone is), then each preferred language's
 * region in order ("en-US, ar-EG" finds USD, "ar, ar-EG" finds EGP). USD when nothing says, marked as no guess.
 */
export function guessCurrencyFrom(languages: readonly string[], timeZone: string | undefined): CurrencyGuess {
  const fromZone = timeZone ? ZONE_REGION[timeZone] : undefined;
  if (fromZone && REGION_CURRENCY[fromZone]) return { currency: REGION_CURRENCY[fromZone], from: "zone" };
  for (const language of languages) {
    let region: string | undefined;
    try {
      region = new Intl.Locale(language).region;
    } catch {
      region = undefined;
    }
    if (region && REGION_CURRENCY[region]) return { currency: REGION_CURRENCY[region], from: "language" };
  }
  return { currency: "USD", from: "none" };
}
