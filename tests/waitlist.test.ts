import test from "node:test"; import assert from "node:assert/strict";
import { validateWaitlist } from "../lib/waitlist.ts"; import { allow } from "../lib/ratelimit.ts";
const ok = { name: "Asha", phone: "98765 43210", businessType: "Shop or trader" };
test("waitlist accepts valid and normalises +91", () => { assert.ok(validateWaitlist(ok).ok); const r: any = validateWaitlist({ ...ok, phone: "+91 98765-43210" }); assert.equal(r.value.phone, "9876543210"); });
test("waitlist rejects bad input", () => { for (const bad of [{ ...ok, name: "A" }, { ...ok, phone: "12345" }, { ...ok, phone: "5876543210" }, { ...ok, businessType: "x" }]) assert.ok(!validateWaitlist(bad).ok); });
test("rate limit blocks the 6th call then recovers", () => { const t = 1000; for (let i = 0; i < 5; i++) assert.ok(allow("k", 5, 1000, t)); assert.ok(!allow("k", 5, 1000, t)); assert.ok(allow("k", 5, 1000, t + 1001)); });
