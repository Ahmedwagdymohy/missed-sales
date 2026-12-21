"use client";
import { useState, useSyncExternalStore } from "react";
import { backend } from "@/lib/backend";
import { CURRENCIES, guessCurrencyFrom, type CurrencyGuess } from "@/lib/currency";
import { isStarterKind, starterRows } from "@/lib/starter-items";
import { Field } from "./Field";

export type ShopInput = { name: string; kind: string; area: string | null; currency: string };

const KINDS = [
  ["cafe", "Café"],
  ["pharmacy", "Pharmacy"],
  ["grocery", "Grocery or corner shop"],
  ["bakery", "Bakery"],
  ["other", "Something else"],
] as const;

export function readShop(form: FormData, errors: Record<string, string>): ShopInput {
  const name = String(form.get("shopName") ?? "").trim();
  const kind = String(form.get("kind") ?? "cafe");
  const area = String(form.get("area") ?? "").trim();
  const currency = String(form.get("currency") ?? "USD").trim().toUpperCase();
  if (!name || name.length > 80) errors.name = "Give the shop a name of up to 80 characters.";
  if (area.length > 80) errors.area = "Keep the area under 80 characters.";
  if (!/^[A-Z]{3}$/.test(currency)) errors.currency = "Choose a currency.";
  return { name, kind: KINDS.some(([value]) => value === kind) ? kind : "other", area: area || null, currency };
}

/** Whether the owner asked to start with common requests (the box is only shown for kinds that have them). */
export function wantsStarter(form: FormData): boolean {
  return form.get("starter") === "on" && isStarterKind(String(form.get("kind") ?? ""));
}

/**
 * Adds the common requests for this kind of shop as items with their known words. Best effort: the shop
 * already exists, so a failure here only means it starts empty, as it did before.
 */
export async function addStarterItems(shopId: string, kind: string): Promise<void> {
  const rows = starterRows(kind);
  if (rows.length === 0) return;
  try {
    const { error } = await backend().rpc("add_starter_items", { p_shop: shopId, p_items: rows });
    if (error) console.error("Starter items were not added", error.code);
  } catch {
    // The shop is saved; the owner's counter still works without them.
  }
}

function noSubscribe() {
  return () => {};
}

/** The currency guess from this browser's time zone and languages, as "CODE|source". */
function browserGuess(): string {
  let zone: string | undefined;
  try {
    zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    zone = undefined;
  }
  const languages = navigator.languages?.length ? navigator.languages : [navigator.language];
  const { currency, from } = guessCurrencyFrom(languages, zone);
  return `${currency}|${from}`;
}

export function ShopFields({ errors, defaults }: { errors: Partial<Record<string, string>>; defaults?: { name?: string; kind?: string } }) {
  // A string, so the snapshot is stable between renders: "EGP|zone".
  const guessed = useSyncExternalStore(noSubscribe, browserGuess, () => "USD|none");
  const [guess, guessFrom] = guessed.split("|") as [string, CurrencyGuess["from"]];
  const initialKind = KINDS.some(([value]) => value === defaults?.kind) ? (defaults?.kind as string) : "cafe";
  const [kind, setKind] = useState(initialKind);
  return (
    <>
      <Field id="shopName" label="Shop name" error={errors.name}>
        <input id="shopName" name="shopName" className="input" maxLength={80} defaultValue={defaults?.name} autoComplete="organization" aria-invalid={Boolean(errors.name) || undefined} aria-describedby={errors.name ? "shopName-error" : undefined} />
      </Field>
      <Field id="kind" label="What kind of shop">
        <select id="kind" name="kind" className="input" value={kind} onChange={(event) => setKind(event.target.value)}>
          {KINDS.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </Field>
      <div className="field-pair">
        <Field id="area" label="Area (optional)" error={errors.area}>
          <input id="area" name="area" className="input" maxLength={80} placeholder="Neighbourhood, city" />
        </Field>
        <Field id="currency" label="Currency" error={errors.currency} hint={guessFrom === "none" ? undefined : `We guessed ${guess} from your ${guessFrom === "zone" ? "phone's time zone" : "browser's language"}. Change it if that's wrong.`}>
          <select key={guess} id="currency" name="currency" className="input" defaultValue={guess} aria-invalid={Boolean(errors.currency) || undefined} aria-describedby={errors.currency ? "currency-error" : guessFrom === "none" ? undefined : "currency-hint"}>
            {CURRENCIES.map(({ code, label }) => (
              <option key={code} value={code}>
                {code} — {label}
              </option>
            ))}
          </select>
        </Field>
      </div>
      {isStarterKind(kind) && (
        <div className="field starter-field">
          <label className="check-row" htmlFor="starter">
            <input id="starter" name="starter" type="checkbox" defaultChecked aria-describedby="starter-hint" />
            <span>Start with common requests (recommended)</span>
          </label>
          <p id="starter-hint" className="hint">
            About 25 things customers often ask a {KINDS.find(([value]) => value === kind)?.[1].toLowerCase()} for, with the words they use in English, Arabic, Franco-Arabic, French and Spanish. Requests in any of those then group from the first day. No prices; you set those, and you can merge or ignore any item.
          </p>
        </div>
      )}
    </>
  );
}
