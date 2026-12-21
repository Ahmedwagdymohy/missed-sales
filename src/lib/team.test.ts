import { test } from "node:test";
import assert from "node:assert/strict";
import { can, INVITE_TOKEN, inviteErrorCode, inviteUrl, isInviteToken, isShopRole, ROLES } from "./team.ts";

const TOKEN = "0123456789abcdef".repeat(4);

test("ROLES lists the three roles", () => {
  assert.deepEqual([...ROLES], ["owner", "manager", "staff"]);
});

test("isShopRole", () => {
  for (const r of ROLES) assert.equal(isShopRole(r), true);
  for (const v of ["Owner", "admin", "", null, undefined, 1, {}]) assert.equal(isShopRole(v), false);
});

test("can: owner all, manager all but the team, staff none", () => {
  const actions = ["seeMoney", "editPrices", "markStocked", "manageTeam", "deleteAsks"] as const;
  for (const a of actions) {
    assert.equal(can("owner", a), true);
    assert.equal(can("manager", a), a !== "manageTeam");
    assert.equal(can("staff", a), false);
  }
});

test("INVITE_TOKEN and isInviteToken", () => {
  assert.equal(INVITE_TOKEN.test(TOKEN), true);
  assert.equal(isInviteToken(TOKEN), true);
  assert.equal(isInviteToken(TOKEN.toUpperCase()), false);
  assert.equal(isInviteToken(TOKEN.slice(1)), false);
  assert.equal(isInviteToken(TOKEN + "0"), false);
  assert.equal(isInviteToken(TOKEN.slice(1) + "g"), false);
  assert.equal(isInviteToken(`${TOKEN}\n`), false);
  assert.equal(isInviteToken(undefined), false);
  assert.equal(isInviteToken(42), false);
});

test("inviteUrl", () => {
  assert.equal(inviteUrl("https://x.app", TOKEN), `https://x.app/join/${TOKEN}`);
  assert.equal(inviteUrl("https://x.app/", TOKEN), `https://x.app/join/${TOKEN}`);
});

test("inviteErrorCode maps known codes", () => {
  for (const code of ["invite_invalid", "invite_used", "invite_expired", "not_signed_in", "not_allowed"] as const) {
    assert.equal(inviteErrorCode(code), code);
    assert.equal(inviteErrorCode(`ERROR: ${code} (P0001)`), code);
  }
});

test("inviteErrorCode falls back to unknown", () => {
  assert.equal(inviteErrorCode(undefined), "unknown");
  assert.equal(inviteErrorCode(""), "unknown");
  assert.equal(inviteErrorCode("network down"), "unknown");
  assert.equal(inviteErrorCode("invite_invalidated"), "unknown");
});
