"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ComponentType, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { Tooltip } from "react-tooltip";
import { createClient } from "@/libs/supabase/client";
import { routes } from "@/libs/dashboard/routes";
import {
  SIDEBAR_DEFAULT_WIDTH,
  SIDEBAR_MAX_WIDTH,
  SIDEBAR_MIN_WIDTH,
  applySidebarCollapsed,
  applySidebarWidth,
  readSidebarCollapsed,
  readSidebarWidth,
} from "@/libs/dashboard/sidebar";
import type { WorkspaceUser } from "@/types/dashboard";
import { useWorkspace } from "./WorkspaceProvider";
import PaymentNotice from "./billing/PaymentNotice";
import { Avatar, cx, useOutsideClose } from "./ui";
import {
  AppsIcon,
  BookmarkIcon,
  CardIcon,
  CloseIcon,
  FolderIcon,
  GearIcon,
  HookIcon,
  LibraryIcon,
  LinkIcon,
  LogoutIcon,
  Logo,
  MenuIcon,
  SidebarIcon,
  SlidesIcon,
  UpDownIcon,
  UserIcon,
  type IconProps,
} from "./icons";

type NavId = "library" | "apps" | "collections" | "projects" | "hooks" | "slideshows";

interface NavItem {
  id: NavId;
  label: string;
  href: string;
  Icon: ComponentType<IconProps>;
}

const NAV: { section: string; items: NavItem[] }[] = [
  {
    section: "Discover",
    items: [
      { id: "library", label: "Library", href: routes.library, Icon: LibraryIcon },
      { id: "apps", label: "Apps", href: routes.apps, Icon: AppsIcon },
      { id: "collections", label: "Collections", href: routes.collections, Icon: BookmarkIcon },
    ],
  },
  {
    section: "Create",
    items: [
      { id: "projects", label: "Projects", href: routes.projects, Icon: FolderIcon },
      { id: "hooks", label: "Hooks", href: routes.hooks, Icon: HookIcon },
      { id: "slideshows", label: "Slideshows", href: routes.slideshows, Icon: SlidesIcon },
    ],
  },
];

// Mobile bottom tab bar order from the design.
const TABS: NavId[] = ["library", "collections", "projects", "hooks", "apps"];
const NAV_BY_ID = Object.fromEntries(NAV.flatMap((s) => s.items).map((i) => [i.id, i])) as Record<NavId, NavItem>;

// Nav id of the current page; settings pages return "settings", which matches no nav item.
function activeId(pathname: string): string {
  if (pathname.startsWith("/dashboard/library") || pathname === "/dashboard") return "library";
  const seg = pathname.split("/")[2];
  return seg || "library";
}

interface ShellContextValue {
  openDrawer: () => void;
}

const ShellContext = createContext<ShellContextValue>({ openDrawer: () => {} });
export const useShell = () => useContext(ShellContext);

export function displayName(user: WorkspaceUser | null | undefined): string {
  const meta: WorkspaceUser["user_metadata"] = user?.user_metadata || {};
  const name = meta.full_name || meta.name || user?.email?.split("@")[0] || "You";
  return name.charAt(0).toUpperCase() + name.slice(1);
}

async function signOut() {
  try {
    await createClient().auth.signOut();
  } finally {
    window.location.assign("/signin");
  }
}

function AccountMenu({ onNavigate }: { onNavigate: () => void }) {
  const { user } = useWorkspace();
  const name = displayName(user);
  const itemCls = "flex h-[38px] items-center gap-2.5 rounded-lg px-2.5 text-sm text-fc-ink no-underline hover:bg-[#F7F7F8] focus-visible:bg-[#F7F7F8] focus-visible:outline-hidden";
  return (
    <div role="menu" aria-label="Account" className="flex flex-col gap-0.5 rounded-[14px] border border-fc-field bg-white p-1.5 shadow-fc-pop">
      <div className="mb-1 flex items-center gap-2.5 border-b border-fc-line-soft px-2.5 pb-3 pt-2.5">
        <Avatar initial={name.charAt(0)} size={36} />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-sm font-semibold">{name}</span>
          <span className="truncate text-xs text-fc-muted">{user?.email || "Feectory workspace"}</span>
        </span>
        <span className="inline-flex h-[22px] items-center rounded-full bg-fc-accent-tint px-2 text-[11px] font-semibold text-fc-accent-ink">Pro</span>
      </div>
      <Link role="menuitem" href={routes.settingsProfile} className={itemCls} onClick={onNavigate}>
        <UserIcon size={16} className="text-fc-muted" />
        Profile
      </Link>
      <Link role="menuitem" href={routes.settings} className={itemCls} onClick={onNavigate}>
        <CardIcon size={16} className="text-fc-muted" />
        Subscription
      </Link>
      <Link role="menuitem" href={routes.settingsConnections} className={itemCls} onClick={onNavigate}>
        <LinkIcon size={16} className="text-fc-muted" />
        Connections
        <span className="ml-auto text-xs text-fc-muted">Claude, Codex</span>
      </Link>
      <Link role="menuitem" href={routes.settings} className={itemCls} onClick={onNavigate}>
        <GearIcon size={16} className="text-fc-muted" />
        All settings
        <span className="ml-auto text-xs text-fc-muted">⌘ ,</span>
      </Link>
      <div aria-hidden="true" className="my-1 h-px bg-fc-line-soft" />
      <button role="menuitem" type="button" onClick={signOut} className={cx(itemCls, "w-full text-left text-fc-ink-2")}>
        <LogoutIcon size={16} className="text-fc-muted" />
        Log out
      </button>
    </div>
  );
}

