import type { Collection } from "@/types/dashboard";

export function collectionDescription(collection: Pick<Collection, "description"> | null | undefined): string {
  return collection?.description || "";
}

export type CollectionTab = "all" | "mine" | "shared";
export type CollectionSort = "added" | "newest" | "oldest";

export const COLLECTION_TABS: { value: CollectionTab; label: string }[] = [
  { value: "all", label: "All" },
  { value: "mine", label: "Private" },
  { value: "shared", label: "Shared" },
];

export const COLLECTION_SORTS: { value: CollectionSort; label: string }[] = [
  { value: "added", label: "Recently added" },
  { value: "newest", label: "Newest posts" },
  { value: "oldest", label: "Oldest posts" },
];
