"use client";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { backend } from "@/lib/backend";
import { dateIn, type Lang } from "@/lib/i18n";
import { inviteUrl, isShopRole, type ShopRole } from "@/lib/team";
import type { OwnerShop } from "@/lib/useOwner";
import { useLang } from "@/components/i18n/useLang";
import { OwnerShell, type Viewer } from "./OwnerShell";
import { TEAM_STRINGS, fill, roleLabel } from "./strings";
import "./team.css";

type InviteRole = Exclude<ShopRole, "owner">;
type Invite = { id: string; role: InviteRole; token: string; created_at: string; expires_at: string; used_by: string | null; used_at: string | null };
type Member = { user_id: string; role: InviteRole; name: string | null; email: string | null; created_at: string };
type Loaded = { pending: Invite[]; members: Member[]; counts: Map<string | null, number> };
type State = { status: "loading" } | { status: "error" } | { status: "ready"; data: Loaded };

const DAY_MS = 24 * 60 * 60 * 1000;
const ASK_LIMIT = 10000;
const INVITE_COLUMNS = "id, role, token, created_at, expires_at, used_by, used_at";

function noSubscribe() {
  return () => {};
}

function isInviteRole(value: unknown): value is InviteRole {
  return isShopRole(value) && value !== "owner";
}

/** /shops/[id]/team: the client half, inside the owner shell. Only the owner manages the team. */
export function TeamPage({ shopId }: { shopId: string }) {
  return (
    <OwnerShell shopId={shopId} current="team">
      {(shop, viewer) => (shop.role === "owner" ? <Team shop={shop} viewer={viewer} /> : <OwnerOnly />)}
    </OwnerShell>
  );
}

function OwnerOnly() {
  const { lang, dir } = useLang();
  const t = TEAM_STRINGS[lang];
  return (
    <div dir={dir} lang={lang}>
      <header className="title-row">
        <div>
          <h1>{t.title}</h1>
          <p className="finding">{t.ownerOnly}</p>
        </div>
      </header>
    </div>
  );
}

