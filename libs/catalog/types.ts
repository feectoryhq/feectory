// The catalog contract: everything the workspace shows that the Feectory team
// curates. The app reads it only through a CatalogProvider, so the source can
// be the demo data in this repository or Feectory's private Data API.

import type { AdAnalysis, AppNotes, Hook, LibraryItem, MediaVariant, Slideshow, TrackedApp } from "@/types/dashboard";

/** The published catalog. IDs and slugs are stable: user data refers to them. */
export interface Catalog {
  apps: TrackedApp[];
  /** App categories, in the order the Apps page shows them as tabs. */
  appGroups: string[];
  items: LibraryItem[];
  slideshows: Slideshow[];
  hooks: Hook[];
  /** Curated notes per app, keyed by app slug. Apps without notes are omitted. */
  appNotes: Record<string, AppNotes>;
  /** Curated breakdowns per item, keyed by item ID. Items without one are omitted. */
  itemNotes: Record<string, AdAnalysis>;
}

/** A short-lived link to a hosted media file. */
export interface SignedMedia {
  url: string;
  /** ISO time after which the link stops working. */
  expiresAt: string;
}

export interface CatalogProvider {
  /** Short name for logs and errors, e.g. "demo". */
  readonly name: string;
  /** The whole published catalog. Called on the server only. */
  getCatalog(): Promise<Catalog>;
  /**
   * A signed link to one of an item's hosted media files, or null when it
   * doesn't exist (or is no longer served). Providers without hosted media omit it.
   */
  getMediaUrl?(itemId: string, variant: MediaVariant): Promise<SignedMedia | null>;
}

export const EMPTY_CATALOG: Catalog = {
  apps: [],
  appGroups: [],
  items: [],
  slideshows: [],
  hooks: [],
  appNotes: {},
  itemNotes: {},
};
