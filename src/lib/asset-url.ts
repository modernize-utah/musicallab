import { createHmac, timingSafeEqual } from "node:crypto";

const TEN_MINUTES = 10 * 60 * 1000;

function secret() {
  return process.env.AUTH_SECRET ?? "";
}

function sign(assetId: string, exp: number) {
  return createHmac("sha256", secret()).update(`${assetId}.${exp}`).digest("base64url");
}

export function signAssetPath(assetId: string, now = Date.now()): string | null {
  if (!secret()) {
    return null;
  }
  const exp = now + TEN_MINUTES;
  return `/api/assets/${encodeURIComponent(assetId)}?exp=${exp}&sig=${sign(assetId, exp)}`;
}

export function verifyAssetSignature(assetId: string, exp: string, sig: string, now = Date.now()): boolean {
  if (!secret()) {
    return false;
  }
  const expNum = Number(exp);
  if (!Number.isFinite(expNum) || expNum < now) {
    return false;
  }
  const expected = sign(assetId, expNum);
  const left = Buffer.from(sig);
  const right = Buffer.from(expected);
  if (left.length !== right.length) {
    return false;
  }
  return timingSafeEqual(left, right);
}
