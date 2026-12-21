import type { Metadata } from "next";
import { LangProvider } from "@/components/i18n/LangProvider";
import { TeamPage } from "@/components/owner/TeamPage";
import { langFromRequest } from "@/lib/i18n-server";

export const metadata: Metadata = { title: "Team · Missed Sales" };

export default async function ShopTeamPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const lang = await langFromRequest();
  return (
    <LangProvider initial={lang}>
      <TeamPage shopId={id} />
    </LangProvider>
  );
}
