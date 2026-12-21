// The sample café's three steps for a first-time visitor: be the customer, see it grouped, read the owner's week.
// Pure, so it runs under plain `node --test`; the browser keeps the state in localStorage under DEMO_PATH_KEY.

export type DemoStep = "asked" | "grouped" | "read";

export type DemoSteps = Readonly<Record<DemoStep, boolean>>;

export const DEMO_STEPS: readonly DemoStep[] = ["asked", "grouped", "read"];

export const DEMO_PATH_KEY = "missed-sales:demo-path";

export const NO_STEPS: DemoSteps = { asked: false, grouped: false, read: false };

/** Stored steps, or none done. Anything unreadable counts as a fresh start. */
export function readSteps(raw: string | null): DemoSteps {
  if (!raw) return NO_STEPS;
  try {
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== "object") return NO_STEPS;
    const stored = value as Record<string, unknown>;
    return { asked: stored.asked === true, grouped: stored.grouped === true, read: stored.read === true };
  } catch {
    return NO_STEPS;
  }
}

/**
 * The steps with one more done. Seeing a request grouped also ticks asking for it. Reading the owner's week
 * ticks only itself: a visitor can open it first, and the counter steps still wait for them.
 */
export function withStep(steps: DemoSteps, step: DemoStep): DemoSteps {
  if (step === "grouped") return { ...steps, asked: true, grouped: true };
  return { ...steps, [step]: true };
}

/** The step to do next, or null when all three are done. */
export function nextStep(steps: DemoSteps): DemoStep | null {
  return DEMO_STEPS.find((step) => !steps[step]) ?? null;
}
