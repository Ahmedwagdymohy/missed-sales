"use client";
import Link from "next/link";
import { AiStatus } from "./AiStatus";
import { DemoPath } from "@/components/demo/DemoPath";
import { AppShell } from "@/components/AppShell";
import { useLang } from "@/components/i18n/useLang";
import { STRINGS } from "./strings";

/** The sample shop's shell and note, in the chosen language; the week itself comes in as children. */
export function DemoShell({ children }: { children: React.ReactNode }) {
  const { lang } = useLang();
  const t = STRINGS[lang];
  return (
    <AppShell
      scope={{ name: "Café Nour", meta: t.demoMeta }}
      links={[
        { href: "/demo", label: t.theWeek, icon: "week", current: true },
        { href: "/c/cafe-nour", label: t.counter, icon: "counter" },
      ]}
      footLinks={[{ href: "/signup", label: t.setUpOwn, icon: "shops" }]}
    >
      <div className="demo-path-week">
        <DemoPath here="week" />
      </div>
      <p className="demo-strip">
        {t.demoNoteBefore} <Link href="/c/cafe-nour">{t.demoNoteLink}</Link> {t.demoNoteAfter}
      </p>
      <AiStatus />
      {children}
    </AppShell>
  );
}