function AccountButton({ compact }: { compact?: boolean }) {
  const { user } = useWorkspace();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useOutsideClose(ref, close, open);
  const name = displayName(user);
  return (
    <div ref={ref} className="relative">
      {open && (
        <div className={cx("absolute bottom-full z-40 mb-2", compact ? "left-0 w-[280px]" : "left-0 right-0 collapsed:right-auto collapsed:w-[280px]")}>
          <AccountMenu onNavigate={close} />
        </div>
      )}
      <button
        type="button"
        aria-label="Account menu"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={cx(
          "flex items-center rounded-[10px] text-left transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-fc-accent",
          compact ? "h-11 w-11 justify-center rounded-full" : "w-full gap-2.5 overflow-hidden p-2 transition-[padding] duration-200 collapsed:p-1 motion-reduce:transition-none",
          open ? "bg-fc-chip" : "hover:bg-fc-chip"
        )}
      >
        <Avatar initial={name.charAt(0)} size={32} />
        {!compact && (
          <>
            <span className={cx("flex min-w-0 flex-1 flex-col", FADE)}>
              <span className="truncate text-sm font-medium text-fc-ink">{name}</span>
              <span className="truncate text-xs text-fc-muted">{user?.email || " "}</span>
            </span>
            <UpDownIcon size={16} className={cx("shrink-0 text-fc-label", FADE)} />
          </>
        )}
      </button>
    </div>
  );
}

// Text that fades out while the sidebar collapses to icons (lg and up only).
const FADE = "transition-opacity duration-200 collapsed:opacity-0 motion-reduce:transition-none";
const NAV_TOOLTIP = "nav-tooltip";
const SIDEBAR_TOOLTIP = "sidebar-tooltip";
const tooltipCls = "z-[60]! rounded-lg! bg-fc-ink! px-2.5! py-1.5! text-xs! font-medium! text-white! shadow-fc-pop!";

function Brand() {
  return (
    // Collapsed, pl-3 puts the 15px-wide logo on the rail's center line.
    <Link
      href={routes.library}
      className="flex h-10 items-center gap-2.5 overflow-hidden whitespace-nowrap px-2 text-fc-ink no-underline transition-[padding] duration-200 collapsed:pl-3 motion-reduce:transition-none"
    >
      <Logo height={24} className="shrink-0" />
      <span className={cx("text-xl font-bold tracking-[-0.02em]", FADE)}>Feectory</span>
    </Link>
  );
}

const sidebarToggleCls =
  "flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] text-fc-muted transition-colors hover:bg-fc-chip hover:text-fc-ink focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-fc-accent";

interface FullNavProps {
  current: string;
  onNavigate?: () => void;
  /** Desktop only: shows the collapse/expand button. Omitted in the phone drawer. */
  onToggle?: () => void;
  collapsed?: boolean;
}