function Team({ shop, viewer }: { shop: OwnerShop; viewer: Viewer }) {
  const { lang, dir } = useLang();
  const t = TEAM_STRINGS[lang];
  const [state, setState] = useState<State>({ status: "loading" });
  const [fresh, setFresh] = useState<Invite | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);
  const origin = useSyncExternalStore(noSubscribe, () => window.location.origin, () => "");
  const canShare = useSyncExternalStore(noSubscribe, () => typeof navigator.share === "function", () => false);

  const loadOnce = useCallback(async () => {
    const now = Date.now();
    const since = new Date(now - 7 * DAY_MS).toISOString();
    const [invites, members, asks] = await Promise.all([
      backend().from("shop_invites").select(INVITE_COLUMNS).eq("shop_id", shop.id).order("created_at", { ascending: false }),
      backend().from("shop_members").select("user_id, role, name, email, created_at").eq("shop_id", shop.id).order("created_at"),
      backend().from("asks").select("recorded_by").eq("shop_id", shop.id).gte("created_at", since).limit(ASK_LIMIT),
    ]);
    if (invites.error || members.error || asks.error) {
      setState({ status: "error" });
      return;
    }
    const pending = ((invites.data ?? []) as Invite[]).filter((invite) => isInviteRole(invite.role) && invite.used_by === null && invite.used_at === null && new Date(invite.expires_at).getTime() > now);
    const counts = new Map<string | null, number>();
    for (const ask of (asks.data ?? []) as { recorded_by: string | null }[]) {
      const key = ask.recorded_by ?? null;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    setState({ status: "ready", data: { pending, members: ((members.data ?? []) as Member[]).filter((member) => isInviteRole(member.role)), counts } });
  }, [shop.id]);
  /** loadOnce, but a thrown fetch shows the error state instead of loading forever. */
  const load = useCallback(async () => {
    try {
      await loadOnce();
    } catch {
      setState({ status: "error" });
    }
  }, [loadOnce]);

  useEffect(() => {
    // Next tick, so the first state update lands after mount rather than inside the effect.
    const timer = setTimeout(load, 0);
    return () => clearTimeout(timer);
  }, [load]);

  function retry() {
    setState({ status: "loading" });
    load();
  }

  async function invite(role: InviteRole) {
    setBusy(`invite:${role}`);
    setActionError(null);
    setNotice("");
    const created = await backend().from("shop_invites").insert({ shop_id: shop.id, role }).select(INVITE_COLUMNS).single();
    setBusy(null);
    if (created.error || !created.data) {
      setActionError(t.actionError);
      return;
    }
    setFresh(created.data as Invite);
    await load();
  }

  async function revoke(id: string) {
    setBusy(`revoke:${id}`);
    setActionError(null);
    setNotice("");
    const result = await backend().from("shop_invites").delete().eq("id", id);
    setBusy(null);
    if (result.error) {
      setActionError(t.actionError);
      return;
    }
    if (fresh?.id === id) setFresh(null);
    setNotice(t.revoked);
    await load();
  }

  async function remove(member: Member, label: string) {
    setBusy(`remove:${member.user_id}`);
    setActionError(null);
    setNotice("");
    const result = await backend().from("shop_members").delete().eq("shop_id", shop.id).eq("user_id", member.user_id);
    setBusy(null);
    setConfirming(null);
    if (result.error) {
      setActionError(t.actionError);
      return;
    }
    setNotice(fill(t.removed, { name: label }));
    await load();
  }

  async function copy(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setNotice(t.copied);
    } catch {
      setNotice(t.copyFailed);
    }
  }

  async function share(url: string) {
    try {
      await navigator.share({ title: shop.name, text: fill(t.shareText, { shop: shop.name }), url });
    } catch {
      // Dismissed or not allowed: the link is still on screen to copy.
    }
  }

  const ready = state.status === "ready" ? state.data : null;
  const memberIds = new Set(ready?.members.map((member) => member.user_id) ?? []);
  let unattributed = 0;
  let former = 0;
  if (ready) {
    for (const [key, n] of ready.counts) {
      if (key === null) unattributed += n;
      else if (key !== viewer.userId && !memberIds.has(key)) former += n;
    }
  }

  return (
    <div dir={dir} lang={lang}>
      <header className="title-row">
        <div>
          <h1>{t.title}</h1>
          <p className="finding">{t.lead}</p>
        </div>
      </header>
      <div className="team-stack">
        <p className="status-line" role="status" aria-live="polite">
          {notice}
        </p>
        {actionError && (
          <p role="alert" className="error-block">
            {actionError}
          </p>
        )}

        <section className="panel" aria-labelledby="invite-title">
          <div className="panel-head">
            <h2 id="invite-title">{t.inviteTitle}</h2>
          </div>
          <div className="invite-actions">
            <button type="button" className="button" disabled={busy !== null} onClick={() => invite("manager")} aria-describedby="invite-hints">
              {busy === "invite:manager" ? t.creating : t.inviteManager}
            </button>
            <button type="button" className="button" disabled={busy !== null} onClick={() => invite("staff")} aria-describedby="invite-hints">
              {busy === "invite:staff" ? t.creating : t.inviteStaff}
            </button>
          </div>
          <div id="invite-hints" className="invite-hints">
            <p>{t.inviteManagerHint}</p>
            <p>{t.inviteStaffHint}</p>
          </div>
          {fresh && (
            <InviteLink
              lang={lang}
              heading={`${t.linkLabel} · ${roleLabel(lang, fresh.role)}`}
              url={inviteUrl(origin, fresh.token)}
              canShare={canShare}
              onCopy={copy}
              onShare={share}
            />
          )}
        </section>

        <section className="panel" aria-labelledby="pending-title" aria-busy={state.status === "loading"}>
          <div className="panel-head">
            <h2 id="pending-title">{t.pendingTitle}</h2>
          </div>
          {state.status === "loading" && <Loading label={t.loading} />}
          {state.status === "error" && <LoadError message={t.error} retryLabel={t.retry} onRetry={retry} />}
          {ready &&
            (ready.pending.length === 0 ? (
              <p className="muted">{t.pendingEmpty}</p>
            ) : (
              <ul className="team-list">
                {ready.pending.map((item) => (
                  <li key={item.id} className="team-row">
                    <div className="team-row-main">
                      <span className="team-row-name">{roleLabel(lang, item.role)}</span>
                      <span className="team-row-meta">{fill(t.expires, { date: dateIn(lang, new Date(item.expires_at), { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) })}</span>
                    </div>
                    <div className="team-row-actions">
                      <button type="button" className="button" onClick={() => copy(inviteUrl(origin, item.token))} aria-label={`${t.copy}: ${roleLabel(lang, item.role)}`}>
                        {t.copy}
                      </button>
                      <button type="button" className="button" disabled={busy !== null} onClick={() => revoke(item.id)} aria-label={`${t.revoke}: ${roleLabel(lang, item.role)}`}>
                        {t.revoke}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            ))}
        </section>

        <section className="panel" aria-labelledby="members-title" aria-busy={state.status === "loading"}>
          <div className="panel-head">
            <h2 id="members-title">{t.membersTitle}</h2>
            <span className="panel-meta">{t.membersMeta}</span>
          </div>
          {state.status === "loading" && <Loading label={t.loading} />}
          {state.status === "error" && <p className="muted">{t.error}</p>}
          {ready && (
            <>
              <ul className="team-list">
                <li className="team-row">
                  <div className="team-row-main">
                    <span className="team-row-name">
                      {t.you} · {roleLabel(lang, "owner")}
                    </span>
                    {viewer.email && (
                      <span className="team-row-meta" dir="ltr">
                        {viewer.email}
                      </span>
                    )}
                  </div>
                  <span className="num">{ready.counts.get(viewer.userId) ?? 0}</span>
                </li>
                {ready.members.map((member) => {
                  const label = member.name || member.email || t.noName;
                  const isConfirming = confirming === member.user_id;
                  return (
                    <li key={member.user_id} className="team-row">
                      <div className="team-row-main">
                        <span className="team-row-name">
                          <bdi>{label}</bdi> · {roleLabel(lang, member.role)}
                        </span>
                        {member.name && member.email && (
                          <span className="team-row-meta" dir="ltr">
                            {member.email}
                          </span>
                        )}
                        {isConfirming && <span className="team-row-meta">{fill(t.removeConfirm, { name: label })}</span>}
                      </div>
                      <div className="team-row-actions">
                        <span className="num">{ready.counts.get(member.user_id) ?? 0}</span>
                        {isConfirming ? (
                          <>
                            <button type="button" className="button button-primary" disabled={busy !== null} onClick={() => remove(member, label)}>
                              {t.removeYes}
                            </button>
                            <button type="button" className="button" onClick={() => setConfirming(null)} autoFocus>
                              {t.cancel}
                            </button>
                          </>
                        ) : (
                          <button type="button" className="button" disabled={busy !== null} onClick={() => setConfirming(member.user_id)} aria-label={`${t.remove}: ${label}`}>
                            {t.remove}
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
              {ready.members.length === 0 && <p className="muted">{t.noMembers}</p>}
              <p className="team-extra">{fill(t.counterLink, { n: String(unattributed) })}</p>
              {former > 0 && <p className="team-extra">{fill(t.former, { n: String(former) })}</p>}
            </>
          )}
        </section>
      </div>
    </div>
  );
}

function InviteLink({ lang, heading, url, canShare, onCopy, onShare }: { lang: Lang; heading: string; url: string; canShare: boolean; onCopy(url: string): void; onShare(url: string): void }) {
  const t = TEAM_STRINGS[lang];
  return (
    <div className="invite-link">
      <h3>{heading}</h3>
      <p className="invite-url" dir="ltr" aria-label={t.linkLabel}>
        {url}
      </p>
      <div className="invite-actions">
        <button type="button" className="button button-primary" onClick={() => onCopy(url)}>
          {t.copy}
        </button>
        {canShare && (
          <button type="button" className="button" onClick={() => onShare(url)}>
            {t.share}
          </button>
        )}
      </div>
      <p className="invite-note">{t.linkNote}</p>
    </div>
  );
}

function Loading({ label }: { label: string }) {
  return (
    <div className="team-loading" role="status" aria-label={label}>
      <span style={{ width: "60%" }} />
      <span style={{ width: "45%" }} />
    </div>
  );
}

function LoadError({ message, retryLabel, onRetry }: { message: string; retryLabel: string; onRetry(): void }) {
  return (
    <div style={{ display: "grid", gap: 12, justifyItems: "start" }}>
      <p role="alert" className="error-block">
        {message}
      </p>
      <button type="button" className="button" onClick={onRetry}>
        {retryLabel}
      </button>
    </div>
  );
}
