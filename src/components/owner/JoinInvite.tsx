"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { backend } from "@/lib/backend";
import { inviteErrorCode, isInviteToken, isShopRole, type ShopRole } from "@/lib/team";
import { Mark } from "@/components/Mark";
import { LangSwitch } from "@/components/i18n/LangSwitch";
import { useLang } from "@/components/i18n/useLang";
import { JOIN_STRINGS, fill, roleLabel } from "./strings";
import "@/components/auth/auth.css";
import "./team.css";

type Ready = { status: "ready"; shopName: string; role: ShopRole; email: string | null; signedIn: boolean };
type State =
  | { status: "loading" }
  | { status: "invalid" }
  | { status: "used" | "expired"; shopName: string | null }
  | { status: "error" }
  | Ready;

type Preview = { status?: unknown; shop_name?: unknown; role?: unknown };

/** The page an invite link opens: shows who invited you, then signs you up or in, then joins the shop. */
export function JoinInvite({ token }: { token: string }) {
  const valid = isInviteToken(token);
  const router = useRouter();
  const { lang, dir } = useLang();
  const t = JOIN_STRINGS[lang];
  const [state, setState] = useState<State>({ status: "loading" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);

  const checkOnce = useCallback(async () => {
    const [session, preview] = await Promise.all([backend().auth.getSession(), backend().rpc("invite_preview", { p_token: token })]);
    if (preview.error || !preview.data || typeof preview.data !== "object") {
      setState({ status: "error" });
      return;
    }
    const data = preview.data as Preview;
    const shopName = typeof data.shop_name === "string" ? data.shop_name : null;
    if (data.status === "used" || data.status === "expired") {
      setState({ status: data.status, shopName });
      return;
    }
    if (data.status !== "ok" || !shopName || !isShopRole(data.role)) {
      setState({ status: "invalid" });
      return;
    }
    const user = session.data?.session?.user;
    setState({ status: "ready", shopName, role: data.role, email: user?.email ?? null, signedIn: Boolean(user) });
  }, [token]);
  /** checkOnce, but a thrown fetch shows the error state instead of loading forever. */
  const check = useCallback(async () => {
    try {
      await checkOnce();
    } catch {
      setState({ status: "error" });
    }
  }, [checkOnce]);

  useEffect(() => {
    if (!valid) return;
    const timer = setTimeout(check, 0);
    return () => clearTimeout(timer);
  }, [valid, check]);

  function retry() {
    setState({ status: "loading" });
    check();
  }

  async function join(event: React.FormEvent<HTMLFormElement>, ready: Ready) {
    event.preventDefault();
    const name = String(new FormData(event.currentTarget).get("name") ?? "").trim();
    if (!name || name.length > 80) {
      setNameError(t.nameError);
      return;
    }
    setNameError(null);
    setError(null);
    setBusy(true);
    const result = await backend().rpc("redeem_invite", { p_token: token, p_name: name });
    if (result.error) {
      setBusy(false);
      const code: string = inviteErrorCode(result.error.message);
      if (code === "invite_used") setState({ status: "used", shopName: ready.shopName });
      else if (code === "invite_expired") setState({ status: "expired", shopName: ready.shopName });
      else if (code === "invite_invalid") setState({ status: "invalid" });
      else if (code === "not_signed_in") setError(t.signInAgain);
      else if (code === "not_allowed") setError(t.notAllowed);
      else setError(t.error);
      return;
    }
    const joined = result.data as { shop_id?: unknown } | null;
    if (!joined || typeof joined.shop_id !== "string") {
      setBusy(false);
      setError(t.error);
      return;
    }
    router.replace(`/shops/${joined.shop_id}`);
  }

  async function signOut(ready: Ready) {
    await backend().auth.signOut();
    setState({ ...ready, email: null, signedIn: false });
  }

  const shown: State = valid ? state : { status: "invalid" };

  return (
    <main className="auth-page" dir={dir} lang={lang}>
      <div className="auth-column">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <Link className="brand" href="/" style={{ padding: 0 }}>
            <Mark /> Missed Sales
          </Link>
          <LangSwitch />
        </div>

        {shown.status === "loading" && (
          <p className="muted auth-lead" role="status" aria-busy="true" style={{ marginTop: 24 }}>
            {t.checking}
          </p>
        )}

        {shown.status === "error" && (
          <div className="join-card" style={{ marginTop: 24 }}>
            <p role="alert" className="error-block">
              {t.error}
            </p>
            <button type="button" className="button button-large" onClick={retry}>
              {t.retry}
            </button>
          </div>
        )}

        {(shown.status === "invalid" || shown.status === "used" || shown.status === "expired") && (
          <div className="join-card">
            <h1 className="auth-title">{shown.status === "invalid" ? t.invalidTitle : shown.status === "used" ? t.usedTitle : t.expiredTitle}</h1>
            <p className="muted auth-lead">
              {shown.status === "invalid"
                ? t.invalidBody
                : fill(shown.status === "used" ? t.usedBody : t.expiredBody, { shop: shown.shopName ?? t.theShop })}
            </p>
            <div className="join-actions">
              {shown.status === "used" && (
                <Link className="button button-large" href="/shops">
                  {t.yourShops}
                </Link>
              )}
              <Link className="button button-large" href="/">
                {t.home}
              </Link>
            </div>
          </div>
        )}

        {shown.status === "ready" && (
          <div className="join-card">
            <h1 className="auth-title">
              {fill(t.invitedAs, { shop: "⁨" + shown.shopName + "⁩", role: roleLabel(lang, shown.role) })}
            </h1>
            {shown.signedIn ? (
              <form className="auth-form" onSubmit={(event) => join(event, shown)} noValidate>
                <div className="field">
                  <label htmlFor="join-name">{t.nameLabel}</label>
                  <input
                    id="join-name"
                    name="name"
                    className="input"
                    maxLength={80}
                    autoComplete="name"
                    defaultValue={(shown.email?.split("@")[0] ?? "").slice(0, 80)}
                    aria-invalid={Boolean(nameError) || undefined}
                    aria-describedby={nameError ? "join-name-error" : "join-name-hint"}
                  />
                  {nameError ? (
                    <p id="join-name-error" className="field-error" role="alert">
                      {nameError}
                    </p>
                  ) : (
                    <p id="join-name-hint" className="hint">
                      {t.nameHint}
                    </p>
                  )}
                </div>
                {error && (
                  <p role="alert" className="error-block">
                    {error}
                  </p>
                )}
                <button className="button button-primary button-large" type="submit" disabled={busy}>
                  {busy ? t.joining : fill(t.join, { shop: "⁨" + shown.shopName + "⁩" })}
                </button>
                <p className="join-signed-in">
                  {shown.email && <span>{fill(t.signedInAs, { email: "⁨" + shown.email + "⁩" })}</span>}
                  <button type="button" className="button button-text" onClick={() => signOut(shown)}>
                    {t.notYou}
                  </button>
                </p>
              </form>
            ) : (
              <>
                <p className="muted auth-lead">{t.signedOutLead}</p>
                <div className="join-actions">
                  <Link className="button button-primary button-large" href={`/signup?join=${token}`}>
                    {t.createAccount}
                  </Link>
                  <Link className="button button-large" href={`/login?join=${token}`}>
                    {t.haveAccount}
                  </Link>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
