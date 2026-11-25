import { ValidationError } from "@/server/tenancy/errors";

export function parseBirthDate(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) {
    throw new ValidationError("Birth date must be YYYY-MM-DD");
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    throw new ValidationError("Birth date must be YYYY-MM-DD");
  }
  return `${match[1]}-${match[2]}-${match[3]}`;
}

export function isUnder18(birthDate: string, today: Date): boolean {
  const [year, month, day] = parseBirthDate(birthDate).split("-").map(Number) as [number, number, number];
  const adultOn = new Date(Date.UTC(year + 18, month - 1, day));
  const current = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
  return current < adultOn;
}
