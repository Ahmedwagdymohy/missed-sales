"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { backend } from "@/lib/backend";
import { useOwner } from "@/lib/useOwner";
import { Mark } from "@/components/Mark";
import { ShopFields, addStarterItems, readShop, wantsStarter } from "@/components/auth/ShopFields";
import "@/components/auth/auth.css";

export default function NewShopPage() {
  const owner = useOwner();
  const router = useRouter();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found: Record<string, string> = {};
    const form = new FormData(event.currentTarget);
    const shop = readShop(form, found);
    const starter = wantsStarter(form);
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    const created = await backend().from("shops").insert(shop).select("id").single();
    if (created.error || !created.data) {
      setBusy(false);
      setError("The shop wasn't saved. Check the connection and press Add shop again.");
      return;
    }
    const shopId = (created.data as { id: string }).id;
    if (starter) await addStarterItems(shopId, shop.kind);
    setBusy(false);
    router.push(`/shops/${shopId}`);
  }

  return (
    <main className="auth-page">
      <div className="auth-column">
        <Link className="brand" href="/" style={{ padding: 0 }}>
          <Mark /> Missed Sales
        </Link>
        <h1 className="auth-title">Add a shop</h1>
        {owner.status === "signed-out" ? (
          <>
            <p className="muted auth-lead">Sign in first; the shop is saved to your account.</p>
            <Link className="button button-primary button-large" href="/login">
              Sign in
            </Link>
          </>
        ) : (
          <form className="auth-form" onSubmit={submit} noValidate>
            <ShopFields errors={errors} />
            {error && (
              <p role="alert" className="error-block">
                {error}
              </p>
            )}
            <button className="button button-primary button-large" type="submit" disabled={busy || owner.status === "loading"}>
              {busy ? "Saving…" : "Add shop"}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
