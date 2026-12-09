import { randomUUID } from "node:crypto";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";
import { TenantScopeError } from "@/server/tenancy/errors";

const FILE_NAME = /^[a-zA-Z0-9._-]{1,120}$/;

export function pitchBlobPrefix(pitchId: string): string {
  return `tenants/${PLATFORM_TENANT_ID}/pitches/${pitchId}/`;
}

export function pitchBlobPath(pitchId: string, filename: string): string {
  const base = filename.split(/[/\\]/).pop() ?? "";
  if (!FILE_NAME.test(base) || base === "." || base === "..") {
    throw new TenantScopeError("Unsafe file name");
  }
  return `${pitchBlobPrefix(pitchId)}${randomUUID()}-${base}`;
}

export function assertPitchBlobPath(pitchId: string, pathname: string): void {
  if (pathname.includes("..") || pathname.includes("\\") || pathname.includes("//")) {
    throw new TenantScopeError("Blob path is outside this pitch");
  }
  const prefix = pitchBlobPrefix(pitchId);
  if (!pathname.startsWith(prefix) || pathname.length === prefix.length) {
    throw new TenantScopeError("Blob path is outside this pitch");
  }
  const tenantIds = pathname.match(/tenant_[A-Za-z0-9_-]+/g) ?? [];
  if (tenantIds.some((id) => id !== PLATFORM_TENANT_ID)) {
    throw new TenantScopeError("Blob path is outside this pitch");
  }
}
