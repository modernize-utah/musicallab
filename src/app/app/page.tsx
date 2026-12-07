import type { Metadata } from "next";
import { LabHome } from "@/components/views/lab-home";

export const metadata: Metadata = { title: "Musical Lab" };
export const instant = false;

export default function OverviewPage() {
  return <LabHome />;
}
