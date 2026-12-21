import { checkAi } from "@/lib/server/ai";

// Whether AI grouping works right now, for the status chip on the sample café. Reads no shop data.

export async function GET() {
  const aiOn = await checkAi().catch(() => false);
  return Response.json({ aiOn }, { headers: { "cache-control": "no-store" } });
}
