"use client";
import { useSyncExternalStore } from "react";
import { CURRENCIES, guessCurrency } from "@/lib/currency";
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

function noSubscribe() {
  return () => {};
}

export function ShopFields({ errors, defaults }: { errors: Partial<Record<string, string>>; defaults?: { name?: string; kind?: string } }) {
  const guess = useSyncExternalStore(noSubscribe, () => guessCurrency(navigator.language), () => "USD");
  return (
    <>
      <Field id="shopName" label="Shop name" error={errors.name}>
        <input id="shopName" name="shopName" className="input" maxLength={80} defaultValue={defaults?.name} autoComplete="organization" aria-invalid={Boolean(errors.name) || undefined} aria-describedby={errors.name ? "shopName-error" : undefined} />
      </Field>
      <Field id="kind" label="What kind of shop">
        <select id="kind" name="kind" className="input" defaultValue={KINDS.some(([value]) => value === defaults?.kind) ? defaults?.kind : "cafe"}>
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
        <Field id="currency" label="Currency" error={errors.currency}>
          <select key={guess} id="currency" name="currency" className="input" defaultValue={guess} aria-invalid={Boolean(errors.currency) || undefined} aria-describedby={errors.currency ? "currency-error" : undefined}>
            {CURRENCIES.map(({ code, label }) => (
              <option key={code} value={code}>
                {code} — {label}
              </option>
            ))}
          </select>
        </Field>
      </div>
    </>
  );
}
