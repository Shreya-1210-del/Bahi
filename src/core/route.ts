import type { Decision, Extraction } from "./types.ts";
import { runChecks } from "./validate.ts";

export interface RouteOpts {
  today: Date;
  seen: (v: string, i: string) => boolean;
  minConfidence?: number;
  buyerState?: string | null;
}

const CRITICAL = ["vendor", "date", "total", "gstin"];

/**
 * Route an extraction: hard failures → failed; soft failures / low confidence → needs_ok;
 * all clear → posted. Never guesses silently.
 */
export function route(e: Extraction, o: RouteOpts): Decision {
  const min = o.minConfidence ?? 0.85;
  const checks = runChecks(e, { today: o.today, seen: o.seen, buyerState: o.buyerState });
  const reasons = checks.filter((c) => !c.ok).map((c) => c.reason!);

  if (checks.some((c) => !c.ok && c.hard)) {
    return { status: "failed", checks, reasons };
  }

  const low = CRITICAL.filter(
    (f) => (e.confidence[f] ?? 0) < min && !(f === "gstin" && !e.gstin)
  );
  if (low.length) reasons.push("Some details were hard to read.");

  const status = reasons.length ? "needs_ok" : "posted";
  return { status, checks, reasons };
}
