"use server";

// Server actions for /admin. Each one checks the caller is an admin again:
// actions are plain POST endpoints, so the page's own check isn't enough.

import { revalidatePath, revalidateTag } from "next/cache";
import { AdminApiError } from "@/libs/admin/client";
import { adminForAction, type AdminSession } from "@/libs/admin/session";
import type {
  AdminApp,
  AdminAppInput,
  AdminItem,
  AdminItemInput,
  AdminItemMedia,
  BulkRemove,
  PrefillResult,
  StatusChange,
  UploadComplete,
  UploadRequest,
  UploadTicket,
} from "@/libs/admin/types";
import type { MediaVariant } from "@/types/dashboard";

export type ActionResult<T> = { ok: true; data: T } | { ok: false; error: string };

async function run<T>(work: (session: AdminSession) => Promise<T>, { changesCatalog = true } = {}): Promise<ActionResult<T>> {
  const session = await adminForAction();
  if (!session) return { ok: false, error: "You don't have access to the admin." };
  try {
    const data = await work(session);
    if (changesCatalog) {
      // The public catalog refreshes now instead of within a minute.
      revalidateTag("catalog");
      revalidatePath("/admin", "layout");
    }
    return { ok: true, data };
  } catch (error) {
    if (error instanceof AdminApiError) return { ok: false, error: error.message };
    console.error(error);
    return { ok: false, error: "Something went wrong. Try again." };
  }
}

async function exists(load: () => Promise<unknown>): Promise<boolean> {
  try {
    await load();
    return true;
  } catch (error) {
    if (error instanceof AdminApiError && error.status === 404) return false;
    throw error;
  }
}

export async function saveItemAction(id: string, input: AdminItemInput, isNew: boolean): Promise<ActionResult<AdminItem>> {
  return run(async ({ api }) => {
    if (isNew && (await exists(() => api.getItem(id)))) throw new AdminApiError(409, "An item with that ID already exists. Pick another ID.");
    return api.saveItem(id, input);
  });
}

export async function setItemStatusAction(id: string, change: StatusChange): Promise<ActionResult<AdminItem>> {
  return run(({ api }) => api.setItemStatus(id, change));
}

export async function saveAppAction(slug: string, input: AdminAppInput, isNew: boolean): Promise<ActionResult<AdminApp>> {
  return run(async ({ api }) => {
    if (isNew && (await exists(() => api.getApp(slug)))) throw new AdminApiError(409, "An app with that slug already exists. Pick another slug.");
    return api.saveApp(slug, input);
  });
}

export async function setAppStatusAction(slug: string, change: StatusChange): Promise<ActionResult<AdminApp>> {
  return run(({ api }) => api.setAppStatus(slug, change));
}

export async function bulkRemoveAction(input: BulkRemove): Promise<ActionResult<{ items: number; apps: number }>> {
  return run(({ api }) => api.bulkRemove(input));
}

export async function startUploadAction(input: UploadRequest): Promise<ActionResult<UploadTicket>> {
  return run(({ api }) => api.startUpload(input), { changesCatalog: false });
}

export async function completeUploadAction(sha256: string, details: UploadComplete): Promise<ActionResult<AdminItemMedia>> {
  return run(({ api }) => api.completeUpload(sha256, details), { changesCatalog: false });
}

export async function previewUrlAction(sha256: string, variant: MediaVariant): Promise<ActionResult<string | null>> {
  return run(({ api }) => api.previewUrl(sha256, variant), { changesCatalog: false });
}

export async function prefillItemAction(url: string, refresh = false): Promise<ActionResult<PrefillResult>> {
  return run(({ api }) => api.prefillUrl({ url, refresh }), { changesCatalog: false });
}
