export function assignCheckout(url: string) {
  const target = new URL(url, window.location.origin);
  if (target.pathname.startsWith("/payments/return")) {
    window.location.assign(`${target.pathname}${target.search}`);
    return;
  }
  window.location.assign(url);
}

export function requestOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (origin) return origin;
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!host) return new URL(request.url).origin;
  const proto = request.headers.get("x-forwarded-proto") ?? "http";
  return `${proto}://${host}`;
}
