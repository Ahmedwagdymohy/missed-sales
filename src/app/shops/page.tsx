"use client";
import Link from "next/link";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useOwner } from "@/lib/useOwner";
import { Mark } from "@/components/Mark";
import "@/components/auth/auth.css";

/** After sign-in: one shop opens straight away; several are listed; none goes to "add a shop". */
export default function ShopsPage() {
  const owner = useOwner();
  const router = useRouter();

  useEffect(() => {
    if (owner.status === "signed-out") router.replace("/login");
    if (owner.status === "ready" && owner.shops.length === 0) router.replace("/shops/new");
    if (owner.status === "ready" && owner.shops.length === 1) router.replace(`/shops/${owner.shops[0].id}`);
  }, [owner, router]);

  return (
    <main className="auth-page">
      <div className="auth-column">
        <Link className="brand" href="/" style={{ padding: 0 }}>
          <Mark /> Missed Sales
        </Link>
        <h1 className="auth-title">Your shops</h1>
        {owner.status === "error" && (
          <p role="alert" className="error-block">
            {owner.message}
          </p>
        )}
        {owner.status === "ready" && owner.shops.length > 1 ? (
          <ul className="shop-list">
            {owner.shops.map((shop) => (
              <li key={shop.id}>
                <Link className="button button-large shop-link" href={`/shops/${shop.id}`}>
                  <span>{shop.name}</span>
                  <span className="muted">
                    {shop.role === "owner" ? null : <span className="pill">{shop.role === "manager" ? "Manager" : "Staff"}</span>} {shop.area ?? shop.kind}
                  </span>
                </Link>
              </li>
            ))}
            <li>
              <Link className="button-text button" href="/shops/new">
                Add another shop
              </Link>
            </li>
          </ul>
        ) : (
          owner.status !== "error" && <p className="muted">Opening your shop…</p>
        )}
      </div>
    </main>
  );
}
