"use client";
import { OwnerShell } from "@/components/owner/OwnerShell";
import { StaffHome } from "@/components/owner/StaffHome";
import { WeekReport } from "@/components/report/WeekReport";

/** The week for one shop: the client half of /shops/[id], so the server page can choose the language first. Staff get their own shift instead. */
export function OwnerWeek({ shopId }: { shopId: string }) {
  return (
    <OwnerShell shopId={shopId} current="week">
      {(shop, viewer) =>
        shop.role === "staff" ? (
          <StaffHome shop={shop} userId={viewer.userId} />
        ) : (
          <WeekReport
            shop={{ id: shop.id, name: shop.name, area: shop.area, currency: shop.currency, counterCode: shop.counter_code, isDemo: false }}
            role={shop.role}
          />
        )
      }
    </OwnerShell>
  );
}
