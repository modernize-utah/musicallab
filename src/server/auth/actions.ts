"use server";

import { signIn, signOut } from "@/auth";
import { muAuthProviderId } from "@/server/auth/mu-auth";

export async function signInWithMuAuth() {
  await signIn(muAuthProviderId, { redirectTo: "/app" });
}

export async function signOutAction() {
  await signOut({ redirectTo: "/" });
}
