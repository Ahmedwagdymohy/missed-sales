// Shop roles and invite links. What each role may do in the UI; the database enforces the same through RLS.
// Note: "seeMoney" is UI-only. Staff can technically read items.price.

export type ShopRole = "owner" | "manager" | "staff";

export const ROLES: readonly ShopRole[] = ["owner", "manager", "staff"];

export function isShopRole(v: unknown): v is ShopRole {
  return typeof v === "string" && (ROLES as readonly string[]).includes(v);
}

export type TeamAction = "seeMoney" | "editPrices" | "markStocked" | "manageTeam" | "deleteAsks";

/** Owner: everything. Manager: everything but the team. Staff: none of these. */
export function can(role: ShopRole, action: TeamAction): boolean {
  if (role === "owner") return true;
  if (role === "manager") return action !== "manageTeam";
  return false;
}

/** Invite tokens are 64 lowercase hex characters (two random UUIDs without dashes). */
export const INVITE_TOKEN = /^[a-f0-9]{64}$/;

export function isInviteToken(v: unknown): v is string {
  return typeof v === "string" && INVITE_TOKEN.test(v);
}

export function inviteUrl(origin: string, token: string): string {
  return `${origin.replace(/\/+$/, "")}/join/${token}`;
}

export type InviteErrorCode =
  | "invite_invalid"
  | "invite_used"
  | "invite_expired"
  | "not_signed_in"
  | "not_allowed"
  | "unknown";

const INVITE_ERRORS = ["invite_invalid", "invite_used", "invite_expired", "not_signed_in", "not_allowed"] as const;

/** Maps a database error message (raised as the bare code, possibly wrapped) to a code the UI can translate. */
export function inviteErrorCode(message: string | undefined): InviteErrorCode {
  if (!message) return "unknown";
  for (const code of INVITE_ERRORS) {
    if (new RegExp(`(^|[^a-z_])${code}([^a-z_]|$)`).test(message)) return code;
  }
  return "unknown";
}
