import { LangProvider } from "@/components/i18n/LangProvider";
import { OwnerWeek } from "@/components/owner/OwnerWeek";
import { langFromRequest } from "@/lib/i18n-server";

export default async function ShopWeekPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const lang = await langFromRequest();
  return (
    <LangProvider initial={lang}>
      <OwnerWeek shopId={id} />
    </LangProvider>
  );
}