function FullNav({ current, onNavigate, onToggle, collapsed = false }: FullNavProps) {
  // Collapsed, the labels are hidden, so each item gets a tooltip instead. The
  // desktop nav always carries the anchors; its tooltip is hidden while open.
  const tip = (content: string) => (onToggle ? { "data-tooltip-id": SIDEBAR_TOOLTIP, "data-tooltip-content": content } : {});
  const toggleLabel = collapsed ? "Expand sidebar" : "Collapse sidebar";
  return (
    <nav aria-label="Main" className="relative flex h-full min-h-[560px] flex-col overflow-y-auto px-4 pb-5 pt-6 collapsed:overflow-visible">
      <Brand />
      {onToggle && (
        <button
          type="button"
          aria-label={toggleLabel}
          aria-expanded={!collapsed}
          onClick={onToggle}
          {...tip(toggleLabel)}
          // Sits beside the logo when open and glides under it when collapsed.
          className={cx(
            sidebarToggleCls,
            "absolute left-[calc(var(--sidebar-w,260px)_-_52px)] top-[26px] transition-[left,top,background-color,color] duration-200 collapsed:left-[18px] collapsed:top-[72px] motion-reduce:transition-none [[data-sidebar-resizing]_&]:transition-none"
          )}
        >
          <SidebarIcon size={18} />
        </button>
      )}
      {NAV.map((group, gi) => (
        <div
          key={group.section}
          // Collapsed, the first section moves down to leave room for the expand button and its divider.
          className={cx("flex flex-col gap-0.5", gi === 0 ? "mt-8 transition-[margin] duration-200 collapsed:mt-[52px] motion-reduce:transition-none" : "mt-6")}
        >
          <div className="relative">
            <div className={cx("overflow-hidden whitespace-nowrap px-3 pb-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-fc-label", FADE)}>{group.section}</div>
            {/* Collapsed, a divider takes the title's place: under the expand button
                for the first section, midway between sections for the rest. */}
            <div
              aria-hidden="true"
              className={cx(
                "pointer-events-none absolute inset-x-0 h-px bg-fc-line opacity-0 transition-opacity duration-200 collapsed:opacity-100 motion-reduce:transition-none",
                gi === 0 ? "top-2" : "top-0"
              )}
            />
          </div>
          {group.items.map(({ id, label, href, Icon }) => {
            const on = id === current;
            return (
              <Link
                key={id}
                href={href}
                onClick={onNavigate}
                aria-current={on ? "page" : undefined}
                {...tip(label)}
                className={cx(
                  "flex h-10 items-center gap-3 overflow-hidden whitespace-nowrap rounded-[10px] px-3 text-sm font-medium no-underline transition-[color,background-color,padding] duration-200 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-fc-accent collapsed:px-[11px] motion-reduce:transition-none",
                  on ? "bg-fc-accent-tint text-fc-accent-ink" : "text-fc-ink-2 hover:bg-fc-chip hover:text-fc-ink"
                )}
              >
                <Icon size={18} className="shrink-0" />
                <span className={FADE}>{label}</span>
              </Link>
            );
          })}
        </div>
      ))}
      <div className="mt-auto border-t border-fc-line pt-3.5">
        <AccountButton />
      </div>
    </nav>
  );
}

// The tablet layout (md to lg): icons only, always.
function RailNav({ current }: { current: string }) {
  return (
    <nav aria-label="Main" className="flex h-full min-h-[560px] flex-col items-center gap-1 px-3 pb-5 pt-6">
      <Link href={routes.library} aria-label="Feectory, Library" className="flex h-10 items-center">
        <Logo height={24} />
      </Link>
      <div className="h-7" />
      {NAV.map((group, gi) => (
        <div key={group.section} className="flex flex-col items-center gap-1">
          {gi > 0 && <div aria-hidden="true" className="my-2.5 h-px w-6 bg-fc-line" />}
          {group.items.map(({ id, label, href, Icon }) => {
            const on = id === current;
            return (
              <Link
                key={id}
                href={href}
                aria-label={label}
                data-tooltip-id={NAV_TOOLTIP}
                data-tooltip-content={label}
                aria-current={on ? "page" : undefined}
                className={cx(
                  "flex h-11 w-11 items-center justify-center rounded-[10px] transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-fc-accent",
                  on ? "bg-fc-accent-tint text-fc-accent-ink" : "text-fc-ink-2 hover:bg-fc-chip"
                )}
              >
                <Icon size={20} />
              </Link>
            );
          })}
        </div>
      ))}
      <div className="mt-auto">
        <AccountButton compact />
      </div>
    </nav>
  );
}

const RESIZE_STEP = 16;

function setResizing(on: boolean) {
  const root = document.documentElement;
  if (on) root.setAttribute("data-sidebar-resizing", "");
  else root.removeAttribute("data-sidebar-resizing");
  document.body.style.cursor = on ? "col-resize" : "";
  document.body.style.userSelect = on ? "none" : "";
}

