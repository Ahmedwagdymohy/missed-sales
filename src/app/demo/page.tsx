import type { Metadata } from "next";
import { connection } from "next/server";
import { LangProvider } from "@/components/i18n/LangProvider";
import { DemoShell } from "@/components/owner/DemoShell";
import { WeekReport } from "@/components/report/WeekReport";
import { langFromRequest } from "@/lib/i18n-server";
import { refreshDemoShop } from "@/lib/server/admin";

export const metadata: Metadata = { title: "Café Nour, the owner's week · Missed Sales" };

export default async function DemoOwnerPage() {
  await connection();
  await refreshDemoShop().catch(() => undefined);
  const lang = await langFromRequest();

  return (
    <LangProvider initial={lang}>
      <DemoShell>
        <WeekReport
          shop={{ id: "00000000-0000-4000-8000-000000000001", name: "Café Nour", area: "Maadi, Cairo", currency: "EGP", counterCode: "cafe-nour", isDemo: true }}
          role="demo"
        />
      </DemoShell>
    </LangProvider>
  );
}
