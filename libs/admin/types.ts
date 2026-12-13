// The wire format of the Data API's admin endpoints (/admin/v1/*), used by the
// /admin pages. It mirrors feectoryhq/feectory-data: api/src/admin-contract.ts.
// Change both together.

import type { ItemKind, Platform } from "@/types/dashboard";

export type Status = "draft" | "published" | "removed";
export type LicensingStatus = "unreviewed" | "attribution_only" | "licensed" | "takedown_requested" | "removed";

export const STATUSES: readonly Status[] = ["draft", "published", "removed"];
export const LICENSING_STATUSES: readonly LicensingStatus[] = ["unreviewed", "attribution_only", "licensed", "takedown_requested", "removed"];
export const PLATFORMS: readonly Platform[] = ["TikTok", "Instagram", "Meta", "YouTube"];
export const KINDS: readonly ItemKind[] = ["Ad", "Organic"];


export interface AdminApp {
  slug: string;
  name: string;
  initial: string;
  color: string;
  category: string;
  group: string;
  blurb: string;
  /** AppNotes as stored, or null. */
  notes: Record<string, unknown> | null;
  sortOrder: number;
  status: Status;
  statusReason: string | null;
  itemCount: number;
  updatedAt: string;
  updatedBy: string | null;
}

/** What PUT /admin/v1/apps/:slug accepts. New apps start as drafts. */
export interface AdminAppInput {
  name: string;
  initial: string;
  color: string;
  category: string;
  group: string;
  blurb?: string;
  notes?: Record<string, unknown> | null;
  sortOrder?: number;
}

export type AdminItemMedia =
  | {
      mode: "hosted";
      sha256: string;
      width: number | null;
      height: number | null;
      durationSeconds: number | null;
      hasThumb: boolean;
      hasPoster: boolean;
    }
  | { mode: "embed"; embedUrl: string }
  | { mode: "none" };

export interface AdminItem {
  id: string;
  appSlug: string;
  kind: ItemKind;
  platform: Platform;
  format: string;
  duration: string;
  /** YYYY-MM-DD */
  publishedAt: string;
  hook: string;
  caption: string;
  bg: string;
  sourceUrl: string;
  advertiser: string;
  media: AdminItemMedia;
  /** AdAnalysis as stored, or null. */
  analysis: Record<string, unknown> | null;
  capturedAt: string | null;
  capturedBy: string | null;
  captureMethod: string | null;
  licensingStatus: LicensingStatus;
  status: Status;
  statusReason: string | null;
  createdAt: string;
  updatedAt: string;
  updatedBy: string | null;
}

/** A row in GET /admin/v1/items: enough for a list, without the analysis. */
export type AdminItemSummary = Omit<AdminItem, "analysis" | "caption" | "capturedAt" | "capturedBy" | "captureMethod">;

/** What PUT /admin/v1/items/:id accepts. New items start as drafts; status changes go through /status. */
export interface AdminItemInput {
  appSlug: string;
  kind: ItemKind;
  platform: Platform;
  format: string;
  duration?: string;
  publishedAt: string;
  hook?: string;
  caption?: string;
  bg?: string;
  sourceUrl: string;
  advertiser: string;
  media: { mode: "hosted"; sha256: string } | { mode: "embed"; embedUrl: string } | { mode: "none" };
  analysis?: Record<string, unknown> | null;
  capturedAt?: string | null;
  captureMethod?: string | null;
  licensingStatus?: LicensingStatus;
}

export interface StatusChange {
  status: Status;
  /** Required when removing. */
  reason?: string;
}

/** POST /admin/v1/remove: everything from one app or advertiser. */
export interface BulkRemove {
  by: "app" | "advertiser";
  value: string;
  reason: string;
}

export interface AuditEntry {
  id: number;
  at: string;
  actor: string | null;
  targetType: string;
  targetId: string;
  change: Record<string, unknown>;
}

/** POST /admin/v1/uploads: start uploading one video and its images. */
export interface UploadRequest {
  sha256: string;
  contentType: string;
  bytes: number;
}

export type UploadPart = "original" | "thumb" | "poster";

export interface UploadTicket {
  /** True when the video is already stored: don't upload it again. */
  exists: boolean;
  /** Where to PUT each part that's still missing. Thumb and poster are JPEG. */
  urls: Partial<Record<UploadPart, string>>;
  expiresAt: string;
}

/** POST /admin/v1/uploads/:sha256/complete, after the PUTs. */
export interface UploadComplete {
  width?: number | null;
  height?: number | null;
  durationSeconds?: number | null;
}

/** POST /admin/v1/prefill: fetch metadata and transcript for a post URL. */
export interface PrefillRequest {
  url: string;
  /** Skip the Data API's ingest cache and fetch fresh metadata. */
  refresh?: boolean;
}

export interface PrefillTranscriptLine {
  start: number;
  end: number;
  text: string;
}

export interface PrefillResult {
  provider: string;
  cached: boolean;
  canonicalUrl: string;
  platform: Platform;
  kind?: ItemKind;
  format?: string;
  advertiser?: string;
  /** YYYY-MM-DD */
  publishedAt?: string;
  durationSeconds?: number | null;
  /** Display length like "0:24". */
  duration?: string;
  caption?: string;
  /** First spoken line or opening sentence, for the curator to verify. */
  hookSuggestion?: string;
  embedUrl?: string | null;
  /** House-format specs starter, like "9:16 · 0:24". */
  specs?: string;
  transcript: PrefillTranscriptLine[];
}
