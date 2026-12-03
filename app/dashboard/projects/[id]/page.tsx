import type { Metadata } from "next";
import ProjectDetail from "@/components/dashboard/projects/ProjectDetail";

// The page holds no server data (the project loads in the browser), so each
// id renders once on first visit and is then served static.
export const generateStaticParams = (): { id: string }[] => [];

export const metadata: Metadata = { title: "Project · Feectory" };

interface ProjectPageProps {
  params: Promise<{ id: string }>;
}

export default async function ProjectPage({ params }: ProjectPageProps) {
  const { id } = await params;
  return <ProjectDetail id={id} />;
}
