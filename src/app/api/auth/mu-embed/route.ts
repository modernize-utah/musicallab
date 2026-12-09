import { NextResponse } from "next/server";
import { completeEmbeddedSignIn, EmbedSignInError } from "@/server/auth/embedded-session";
import { callbackUrlFrom, sessionCookieName } from "@/server/auth/mu-embed";
import { muAuthConfigured } from "@/server/auth/mu-auth";

export async function POST(request: Request) {
  if (!muAuthConfigured()) {
    return NextResponse.json({ error: "Sign-in is not configured." }, { status: 500 });
  }
  const body = (await request.json().catch(() => null)) as { code?: unknown; verifier?: unknown } | null;
  const code = typeof body?.code === "string" ? body.code : "";
  const verifier = typeof body?.verifier === "string" ? body.verifier : "";
  const redirectUri = callbackUrlFrom(request.url, (name) => request.headers.get(name));
  try {
    const session = await completeEmbeddedSignIn({ code, verifier, redirectUri });
    const response = NextResponse.json({ ok: true });
    response.cookies.set({
      name: sessionCookieName(process.env.NODE_ENV === "production"),
      value: session.sessionToken,
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure: process.env.NODE_ENV === "production",
      expires: session.expires,
    });
    return response;
  } catch (error) {
    const status = error instanceof EmbedSignInError ? error.status : 500;
    const message = error instanceof EmbedSignInError ? error.message : "Sign-in could not be completed.";
    return NextResponse.json({ error: message }, { status });
  }
}
