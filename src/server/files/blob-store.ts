import "server-only";
import { del, put } from "@vercel/blob";
import { UnavailableError, ValidationError } from "@/lib/errors";
import { createId } from "@/server/ids";
import { assertTenantBlobPath, tenantBlobPath } from "@/server/files/blob-path";
import {
  assertBetaAssetPath,
  assertDemoAssetPath,
  assertLabAssetPath,
  betaAssetPath,
  demoAssetPath,
  labAssetPath,
} from "@/server/files/lab-asset-path";
import { assertPitchBlobPath, pitchBlobPath } from "@/server/pitches/pitch-path";
import { profileMediaPrefix } from "@/server/productions/people-service";
import { assertProgramPath, programBlobPath } from "@/server/productions/program-service";
import { auditionVideoPath } from "@/server/productions/audition-service";

export type StoredFile = { pathname: string; url: string; contentType: string; size: number };

function requireBlob() {
  if (!process.env.BLOB_READ_WRITE_TOKEN && !process.env.BLOB_STORE_ID) {
    throw new UnavailableError("Blob storage is not configured");
  }
}

/** Uploads a private blob, then checks the stored path is still where it belongs. */
async function putPrivate(
  pathname: string,
  file: File,
  assertStored: (pathname: string) => unknown,
  fallbackType = "application/octet-stream",
): Promise<StoredFile> {
  requireBlob();
  const contentType = file.type || fallbackType;
  const blob = await put(pathname, file, { access: "private", contentType });
  assertStored(blob.pathname);
  return { pathname: blob.pathname, url: blob.url, contentType, size: file.size };
}

function assertUnder(prefix: string, message: string) {
  return (pathname: string) => {
    if (!pathname.startsWith(prefix) || pathname.includes("..")) throw new ValidationError(message);
  };
}

const projectFolders = {
  assets: { path: labAssetPath, assert: assertLabAssetPath },
  demo: { path: demoAssetPath, assert: assertDemoAssetPath },
  beta: { path: betaAssetPath, assert: assertBetaAssetPath },
} as const;

/** Stores a file in one of a lab project's folders under a new asset id. */
export function uploadProjectFile(folder: keyof typeof projectFolders, projectId: string, file: File) {
  const { path, assert } = projectFolders[folder];
  return putPrivate(path(projectId, createId("asset")), file, (pathname) => assert(projectId, pathname));
}

/**
 * Runs `save` with a freshly stored file and deletes the blob again if saving fails, so a
 * rejected upload leaves nothing behind.
 */
export async function saveOrDiscard<T>(stored: StoredFile, save: (stored: StoredFile) => Promise<T>): Promise<T> {
  try {
    return await save(stored);
  } catch (error) {
    await deleteLabAssetBlob(stored.pathname).catch(() => undefined);
    throw error;
  }
}

export function uploadProfileMedia(userId: string, file: File) {
  const prefix = profileMediaPrefix(userId);
  return putPrivate(`${prefix}${createId("media")}`, file, assertUnder(prefix, "Profile media must stay with its owner"));
}

export async function uploadAuditionVideo(tenantId: string, licenseId: string, applicationId: string, file: File) {
  const pathname = auditionVideoPath(tenantId, licenseId, applicationId);
  const stored = await putPrivate(pathname, file, assertUnder(pathname, "Audition video must stay with this application"), "video/mp4");
  return stored.pathname;
}

const PROGRAM_FILE_TYPES = new Set(["application/pdf", "image/png", "image/jpeg", "image/webp", "image/gif"]);

export function uploadProgramFile(tenantId: string, licenseId: string, file: File) {
  if (!PROGRAM_FILE_TYPES.has(file.type)) throw new ValidationError("A program file is a PDF or an image");
  return putPrivate(programBlobPath(tenantId, licenseId, file.name), file, (pathname) =>
    assertProgramPath(tenantId, licenseId, pathname),
  );
}

export function uploadTenantFile(tenantId: string, file: File) {
  const pathname = tenantBlobPath(tenantId, file.name);
  assertTenantBlobPath(tenantId, pathname);
  return putPrivate(pathname, file, (stored) => assertTenantBlobPath(tenantId, stored));
}

export function uploadPitchFile(pitchId: string, file: File) {
  const pathname = pitchBlobPath(pitchId, file.name);
  assertPitchBlobPath(pitchId, pathname);
  return putPrivate(pathname, file, (stored) => assertPitchBlobPath(pitchId, stored));
}

export async function deleteLabAssetBlob(pathname: string) {
  requireBlob();
  await del(pathname);
}
