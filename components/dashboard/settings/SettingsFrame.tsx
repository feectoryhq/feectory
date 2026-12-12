"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { SETTINGS_LABELS, SETTINGS_NAV } from "@/libs/dashboard/settings-data";
import type { SettingsSection } from "@/libs/dashboard/settings-data";
import { routes } from "@/libs/dashboard/routes";
import { TopBar } from "../AppShell";
import { Button, PageBody, PageTitle, cx } from "../ui";

// Settings sections list: a side column on desktop, a scrollable row of tabs
// on tablet and phone.
function SettingsNav({ current }: { current: SettingsSection }) {
  return (
    <nav
      aria-label="Settings sections"
      className="-mx-4 flex min-w-0 gap-1 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0 lg:w-[220px] lg:shrink-0 lg:flex-col lg:gap-0.5 lg:overflow-visible lg:pb-0"
    >
      {SETTINGS_NAV.map((group, gi) => (
        <div key={group.group} className="contents lg:flex lg:flex-col lg:gap-0.5">
          <span className={cx("hidden px-3 pb-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-fc-label lg:block", gi > 0 && "pt-5")}>{group.group}</span>
          {group.items.map((item) => {
            const on = item.id === current;
            return (
              <Link
                key={item.id}
                href={item.href}
                aria-current={on ? "page" : undefined}
                className={cx(
                  "flex h-[38px] shrink-0 items-center whitespace-nowrap rounded-[9px] px-3 text-sm font-medium no-underline transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-fc-accent",
                  on ? "bg-fc-accent-tint text-fc-accent-ink" : "text-fc-ink-2 hover:bg-fc-chip hover:text-fc-ink"
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

// Shared frame for every settings page: top bar, title and sub-navigation.
export default function SettingsFrame({ section, children }: { section: SettingsSection; children?: ReactNode }) {
  return (
    <>
      <TopBar
        crumbs={[{ label: "Settings", href: routes.settings }, { label: SETTINGS_LABELS[section] }]}
        action={
          <Button href={routes.library}>
            Back to library
          </Button>
        }
      />
      <PageBody>
        <PageTitle accent="settings" description="Your profile, plan and the tools Feectory connects to.">
          Workspace
        </PageTitle>
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:gap-10">
          <SettingsNav current={section} />
          <div className="flex min-w-0 flex-1 flex-col gap-6">{children}</div>
        </div>
      </PageBody>
    </>
  );
}
