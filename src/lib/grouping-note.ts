// The line under a recorded request that says how it was grouped. Honest in both states: it never
// credits the AI unless the AI did the grouping, and it says plainly when AI grouping is off.
import type { Lang } from "./i18n.ts";

export type GroupedBy = "known" | "ai" | "fuzzy" | "new";

const NOTES: Record<Lang, Record<GroupedBy, string> & { newAiOff: string }> = {
  en: {
    known: "Matched a word heard before.",
    fuzzy: "Matched by close spelling.",
    ai: "Grouped by AI.",
    new: "New item.",
    newAiOff: "New item. AI grouping is off right now, so the owner can merge it into another item later.",
  },
  ar: {
    known: "طابق كلمة سُمعت من قبل.",
    fuzzy: "طابق بتهجئة قريبة.",
    ai: "جمّعه الذكاء الاصطناعي.",
    new: "صنف جديد.",
    newAiOff: "صنف جديد. التجميع بالذكاء الاصطناعي متوقف الآن، ويمكن للمالك دمجه مع صنف آخر لاحقًا.",
  },
};

/** `aiOn` is the server's answer for this request; undefined (an older reply) is treated as off. */
export function groupingNote(by: GroupedBy, aiOn: boolean | undefined, lang: Lang): string {
  const notes = NOTES[lang];
  if (by === "new" && aiOn !== true) return notes.newAiOff;
  return notes[by];
}
