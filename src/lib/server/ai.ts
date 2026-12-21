import "server-only";
import { estimatedPrice } from "../price";
import { parseBriefing, placeholderFacts, type Briefing, type BriefingFacts } from "../briefing";
import { BedrockRuntimeClient, ConverseCommand } from "@aws-sdk/client-bedrock-runtime";
import { fromNodeProviderChain } from "@aws-sdk/credential-providers";

export type AiItem = { id: string; name_en: string; name_ar: string | null };
export type AiVerdict =
  | { kind: "match"; itemId: string }
  | { kind: "new"; nameEn: string; nameAr: string | null; price: number | null };

let client: BedrockRuntimeClient | undefined;

function modelId(): string | undefined {
  return process.env.BEDROCK_MODEL_ID ?? process.env.AI_MODEL_ID;
}

export function aiAvailable(): boolean {
  return Boolean(modelId() && (process.env.BEDROCK_REGION ?? process.env.AWS_REGION));
}

const INSTRUCTIONS = `You group customer requests for a small shop.
A staff member typed or said what a customer asked for that the shop did not have. It may be in any language or
script, transliterated into another script, a brand name or a typo. Decide whether it is the same product as one of the shop's existing items.
Same product means a customer asking for either would be satisfied by the same thing on the shelf
(a brand name for a product counts as that product; a different flavour or size of a different product does not).
Answer with JSON only, no prose:
{"match": "<existing item id>"} when it is one of the items, or
{"match": null, "name_en": "<short English product name, Title case>", "name_ar": "<short Arabic name>", "price": <typical retail price for one unit in the shop's currency, a number, or null if unknown>}`;

function parseVerdict(text: string, items: AiItem[]): AiVerdict | undefined {
  const json = text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1);
  let value: unknown;
  try {
    value = JSON.parse(json);
  } catch {
    return undefined;
  }
  if (!value || typeof value !== "object") return undefined;
  const answer = value as Record<string, unknown>;
  if (typeof answer.match === "string") {
    return items.some((item) => item.id === answer.match) ? { kind: "match", itemId: answer.match } : undefined;
  }
  const nameEn = typeof answer.name_en === "string" ? answer.name_en.trim().slice(0, 80) : "";
  if (!nameEn) return undefined;
  const nameAr = typeof answer.name_ar === "string" && answer.name_ar.trim() ? answer.name_ar.trim().slice(0, 80) : null;
  const price = estimatedPrice(answer.price);
  return { kind: "new", nameEn, nameAr, price };
}

/** Asks Amazon Bedrock which item the words belong to. Undefined when the model is unavailable or unsure. */
export async function groupWithAi(
  said: string,
  items: AiItem[],
  shop: { kind: string; currency: string },
): Promise<AiVerdict | undefined> {
  const model = modelId();
  if (!model || !aiAvailable()) return undefined;
  client ??= new BedrockRuntimeClient({
    region: process.env.BEDROCK_REGION ?? process.env.AWS_REGION,
    credentials: fromNodeProviderChain(),
  });
  const catalogue = items.slice(0, 200).map((item) => ({ id: item.id, en: item.name_en, ar: item.name_ar }));
  const prompt = `Shop type: ${shop.kind}. Currency: ${shop.currency}.
Existing items: ${JSON.stringify(catalogue)}
Customer asked for: ${JSON.stringify(said)}`;

  try {
    const response = await client.send(
      new ConverseCommand({
        modelId: model,
        system: [{ text: INSTRUCTIONS }],
        messages: [{ role: "user", content: [{ text: prompt }] }],
        inferenceConfig: { maxTokens: 120, temperature: 0 },
      }),
      { abortSignal: AbortSignal.timeout(8000) },
    );
    const text = response.output?.message?.content?.map((part) => part.text ?? "").join("") ?? "";
    return parseVerdict(text, items);
  } catch (error) {
    console.error("Bedrock grouping failed", error instanceof Error ? error.name : error);
    return undefined;
  }
}

const BRIEFING_INSTRUCTIONS = `You write a three-line weekly summary for a busy small-shop owner.
The facts are JSON about what customers asked for that the shop did not have:
- "stock": the item most worth ordering first, its requests this week ("asks") and the money turned away ("lost", in the currency given), or null.
- "rising": an item asked for much more this week ("asks") than usual: "asksBefore" requests in the "weeks" earlier weeks together (not per week). asksBefore 0 means the item is new this week. Or null.
- "quiet": an item asked for last week ("asksBefore") with no requests this week, or null.
- "asks" is all requests this week; "unpriced" is requests this week for items with no price.
Item names are placeholders such as {STOCK}, {RISING} and {QUIET}. Copy each placeholder exactly as written, once, in its own sentence only.
Answer with JSON only, no prose: {"stock": "...", "rising": "...", "quiet": "..."}
Each value is one short, plain English sentence, at most 160 characters, with no exclamation marks and no links.
Use only the given facts. Write numbers as digits, exactly as given; never invent, add, round or estimate a number, and never spell numbers as words.
"stock" may use only stock.asks, stock.lost and asks (or asks and unpriced when stock is null).
"rising" may use only rising.asks, rising.asksBefore and rising.weeks. "quiet" may use only quiet.asksBefore.
When a fact is null, say plainly that there is nothing to report for that line, with no numbers.
For "quiet", do not tell the owner to stop buying the item: fewer requests may mean it is now on the shelf.`;

/** Asks Amazon Bedrock to word the briefing. Undefined when the model is unavailable or its reply fails any check. */
export async function writeBriefing(facts: BriefingFacts): Promise<Briefing | undefined> {
  const model = modelId();
  if (!model || !aiAvailable()) return undefined;
  client ??= new BedrockRuntimeClient({
    region: process.env.BEDROCK_REGION ?? process.env.AWS_REGION,
    credentials: fromNodeProviderChain(),
  });

  try {
    const response = await client.send(
      new ConverseCommand({
        modelId: model,
        system: [{ text: BRIEFING_INSTRUCTIONS }],
        messages: [{ role: "user", content: [{ text: `Facts: ${JSON.stringify(placeholderFacts(facts))}` }] }],
        inferenceConfig: { maxTokens: 220, temperature: 0.2 },
      }),
      { abortSignal: AbortSignal.timeout(8000) },
    );
    const text = response.output?.message?.content?.map((part) => part.text ?? "").join("") ?? "";
    return parseBriefing(text, facts);
  } catch (error) {
    console.error("Bedrock briefing failed", error instanceof Error ? error.name : "unknown");
    return undefined;
  }
}
