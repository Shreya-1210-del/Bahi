/** Minimal in-process queue so the webhook answers at once. Swap for a durable queue (pg-boss, Azure Service Bus) in production. */
export class Queue {
  private chain: Promise<void> = Promise.resolve();
  push(job: () => Promise<void>) { this.chain = this.chain.then(job).catch(e => console.error("job failed", e?.message)); }
  drain() { return this.chain; }
}
const g = globalThis as any; export const queue: Queue = (g.__queue ??= new Queue());
