import type { Metadata } from "next";
import { LangProvider } from "@/components/i18n/LangProvider";
import { JoinInvite } from "@/components/owner/JoinInvite";
import { langFromRequest } from "@/lib/i18n-server";

export const metadata: Metadata = { title: "Join a shop · Missed Sales", robots: { index: false } };

export default async function JoinPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const lang = await langFromRequest();
  return (
    <LangProvider initial={lang}>
      <JoinInvite token={token} />
    </LangProvider>
  );
}
