import { LabProjectHome } from "@/components/views/lab-project-home";

export const instant = false;
export const metadata = { title: "Lab project" };

export default async function LabProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <LabProjectHome projectId={id} />;
}
