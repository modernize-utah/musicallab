import { headers } from "next/headers";
import { notFound } from "next/navigation";

export const instant = false;

/** Throws only for Playwright, so the app error boundary can be checked. */
export default async function E2eThrowPage() {
  const headerStore = await headers();
  if (
    process.env.NODE_ENV === "production" ||
    !process.env.E2E_SESSION_SECRET ||
    headerStore.get("x-e2e-secret") !== process.env.E2E_SESSION_SECRET
  ) {
    notFound();
  }
  throw new Error("e2e throw");
}
