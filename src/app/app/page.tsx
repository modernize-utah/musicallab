import type { Metadata } from "next";
import { DashboardView } from "@/components/views/dashboard-view";

export const metadata: Metadata = { title: "Overview" };
export const instant = false;

export default function OverviewPage() {
  return <DashboardView />;
}
