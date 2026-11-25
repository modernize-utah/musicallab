import { ValidationError } from "@/server/tenancy/errors";
import { assertTenantSlug } from "@/server/tenancy/tenant-id";

export function slugify(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 63);
}

export function requireSlug(value: string): string {
  const slug = slugify(value);
  try {
    assertTenantSlug(slug);
  } catch {
    throw new ValidationError("Use a slug of letters, numbers, and hyphens");
  }
  return slug;
}
