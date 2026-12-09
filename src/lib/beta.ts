import { ValidationError } from "@/server/tenancy/errors";

export const BETA_SLOTS = [
  "beta_book",
  "arrangement",
  "arrangement_notation",
  "rehearsal_score",
  "example_track",
  "beta_backing_track",
  "protected",
] as const;

export type BetaSlot = (typeof BETA_SLOTS)[number];

export const REQUIRED_SONG_BETA_SLOTS = ["arrangement", "rehearsal_score", "example_track", "beta_backing_track"] as const;

const PDF_SLOTS = new Set<BetaSlot>(["beta_book", "arrangement", "rehearsal_score"]);
const AUDIO_SLOTS = new Set<BetaSlot>(["example_track", "beta_backing_track"]);

export function isBetaSlot(value: string): value is BetaSlot {
  return (BETA_SLOTS as readonly string[]).includes(value);
}

export function isRequiredBetaSlot(slot: BetaSlot) {
  return slot === "beta_book" || (REQUIRED_SONG_BETA_SLOTS as readonly string[]).includes(slot);
}

export function assertBetaAuthorship(slot: string, authorship: string) {
  if (!isBetaSlot(slot)) {
    throw new ValidationError("Choose a slot");
  }
  if (authorship !== "human") {
    throw new ValidationError("That authorship is not allowed for this slot");
  }
  return "human" as const;
}

export function slotCategories(slot: BetaSlot) {
  if (slot === "beta_book") return ["writing", "design"];
  if (slot === "protected") return ["design"];
  return ["music"];
}

export function assertBetaFileType(slot: BetaSlot, contentType: string) {
  if (PDF_SLOTS.has(slot) && contentType !== "application/pdf") {
    throw new ValidationError("That file must be a PDF");
  }
  if (AUDIO_SLOTS.has(slot) && !contentType.startsWith("audio/")) {
    throw new ValidationError("That file must be audio");
  }
}

export type BetaSlotFile = { slot: string; songId: string | null };

export type MissingBetaSlot = { slot: BetaSlot; songId: string | null; title: string };

export function missingBetaSlots(songs: Array<{ id: string; title: string }>, files: BetaSlotFile[]): MissingBetaSlot[] {
  const missing: MissingBetaSlot[] = [];
  if (!files.some((file) => file.slot === "beta_book")) {
    missing.push({ slot: "beta_book", songId: null, title: "Book" });
  }
  for (const song of songs) {
    for (const slot of REQUIRED_SONG_BETA_SLOTS) {
      if (!files.some((file) => file.songId === song.id && file.slot === slot)) {
        missing.push({ slot, songId: song.id, title: song.title });
      }
    }
  }
  return missing;
}
