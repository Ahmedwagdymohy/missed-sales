import { connection } from "next/server";
import { Landing } from "@/components/landing/Landing";
import { loadDemoWeek } from "@/lib/server/demo-week";

export default async function Home() {
  await connection();
  const week = await loadDemoWeek();
  return <Landing initialWeek={week} />;
}
