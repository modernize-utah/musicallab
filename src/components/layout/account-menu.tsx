"use client";

import { signOutAction } from "@/server/auth/actions";
import { Button } from "@/components/ui/button";

export function AccountMenu() {
  return (
    <form action={signOutAction}>
      <Button type="submit" variant="outline">
        Sign out
      </Button>
    </form>
  );
}