// Drag the open sidebar's right edge to resize it, between SIDEBAR_MIN_WIDTH and
// SIDEBAR_MAX_WIDTH. Arrow keys work too; double-click resets the default width.
function ResizeHandle() {
  const [width, setWidth] = useState(SIDEBAR_DEFAULT_WIDTH);
  const drag = useRef<{ startX: number; startWidth: number } | null>(null);
  useEffect(() => setWidth(readSidebarWidth()), []);

  const resize = (next: number, persist: boolean) => setWidth(applySidebarWidth(next, persist));
  const end = (e: ReactPointerEvent) => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    setResizing(false);
    resize(d.startWidth + e.clientX - d.startX, true);
  };

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize sidebar"
      aria-valuemin={SIDEBAR_MIN_WIDTH}
      aria-valuemax={SIDEBAR_MAX_WIDTH}
      aria-valuenow={width}
      tabIndex={0}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { startX: e.clientX, startWidth: width };
        setResizing(true);
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (d) resize(d.startWidth + e.clientX - d.startX, false);
      }}
      onPointerUp={end}
      onPointerCancel={end}
      onDoubleClick={() => resize(SIDEBAR_DEFAULT_WIDTH, true)}
      onKeyDown={(e) => {
        const step = e.shiftKey ? RESIZE_STEP * 3 : RESIZE_STEP;
        const next =
          e.key === "ArrowLeft" ? width - step
          : e.key === "ArrowRight" ? width + step
          : e.key === "Home" ? SIDEBAR_MIN_WIDTH
          : e.key === "End" ? SIDEBAR_MAX_WIDTH
          : null;
        if (next === null) return;
        e.preventDefault();
        resize(next, true);
      }}
      className="group/handle absolute inset-y-0 -right-1.5 z-10 w-3 cursor-col-resize touch-none focus-visible:outline-hidden"
    >
      {/* The edge line lights up on hover and while dragging. */}
      <span
        aria-hidden="true"
        className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-transparent transition-colors group-hover/handle:bg-fc-accent-line group-focus-visible/handle:bg-fc-accent [[data-sidebar-resizing]_&]:bg-fc-accent"
      />
      {/* The grip shows when the pointer is over the sidebar. */}
      <span
        aria-hidden="true"
        className="absolute left-1/2 top-1/2 flex h-7 w-3.5 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-fc-line bg-white text-fc-label opacity-0 shadow-[0_1px_3px_rgba(23,23,40,0.08)] transition-opacity group-hover/sidebar:opacity-100 group-hover/handle:text-fc-accent group-focus-visible/handle:opacity-100 [[data-sidebar-resizing]_&]:text-fc-accent [[data-sidebar-resizing]_&]:opacity-100"
      >
        <svg width="6" height="14" viewBox="0 0 6 14" fill="currentColor" aria-hidden="true" focusable="false">
          <circle cx="1.5" cy="3" r="1" />
          <circle cx="4.5" cy="3" r="1" />
          <circle cx="1.5" cy="7" r="1" />
          <circle cx="4.5" cy="7" r="1" />
          <circle cx="1.5" cy="11" r="1" />
          <circle cx="4.5" cy="11" r="1" />
        </svg>
      </span>
    </div>
  );
}

