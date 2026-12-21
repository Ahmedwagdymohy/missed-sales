"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppShell, type NavLink } from "@/components/AppShell";
import { backend } from "@/lib/backend";
import { useOwner, type OwnerShop } from "@/lib/useOwner";
import { useLang } from "@/components/i18n/useLang";
import { STRINGS, roleLabel } from "./strings";
import "@/components/auth/auth.css";

export type Viewer = { userId: string; email: string | null };

/** Wraps a shop screen for its owner or a team member: waits for the session, sends signed-out visitors to sign in, finds the shop. */
export function OwnerShell({
  shopId,
  current,
  children,
}: {
  shopId: string;
  current: "week" | "qr" | "team";
  children: (shop: OwnerShop, viewer: Viewer) => React.ReactNode;
}) {
  const owner = useOwner();
  const router = useRouter();
  const { lang, dir } = useLang();
  const t = STRINGS[lang];

  if (owner.status === "loading") {
    return (
      <main className="auth-page" aria-busy="true" dir={dir} lang={lang}>
        <p className="muted" style={{ maxWidth: 440, margin: "64px auto" }}>
          {t.checkingSignIn}
        </p>
      </main>
    );
  }
  if (owner.status === "signed-out") {
    return (
      <main className="auth-page" dir={dir} lang={lang}>
        <div style={{ maxWidth: 440, margin: "64px auto", display: "grid", gap: 16 }}>
          <h1 style={{ fontSize: 24 }}>{t.signInTitle}</h1>
          <p className="muted">{t.belongsToOwner}</p>
          <Link className="button button-primary button-large" href="/login">
            {t.signIn}
          </Link>
        </div>
      </main>
    );
  }
  if (owner.status === "error") {
    return (
      <main className="auth-page">
        <p role="alert" className="error-block" style={{ maxWidth: 440, margin: "64px auto" }}>
          {owner.message}
        </p>
      </main>
    );
  }

  const shop = owner.shops.find((candidate) => candidate.id === shopId);
  if (!shop) {
    return (
      <main className="auth-page" dir={dir} lang={lang}>
        <div style={{ maxWidth: 440, margin: "64px auto", display: "grid", gap: 16 }}>
          <h1 style={{ fontSize: 24 }}>{t.notYourShop}</h1>
          <Link className="button button-large" href="/shops">
            {t.goToShops}
          </Link>
        </div>
      </main>
    );
  }

  async function signOut() {
    await backend().auth.signOut();
    router.push("/");
  }

  const links: NavLink[] = [
    { href: `/shops/${shop.id}`, label: shop.role === "staff" ? t.myShift : t.theWeek, icon: "week", current: current === "week" },
    { href: `/shops/${shop.id}/qr`, label: t.counterQr, icon: "counter", current: current === "qr" },
  ];
  if (shop.role === "owner") links.push({ href: `/shops/${shop.id}/team`, label: t.team, icon: "account", current: current === "team" });
  links.push({ href: "/shops", label: t.yourShops, icon: "shops" });

  return (
    <AppShell
      scope={{ name: shop.name, meta: [shop.role === "owner" ? null : roleLabel(lang, shop.role), shop.area, owner.email].filter(Boolean).join(" · ") }}
      links={links}
      foot={
        <button type="button" className="nav-item sign-out" onClick={signOut}>
          {t.signOut}
        </button>
      }
    >
      {children(shop, { userId: owner.userId, email: owner.email })}
    </AppShell>
  );
}
