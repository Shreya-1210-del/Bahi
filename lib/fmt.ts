export const inr = (n: number | null | undefined) => n == null ? "—" : "₹" + n.toLocaleString("en-IN", { maximumFractionDigits: 2 });
export const month = (d = new Date()) => d.toISOString().slice(0, 7);
