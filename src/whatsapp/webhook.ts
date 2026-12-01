import { verifySignature } from "./signature.ts"; import { parseWebhook } from "./parse.ts"; import { handle, type Deps } from "./handler.ts"; import { queue } from "../queue.ts";
/** Verify, parse, queue, answer. Slow work never blocks the reply to Meta. */
export function processWebhook(raw: string, sig: string | null, secret: string | undefined, deps: Deps) {
  if (!verifySignature(raw, sig, secret)) return { status: 401 };
  for (const m of parseWebhook(raw)) queue.push(() => handle(m, deps));
  return { status: 200 };
}
