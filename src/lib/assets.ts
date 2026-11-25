import { ValidationError } from "@/server/tenancy/errors";

export const MAX_ASSET_BYTES = 10 * 1024 * 1024;

export function validateAsset(file: { contentType: string; size: number; name: string }) {
  const type = file.contentType.toLowerCase();
  const allowed = type.startsWith("image/") || type === "application/pdf" || type === "audio/mpeg";
  if (!allowed) {
    throw new ValidationError("Upload an image, PDF, or MP3");
  }
  if (file.size <= 0 || file.size > MAX_ASSET_BYTES) {
    throw new ValidationError("File must be larger than 0 bytes and at most 10 MB");
  }
  return { contentType: type, size: file.size, name: file.name };
}
