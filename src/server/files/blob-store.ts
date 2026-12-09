import { del, put } from "@vercel/blob";
import { assertTenantBlobPath, tenantBlobPath } from "@/server/files/blob-path";
import { assertLabAssetPath, labAssetPath } from "@/server/files/lab-asset-path";
import { assertDemoAssetPath, demoAssetPath } from "@/server/files/demo-path";
import { assertBetaAssetPath, betaAssetPath } from "@/server/files/beta-path";
import { assertPitchBlobPath, pitchBlobPath } from "@/server/pitches/pitch-path";

function requireBlob() {
  if (!process.env.BLOB_READ_WRITE_TOKEN && !process.env.BLOB_STORE_ID) {
    throw new Error("Blob storage is not configured");
  }
}

export async function uploadLabAsset(projectId: string, assetId: string, file: File) {
  requireBlob();
  const pathname = labAssetPath(projectId, assetId);
  const blob = await put(pathname, file, {
    access: "private",
    contentType: file.type || "application/octet-stream",
  });
  assertLabAssetPath(projectId, blob.pathname);
  return {
    pathname: blob.pathname,
    contentType: file.type || "application/octet-stream",
    size: file.size,
  };
}

export async function uploadDemoAsset(projectId: string, assetId: string, file: File) {
  requireBlob();
  const pathname = demoAssetPath(projectId, assetId);
  const blob = await put(pathname, file, {
    access: "private",
    contentType: file.type || "application/octet-stream",
  });
  assertDemoAssetPath(projectId, blob.pathname);
  return {
    pathname: blob.pathname,
    contentType: file.type || "application/octet-stream",
    size: file.size,
  };
}

export async function uploadBetaAsset(projectId: string, assetId: string, file: File) {
  requireBlob();
  const pathname = betaAssetPath(projectId, assetId);
  const blob = await put(pathname, file, {
    access: "private",
    contentType: file.type || "application/octet-stream",
  });
  assertBetaAssetPath(projectId, blob.pathname);
  return {
    pathname: blob.pathname,
    contentType: file.type || "application/octet-stream",
    size: file.size,
  };
}

export async function deleteLabAssetBlob(pathname: string) {
  requireBlob();
  await del(pathname);
}

export async function uploadTenantFile(tenantId: string, file: File) {
  requireBlob();
  const pathname = tenantBlobPath(tenantId, file.name);
  assertTenantBlobPath(tenantId, pathname);
  const blob = await put(pathname, file, {
    access: "private",
    contentType: file.type || "application/octet-stream",
  });
  assertTenantBlobPath(tenantId, blob.pathname);
  return {
    pathname: blob.pathname,
    contentType: file.type || "application/octet-stream",
    size: file.size,
  };
}

export async function uploadPitchFile(pitchId: string, file: File) {
  requireBlob();
  const pathname = pitchBlobPath(pitchId, file.name);
  assertPitchBlobPath(pitchId, pathname);
  const blob = await put(pathname, file, {
    access: "private",
    contentType: file.type || "application/octet-stream",
  });
  assertPitchBlobPath(pitchId, blob.pathname);
  return {
    pathname: blob.pathname,
    contentType: file.type || "application/octet-stream",
    size: file.size,
  };
}
