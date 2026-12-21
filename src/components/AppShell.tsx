"use client";
import Link from "next/link";
import { useState } from "react";
import { Mark } from "./Mark";
import { LangSwitch } from "@/components/i18n/LangSwitch";
import { useLang } from "@/components/i18n/useLang";
import type { Lang } from "@/lib/i18n";
import { STRINGS } from "@/components/owner/strings";

/** Plain text (pages not yet translated), or one string per language. */
export type ShellText = string | Record<Lang, string>;

export type NavLink = { href: string; label: ShellText; icon: "week" | "counter" | "shops" | "account"; current?: boolean };

function textIn(text: ShellText, lang: Lang): string {
  return typeof text === "string" ? text : text[lang];
}

const ICONS: Record<NavLink["icon"], React.ReactNode> = {
  week: <path d="M3 13h3v5H3zM8.5 9h3v9h-3zM14 5h3v13h-3z" fill="none" stroke="currentColor" strokeWidth="1.5" />,
  counter: <path d="M4 3h12v14H4zM7 7h6M7 10h6M7 13h3" fill="none" stroke="currentColor" strokeWidth="1.5" />,
  shops: <path d="M3 8l1.5-4h11L17 8v9H3zM3 8h14M8 17v-5h4v5" fill="none" stroke="currentColor" strokeWidth="1.5" />,
  account: <path d="M10 10a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM3.5 17.5c.8-3 3.4-4.5 6.5-4.5s5.7 1.5 6.5 4.5" fill="none" stroke="currentColor" strokeWidth="1.5" />,
};

function NavItem({ link, lang }: { link: NavLink; lang: Lang }) {
  return (
    <Link className="nav-item" href={link.href} aria-current={link.current ? "page" : undefined}>
      <svg viewBox="0 0 20 20" aria-hidden="true">
        {ICONS[link.icon]}
      </svg>
      {textIn(link.label, lang)}
    </Link>
  );
}

type Props = {
  scope: { name: ShellText; meta: ShellText };
  links: NavLink[];
  footLinks?: NavLink[];
  foot?: React.ReactNode;
  children: React.ReactNode;
};

/** Open-plane shell: a labelled sidebar on the page ground; folds into a top bar and a sheet on a phone. */
export function AppShell({ scope, links, footLinks = [], foot, children }: Props) {
  const { lang, dir } = useLang();
  const t = STRINGS[lang];
  const [menuOpen, setMenuOpen] = useState(false);
  const scopeName = textIn(scope.name, lang);
  const scopeMeta = textIn(scope.meta, lang);
  return (
    <div className="app" dir={dir} lang={lang}>
      <aside className="sidebar" aria-label={t.sidebarAria}>
        <Link className="brand" href="/">
          <Mark /> Missed Sales
        </Link>
        <div className="scope">
          <span className="scope-name">{scopeName}</span>
          <span className="scope-meta">{scopeMeta}</span>
        </div>
        <nav aria-label={t.screensAria}>
          {links.map((link) => (
            <NavItem key={link.href} link={link} lang={lang} />
          ))}
        </nav>
        <div className="sidebar-foot">
          {footLinks.map((link) => (
            <NavItem key={link.href} link={link} lang={lang} />
          ))}
          {foot}
          <div style={{ paddingBlockStart: 8, paddingInline: 8 }}>
            <LangSwitch />
          </div>
        </div>
      </aside>

      <div className="mobile-bar">
        <Link className="brand" href="/" style={{ padding: 0 }}>
          <Mark /> Missed Sales
        </Link>
        <button type="button" className="button" aria-expanded={menuOpen} aria-controls="menu-sheet" onClick={() => setMenuOpen(true)}>
          {t.menu}
        </button>
      </div>
      {menuOpen && (
        <div className="menu-sheet" id="menu-sheet" role="dialog" aria-modal="true" aria-label={t.menu}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
            <div className="scope" style={{ padding: 0 }}>
              <span className="scope-name">{scopeName}</span>
              <span className="scope-meta">{scopeMeta}</span>
            </div>
            <button type="button" className="button" onClick={() => setMenuOpen(false)} autoFocus>
              {t.close}
            </button>
          </div>
          {[...links, ...footLinks].map((link) => (
            <NavItem key={link.href} link={link} lang={lang} />
          ))}
          <div style={{ marginTop: 16 }}>
            <LangSwitch />
          </div>
          {foot && <div style={{ marginTop: 16 }}>{foot}</div>}
        </div>
      )}

      <main className="canvas" id="main">
        {children}
      </main>
    </div>
  );
}