function MobileTabBar({ current }: { current: string }) {
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-fc-line bg-white px-2 pt-1.5 md:hidden"
      style={{ paddingBottom: "max(18px, env(safe-area-inset-bottom))" }}
    >
      {TABS.map((id) => {
        const { label, href, Icon } = NAV_BY_ID[id];
        const on = id === current;
        return (
          <Link
            key={id}
            href={href}
            aria-current={on ? "page" : undefined}
            className={cx("flex flex-col items-center justify-center gap-[3px] text-[11px] no-underline", on ? "font-semibold text-fc-accent-ink" : "font-medium text-[#5F5F6B]")}
          >
            <span className={cx("flex h-7 w-11 items-center justify-center rounded-full", on && "bg-fc-accent-tint")}>
              <Icon size={18} strokeWidth={1.8} />
            </span>
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

function MobileDrawer({ open, onClose, current }: { open: boolean; onClose: () => void; current: string }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true" aria-label="Menu">
      <div className="absolute inset-0 bg-[rgba(23,23,28,0.48)]" onClick={onClose} />
      <div className="absolute inset-y-0 left-0 w-[280px] max-w-[85vw] border-r border-fc-line bg-fc-side">
        <button type="button" aria-label="Close menu" onClick={onClose} className="absolute right-3 top-6 flex h-10 w-10 items-center justify-center rounded-[10px] text-fc-muted hover:bg-fc-chip">
          <CloseIcon size={18} />
        </button>
        <FullNav current={current} onNavigate={onClose} />
      </div>
    </div>
  );
}

export default function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const current = activeId(pathname);
  const [drawer, setDrawer] = useState(false);

  useEffect(() => setDrawer(false), [pathname]);

  // The early script in the root layout already applied the saved choice on a
  // full load; this also covers arriving here by client-side navigation.
  const [collapsed, setCollapsed] = useState(false);
  useEffect(() => {
    const saved = readSidebarCollapsed();
    applySidebarCollapsed(saved);
    setCollapsed(saved);
  }, []);
  const toggleSidebar = useCallback(() => {
    setCollapsed((was) => {
      applySidebarCollapsed(!was);
      return !was;
    });
  }, []);

  // ⌘, / Ctrl+, opens settings, as shown in the account menu.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === ",") {
        e.preventDefault();
        router.push(routes.settings);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [router]);

  return (
    <ShellContext.Provider value={{ openDrawer: () => setDrawer(true) }}>
      <div className="flex min-h-screen bg-white text-fc-ink">
        {/* Fixed, not sticky: the global overflow-x on html/body would break sticky here. */}
        {/* Below lg the sidebar is the icon rail. On lg and up it's the full nav at
            the user's width (--sidebar-w), which narrows to icons when collapsed. */}
        <aside className="group/sidebar fixed inset-y-0 left-0 z-30 hidden border-r border-fc-line bg-fc-side transition-[width] duration-200 ease-out motion-reduce:transition-none md:block md:w-[72px] lg:w-[var(--sidebar-w,260px)] collapsed:w-[72px] [[data-sidebar-resizing]_&]:transition-none">
          <div className="hidden h-full lg:block">
            <FullNav current={current} onToggle={toggleSidebar} collapsed={collapsed} />
          </div>
          <div className="h-full lg:hidden">
            <RailNav current={current} />
          </div>
          <div className="hidden lg:block collapsed:hidden">
            <ResizeHandle />
          </div>
        </aside>
        <main className="flex min-w-0 flex-1 flex-col transition-[padding] duration-200 ease-out motion-reduce:transition-none md:pl-[72px] lg:pl-[var(--sidebar-w,260px)] collapsed:pl-[72px] [[data-sidebar-resizing]_&]:transition-none">
          <PaymentNotice />
          {children}
        </main>
      </div>
      <MobileTabBar current={current} />
      <MobileDrawer open={drawer} onClose={() => setDrawer(false)} current={current} />
      <Tooltip id={NAV_TOOLTIP} place="right" offset={14} delayShow={150} noArrow opacity={1} className={tooltipCls} />
      <Tooltip id={SIDEBAR_TOOLTIP} hidden={!collapsed} place="right" offset={14} delayShow={150} noArrow opacity={1} className={tooltipCls} />
    </ShellContext.Provider>
  );
}

export interface Crumb {
  label: string;
  /** Omitted for crumbs that aren't links; the last crumb never links. */
  href?: string;
}

interface TopBarProps {
  crumbs?: Crumb[];
  action?: ReactNode;
  mobileAction?: ReactNode;
}

// 64px page bar: breadcrumbs on the left, one primary action on the right.
// On phones it becomes the 56px app bar with the menu button and `mobileAction`.
export function TopBar({ crumbs = [], action, mobileAction }: TopBarProps) {
  const { openDrawer } = useShell();
  return (
    <>
      <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b border-fc-line bg-white pl-1 pr-2 md:hidden">
        <button type="button" aria-label="Open menu" onClick={openDrawer} className="flex h-11 w-11 items-center justify-center rounded-[10px] text-fc-ink hover:bg-fc-chip">
          <MenuIcon size={20} />
        </button>
        <Link href={routes.library} className="flex items-center gap-2 text-fc-ink no-underline">
          <Logo height={20} />
          <span className="text-[17px] font-bold tracking-[-0.02em]">Feectory</span>
        </Link>
        <span className="flex-1" />
        {mobileAction}
      </header>
      <header className="hidden h-16 items-center justify-between gap-4 border-b border-fc-line px-6 md:flex lg:px-10">
        <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-2 text-sm">
          {crumbs.map((c, i) => {
            const last = i === crumbs.length - 1;
            return (
              <span key={`${c.label}-${i}`} className="flex min-w-0 items-center gap-2">
                {i > 0 && (
                  <span aria-hidden="true" className="text-[#C4C4CC]">
                    /
                  </span>
                )}
                {last || !c.href ? (
                  <span aria-current={last ? "page" : undefined} className={cx("truncate", last ? "font-medium text-fc-ink" : "text-fc-muted")}>
                    {c.label}
                  </span>
                ) : (
                  <Link href={c.href} className="truncate text-fc-muted no-underline hover:text-fc-ink">
                    {c.label}
                  </Link>
                )}
              </span>
            );
          })}
        </nav>
        <div className="flex shrink-0 items-center gap-2">{action}</div>
      </header>
    </>
  );
}
