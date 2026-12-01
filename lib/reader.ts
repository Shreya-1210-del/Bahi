import { FixtureReader } from "../src/core/extract.ts";
import type { BillReader } from "../src/core/types.ts";
export function getReader(): BillReader {
  if (process.env.BAHI_READER === "fixture") return new FixtureReader();
  throw new Error("NO_READER"); // real vision adapter arrives in Phase 4
}
