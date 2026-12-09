import { ValidationError } from "@/server/tenancy/errors";

export const DEMO_SLOTS = ["book", "melody_sheet", "notation", "demo_audio", "backing_track"] as const;

export type DemoSlot = (typeof DEMO_SLOTS)[number];

export const REQUIRED_SONG_SLOTS = ["melody_sheet", "demo_audio", "backing_track"] as const;

export type RequiredSongSlot = (typeof REQUIRED_SONG_SLOTS)[number];

export type DemoAuthorship = "human" | "ai_demo";

export function isDemoSlot(value: string): value is DemoSlot {
  return (DEMO_SLOTS as readonly string[]).includes(value);
}

export function assertDemoAuthorship(slot: string, authorship: string): DemoAuthorship {
  if (!isDemoSlot(slot)) {
    throw new ValidationError("Choose a slot");
  }
  if (slot === "demo_audio") {
    if (authorship === "human" || authorship === "ai_demo") {
      return authorship;
    }
    throw new ValidationError("That authorship is not allowed for this slot");
  }
  if (authorship !== "human") {
    throw new ValidationError("That authorship is not allowed for this slot");
  }
  return "human";
}

export function slotCategory(slot: DemoSlot) {
  return slot === "book" ? "writing" : "music";
}

export type SlotFile = { slot: string; songId: string | null };

export type MissingSlot = { slot: DemoSlot; songId: string | null; title: string };

export function missingSlots(songs: Array<{ id: string; title: string }>, files: SlotFile[]): MissingSlot[] {
  const missing: MissingSlot[] = [];
  if (!files.some((file) => file.slot === "book")) {
    missing.push({ slot: "book", songId: null, title: "Book" });
  }
  for (const song of songs) {
    for (const slot of REQUIRED_SONG_SLOTS) {
      if (!files.some((file) => file.songId === song.id && file.slot === slot)) {
        missing.push({ slot, songId: song.id, title: song.title });
      }
    }
  }
  return missing;
}
