import type { Metadata } from "next";
import { Suspense } from "react";
import ProjectsView from "@/components/dashboard/projects/ProjectsView";

export const metadata: Metadata = { title: "Projects · Feectory" };

export default function ProjectsPage() {
  return (
    <Suspense>
      <ProjectsView />
    </Suspense>
  );
}
