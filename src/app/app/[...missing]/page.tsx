import type { Metadata } from "next";
import { notFound } from "next/navigation";

export const metadata: Metadata = { title: "Not found" };
export const instant = false;

/** Unmatched `/app` URLs use the signed-in not-found recovery. */
export default function MissingAppPage() {
  notFound();
}
