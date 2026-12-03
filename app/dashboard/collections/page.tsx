import { Suspense } from "react";
import type { Metadata } from "next";
import CollectionsView from "@/components/dashboard/collections/CollectionsView";

export const metadata: Metadata = { title: "Collections · Feectory" };

export default function CollectionsPage() {
  return (
    <Suspense>
      <CollectionsView />
    </Suspense>
  );
}
