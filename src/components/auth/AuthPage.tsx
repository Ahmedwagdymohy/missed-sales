"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { backend } from "@/lib/backend";
import { authMessage } from "@/lib/useOwner";
import { isInviteToken } from "@/lib/team";
import { Mark } from "@/components/Mark";
import { ShopFields, addStarterItems, readShop, wantsStarter, type ShopInput } from "./ShopFields";
import { Field } from "./Field";
import "./auth.css";

/** Sign up (with the first shop in the same form) or sign in. With a valid `?join=` invite token, sign up skips the shop and both go on to the invite. */
export function AuthPage({ mode }: { mode: "signup" | "login" }) {
  const router = useRouter();
  const params = useSearchParams();
  const joinParam = params.get("join");
  const joinToken = isInviteToken(joinParam) ? joinParam : null;
  const joinQuery = joinToken ? `?join=${joinToken}` : "";
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<keyof ShopInput | "email" | "password", string>>>({});

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    const errors: typeof fieldErrors = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = "Enter an email address like name@example.com.";
    if (password.length < 8) errors.password = "Use at least 8 characters.";
    const shop = mode === "signup" && !joinToken ? readShop(form, errors) : null;
    const starter = shop ? wantsStarter(form) : false;
    setFieldErrors(errors);
    if (Object.keys(errors).length) return;

    setBusy(true);
    setError(null);
    const auth = backend().auth;
    const result =
      mode === "signup"
        ? await auth.signUp.email({ email, password, name: shop?.name ?? email })
        : await auth.signIn.email({ email, password });
    if (result.error) {
      setBusy(false);
      setError(authMessage(result.error.code));
      return;
    }

    if (joinToken) {
      router.push(`/join/${joinToken}`);
      return;
    }

    if (mode === "signup" && shop) {
      const created = await backend().from("shops").insert(shop).select("id").single();
      if (created.error || !created.data) {
        setBusy(false);
        setError("Your account is ready, but the shop wasn't saved. Add it on the next page.");
        router.push("/shops/new");
        return;
      }
      const shopId = (created.data as { id: string }).id;
      if (starter) await addStarterItems(shopId, shop.kind);
      router.push(`/shops/${shopId}`);
      return;
    }
    router.push("/shops");
  }

  return (
    <main className="auth-page">
      <div className="auth-column">
        <Link className="brand" href="/" style={{ padding: 0 }}>
          <Mark /> Missed Sales
        </Link>
        <h1 className="auth-title">{joinToken ? (mode === "signup" ? "Create your account to join" : "Sign in to join") : mode === "signup" ? "Set up your shop" : "Sign in to your shop"}</h1>
        <p className="muted auth-lead">
          {joinToken
            ? "You'll join the shop on the next page."
            : mode === "signup"
              ? "Free for one shop. You get a counter link and QR code for your staff, who need no account."
              : "See what your counter turned away this week."}
        </p>
        <form className="auth-form" onSubmit={submit} noValidate>
          <Field id="email" label="Email" error={fieldErrors.email}>
            <input id="email" name="email" type="email" autoComplete="email" className="input" aria-invalid={Boolean(fieldErrors.email) || undefined} aria-describedby={fieldErrors.email ? "email-error" : undefined} />
          </Field>
          <Field id="password" label="Password" hint={mode === "signup" ? "At least 8 characters." : undefined} error={fieldErrors.password}>
            <input id="password" name="password" type="password" autoComplete={mode === "signup" ? "new-password" : "current-password"} className="input" aria-invalid={Boolean(fieldErrors.password) || undefined} aria-describedby={fieldErrors.password ? "password-error" : mode === "signup" ? "password-hint" : undefined} />
          </Field>
          {mode === "signup" && !joinToken && <ShopFields errors={fieldErrors} defaults={{ name: params.get("shop")?.slice(0, 80) ?? undefined, kind: params.get("kind") ?? undefined }} />}
          {error && (
            <p role="alert" className="error-block">
              {error}
            </p>
          )}
          <button className="button button-primary button-large" type="submit" disabled={busy}>
            {busy ? "One moment…" : mode === "signup" ? (joinToken ? "Create my account" : "Create my shop") : "Sign in"}
          </button>
        </form>
        <p className="auth-switch">
          {mode === "signup" ? (
            <>
              Already set up? <Link href={`/login${joinQuery}`}>Sign in</Link>
            </>
          ) : joinToken ? (
            <>
              New here? <Link href={`/signup${joinQuery}`}>Create your account</Link>
            </>
          ) : (
            <>
              New here? <Link href="/signup">Set up your shop</Link> or <Link href="/demo">look at the sample café</Link>
            </>
          )}
        </p>
      </div>
    </main>
  );
}
