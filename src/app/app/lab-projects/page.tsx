import { LabProjectList } from "@/components/views/lab-project-list";

export const instant = false;
export const metadata = { title: "Lab projects" };

export default function LabProjectsPage() {
  return <LabProjectList />;
}
