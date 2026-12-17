export const muAuthIssuer = "https://mu-auth.org";
export const embedCallbackPath = "/sign-in/callback";

export type AuthorizationMessage = {
  type: "authorization_response";
  state: string | null;
  code?: string | null;
  error?: string | null;
  error_description?: string | null;
};

export function embedCallbackUrl(origin: string) {
  const url = new URL(origin);
  return `${url.origin}${embedCallbackPath}`;
}

export function callbackUrlFrom(requestUrl: string, header: (name: string) => string | null) {
  const request = new URL(requestUrl);
  const host = header("x-forwarded-host")?.split(",")[0]?.trim() || header("host") || request.host;
  const proto = header("x-forwarded-proto")?.split(",")[0]?.trim() || request.protocol.replace(":", "");
  return embedCallbackUrl(`${proto}://${host}`);
}

export function authorizationMessage(search: string): AuthorizationMessage {
  const params = new URLSearchParams(search);
  const message: AuthorizationMessage = {
    type: "authorization_response",
    state: params.get("state"),
  };
  const error = params.get("error");
  if (error) {
    message.error = error;
    message.error_description = params.get("error_description");
    return message;
  }
  message.code = params.get("code");
  return message;
}

export function sessionCookieName(secure: boolean) {
  return `${secure ? "__Secure-" : ""}authjs.session-token`;
}
