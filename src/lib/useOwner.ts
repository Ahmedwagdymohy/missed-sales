"use client";
import { useEffect, useState } from "react";
import { backend } from "./backend";
import { isShopRole, type ShopRole } from "./team";

export type OwnerShop = { id: string; name: string; kind: string; area: string | null; currency: string; counter_code: string; role: ShopRole };
export type OwnerState =
  | { status: "loading" }
  | { status: "signed-out" }
  | { status: "error"; message: string }
  | { status: "ready"; userId: string; email: string | null; shops: OwnerShop[] };

type ShopRow = Omit<OwnerShop, "role"> & { owner_id: string | null };
type MemberRow = { shop_id: string; role: unknown };

/** The signed-in user and the shops they own or belong to. Row level security returns only those. */
export function useOwner(): OwnerState {
  const [state, setState] = useState<OwnerState>({ status: "loading" });
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data } = await backend().auth.getSession();
      const user = data?.session?.user;
      if (!user) {
        if (!cancelled) setState({ status: "signed-out" });
        return;
      }
      const [shops, members] = await Promise.all([
        backend().from("shops").select("id, name, kind, area, currency, counter_code, owner_id").eq("is_demo", false).order("created_at"),
        backend().from("shop_members").select("shop_id, role").eq("user_id", user.id),
      ]);
      if (cancelled) return;
      if (shops.error || members.error) {
        setState({ status: "error", message: "Couldn't load your shops. Reload the page to try again." });
        return;
      }
      const memberRoles = new Map<string, ShopRole>();
      for (const row of (members.data ?? []) as MemberRow[]) {
        if (isShopRole(row.role) && row.role !== "owner") memberRoles.set(row.shop_id, row.role);
      }
      const mine: OwnerShop[] = [];
      for (const { owner_id, ...shop } of (shops.data ?? []) as ShopRow[]) {
        const role: ShopRole | undefined = owner_id === user.id ? "owner" : memberRoles.get(shop.id);
        if (role) mine.push({ ...shop, role });
      }
      setState({ status: "ready", userId: user.id, email: user.email ?? null, shops: mine });
    })();
    return () => {
      cancelled = true;
    };
  }, []);
  return state;
}

/** Plain sentences for the auth errors an owner can meet. */
export function authMessage(code: string | undefined): string {
  switch (code) {
    case "INVALID_EMAIL_OR_PASSWORD":
      return "That email and password don't match. Check them and try again.";
    case "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL":
    case "USER_ALREADY_EXISTS":
      return "There is already an account with this email. Sign in instead.";
    case "PASSWORD_TOO_SHORT":
      return "Use a password of at least 8 characters.";
    case "INVALID_EMAIL":
      return "That email address doesn't look right.";
    case "TOO_MANY_REQUESTS":
    case "over_request_rate_limit":
      return "Too many tries in a minute. Wait a moment, then try again.";
    default:
      return "Couldn't reach the sign-in service. Check the connection and try again.";
  }
}
