import { Suspense } from "react";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { AppShell } from "@/components/layout/app-shell";
import { SetupRequired } from "@/components/setup-required";
import { Skeleton } from "@/components/ui/skeleton";

export const instant = false;

export default function ProductLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<Skeleton className="m-6 h-40 w-[calc(100%-3rem)]" />}>
      <Gate>{children}</Gate>
    </Suspense>
  );
}

async function Gate({ children }: { children: React.ReactNode }) {
  await io();
  if (!process.env.AUTH_SECRET || !process.env.DATABASE_URL) {
    return <SetupRequired />;
  }

  const session = await auth();
  if (!session?.user) {
    redirect("/sign-in");
  }

  const user = { name: session.user.name ?? null, email: session.user.email ?? null };
  return <AppShell user={user}>{children}</AppShell>;
}
