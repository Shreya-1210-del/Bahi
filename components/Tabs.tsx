"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export default function Tabs({ labels }: { labels: Record<string, string> }) {
  const p = usePathname();
  const entries = Object.entries(labels);
  return (
    <nav className={`grid gap-2`} style={{ gridTemplateColumns: `repeat(${Math.min(entries.length, 5)}, minmax(0, 1fr))` }} aria-label="Main">
      {entries.map(([href, label]) => {
        const on = p.startsWith(href);
        return (
          <Link key={href} href={href} aria-current={on ? "page" : undefined} className={`btn ${on ? "btn-primary" : "btn-secondary"} btn-block text-sm`}>
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
