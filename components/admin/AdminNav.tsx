"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx } from "@/components/dashboard/ui";
import { Logo } from "@/components/dashboard/icons";

const TABS = [
  { href: "/admin", label: "Items", match: (p: string) => p === "/admin" || p.startsWith("/admin/items") },
  { href: "/admin/apps", label: "Apps", match: (p: string) => p.startsWith("/admin/apps") },
  { href: "/admin/remove", label: "Remove", match: (p: string) => p.startsWith("/admin/remove") },
  { href: "/admin/audit", label: "Audit log", match: (p: string) => p.startsWith("/admin/audit") },
];

export default function AdminNav({ email }: { email: string }) {
  const pathname = usePathname();
  return (
    <header className="sticky top-0 z-20 border-b border-fc-line bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-14 w-full max-w-[1180px] items-center gap-4 px-4 md:px-8">
        <Link href="/admin" className="flex items-center gap-2 text-fc-ink no-underline">
          <Logo height={20} />
          <span className="text-[15px] font-bold tracking-[-0.02em]">Feectory</span>
          <span className="rounded-md bg-fc-ink px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-white">Admin</span>
        </Link>
        <nav aria-label="Admin" className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto">
          {TABS.map((tab) => {
            const on = tab.match(pathname);
            return (
              <Link
                key={tab.href}
                href={tab.href}
                aria-current={on ? "page" : undefined}
                className={cx(
                  "whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium no-underline transition-colors",
                  on ? "bg-fc-accent-tint text-fc-accent-ink" : "text-fc-ink-2 hover:bg-fc-chip hover:text-fc-ink"
                )}
              >
                {tab.label}
              </Link>
            );
          })}
        </nav>
        <span className="hidden truncate text-xs text-fc-muted md:inline">{email}</span>
        <Link href="/dashboard" className="whitespace-nowrap text-sm font-medium text-fc-accent-ink no-underline hover:underline">
          Open workspace
        </Link>
      </div>
    </header>
  );
}
