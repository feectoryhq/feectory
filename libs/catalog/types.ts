// The catalog contract: everything the workspace shows that the Feectory team
// curates. The app reads it only through a CatalogProvider, so the source can
// be the demo data in this repository or Feectory's private Data API.

import type { AdAnalysis, AppNotes, Hook, LibraryItem, Slideshow, TrackedApp } from "@/types/dashboard";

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

export interface CatalogProvider {
  /** Short name for logs and errors, e.g. "demo". */
  readonly name: string;
  /** The whole published catalog. Called on the server only. */
  getCatalog(): Promise<Catalog>;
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
