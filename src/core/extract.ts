import type { BillReader, Extraction } from "./types.ts";
/** Replays a pre-recorded reading. Used only for tests and the offline demo. */
export class FixtureReader implements BillReader {
  name = "fixture-replay (not a real model)";
  async read(file: Uint8Array | string): Promise<Extraction> { return JSON.parse(typeof file === "string" ? file : Buffer.from(file).toString()); }
}
/** Real adapter lands in Phase 4 once a model key is configured (BAHI_VISION_MODEL). */
