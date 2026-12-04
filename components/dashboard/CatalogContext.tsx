"use client";

// Makes the catalog the dashboard layout loaded on the server available to
// the workspace's client components, with lookups by ID.

import { createContext, useContext, useMemo, type ReactNode } from "react";
import type { Catalog } from "@/libs/catalog/types";
import type { Hook, LibraryItem, Slideshow, TrackedApp } from "@/types/dashboard";

export interface CatalogView extends Catalog {
  /** Distinct item formats, in catalog order (for the Library filter). */
  formats: string[];
  getApp: (slug: string | null | undefined) => TrackedApp | null;
  /** A catalog item. Links added in the browser aren't here; use the workspace's getItem for those. */
  getCatalogItem: (id: string) => LibraryItem | null;
  getSlideshow: (id: string) => Slideshow | null;
  getHook: (id: string | null | undefined) => Hook | null;
}

const CatalogContext = createContext<CatalogView | null>(null);

function byKey<T>(list: T[], key: (value: T) => string): Map<string, T> {
  return new Map(list.map((value) => [key(value), value]));
}

export function CatalogContextProvider({ catalog, children }: { catalog: Catalog; children: ReactNode }) {
  const value = useMemo<CatalogView>(() => {
    const apps = byKey(catalog.apps, (a) => a.slug);
    const items = byKey(catalog.items, (i) => i.id);
    const slideshows = byKey(catalog.slideshows, (s) => s.id);
    const hooks = byKey(catalog.hooks, (h) => h.id);
    return {
      ...catalog,
      formats: [...new Set(catalog.items.map((i) => i.format))],
      getApp: (slug) => (slug ? apps.get(slug) ?? null : null),
      getCatalogItem: (id) => items.get(id) ?? null,
      getSlideshow: (id) => slideshows.get(id) ?? null,
      getHook: (id) => (id ? hooks.get(id) ?? null : null),
    };
  }, [catalog]);

  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>;
}

export function useCatalog(): CatalogView {
  const catalog = useContext(CatalogContext);
  if (!catalog) throw new Error("useCatalog must be used inside CatalogContextProvider");
  return catalog;
}
