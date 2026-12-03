// The hook last picked in demo mode, remembered in this browser so the Hooks
// library can mark it as selected.
const KEY = "feectory.hooks.last";

export function readLastHook(): string | null {
  try {
    return window.localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function writeLastHook(id: string): void {
  try {
    window.localStorage.setItem(KEY, id);
  } catch {
    // Private mode or blocked storage: nothing to remember.
  }
}
