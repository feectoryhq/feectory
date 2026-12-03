import type { Metadata } from "next";
import { Suspense } from "react";
import LibraryView from "@/components/dashboard/LibraryView";

export const metadata: Metadata = { title: "Library · Feectory" };

export default function LibraryPage() {
  return (
    <Suspense>
      <LibraryView />
    </Suspense>
  );
}
