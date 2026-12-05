// The desktop sidebar's saved state: whether it's collapsed to its icon rail,
// and how wide it is when open. Both live in localStorage and are mirrored on
// <html>: data-sidebar="collapsed" and the --sidebar-w variable, which the
// shell's CSS reads. SIDEBAR_INIT_SCRIPT applies them before the first paint,
// so the sidebar doesn't flash at the default size on load.

export const SIDEBAR_KEY = "feectory.sidebar.v1";
export const SIDEBAR_WIDTH_KEY = "feectory.sidebar-width.v1";
export const SIDEBAR_ATTR = "data-sidebar";
export const SIDEBAR_WIDTH_VAR = "--sidebar-w";

/** Open sidebar width limits, in px. The CSS falls back to the default. */
export const SIDEBAR_MIN_WIDTH = 220;
export const SIDEBAR_MAX_WIDTH = 360;
export const SIDEBAR_DEFAULT_WIDTH = 260;

export const SIDEBAR_INIT_SCRIPT = `try{var d=document.documentElement;if(localStorage.getItem(${JSON.stringify(SIDEBAR_KEY)})==="collapsed")d.setAttribute(${JSON.stringify(SIDEBAR_ATTR)},"collapsed");var w=parseInt(localStorage.getItem(${JSON.stringify(SIDEBAR_WIDTH_KEY)}),10);if(w>=${SIDEBAR_MIN_WIDTH}&&w<=${SIDEBAR_MAX_WIDTH})d.style.setProperty(${JSON.stringify(SIDEBAR_WIDTH_VAR)},w+"px")}catch(e){}`;

export function clampSidebarWidth(width: number): number {
  if (!Number.isFinite(width)) return SIDEBAR_DEFAULT_WIDTH;
  return Math.round(Math.min(SIDEBAR_MAX_WIDTH, Math.max(SIDEBAR_MIN_WIDTH, width)));
}

function storageGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function storageSet(key: string, value: string | null): void {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // Private mode or blocked storage: the choice just won't persist.
  }
}

export function readSidebarCollapsed(): boolean {
  return storageGet(SIDEBAR_KEY) === "collapsed";
}

export function applySidebarCollapsed(collapsed: boolean): void {
  if (collapsed) document.documentElement.setAttribute(SIDEBAR_ATTR, "collapsed");
  else document.documentElement.removeAttribute(SIDEBAR_ATTR);
  storageSet(SIDEBAR_KEY, collapsed ? "collapsed" : null);
}

export function readSidebarWidth(): number {
  const saved = storageGet(SIDEBAR_WIDTH_KEY);
  return saved === null ? SIDEBAR_DEFAULT_WIDTH : clampSidebarWidth(Number.parseInt(saved, 10));
}

/** Sets the open width now; `persist` also saves it (on drag end, not every move). */
export function applySidebarWidth(width: number, persist: boolean): number {
  const w = clampSidebarWidth(width);
  if (w === SIDEBAR_DEFAULT_WIDTH) document.documentElement.style.removeProperty(SIDEBAR_WIDTH_VAR);
  else document.documentElement.style.setProperty(SIDEBAR_WIDTH_VAR, `${w}px`);
  if (persist) storageSet(SIDEBAR_WIDTH_KEY, w === SIDEBAR_DEFAULT_WIDTH ? null : String(w));
  return w;
}
