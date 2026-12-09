import { authorizationMessage, callbackUrlFrom, embedCallbackUrl, sessionCookieName } from "@/server/auth/mu-embed";

describe("embedded sign-in callback", () => {
  it("builds the callback on the page origin", () => {
    expect(embedCallbackUrl("https://musicallab.org")).toBe("https://musicallab.org/sign-in/callback");
    expect(embedCallbackUrl("https://musicallab.org/sign-in")).toBe("https://musicallab.org/sign-in/callback");
  });

  it("uses the forwarded host when the request url is internal", () => {
    const header = (name: string) =>
      ({ "x-forwarded-host": "musicallab.org", "x-forwarded-proto": "https" })[name] ?? null;
    expect(callbackUrlFrom("http://127.0.0.1:3000/api/auth/mu-embed", header)).toBe(
      "https://musicallab.org/sign-in/callback",
    );
  });

  it("reads a granted code and a refused email", () => {
    expect(authorizationMessage("?code=mucode_abc&state=abc")).toEqual({
      type: "authorization_response",
      state: "abc",
      code: "mucode_abc",
    });
    expect(authorizationMessage("?error=access_denied&error_description=Refused&state=abc")).toEqual({
      type: "authorization_response",
      state: "abc",
      error: "access_denied",
      error_description: "Refused",
    });
  });

  it("names the session cookie the same way as Auth.js", () => {
    expect(sessionCookieName(false)).toBe("authjs.session-token");
    expect(sessionCookieName(true)).toBe("__Secure-authjs.session-token");
  });
});
