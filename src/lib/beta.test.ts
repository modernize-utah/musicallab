import { assertBetaAuthorship, BETA_SLOTS, missingBetaSlots } from "@/lib/beta";
import { ValidationError } from "@/server/tenancy/errors";

describe("beta authorship", () => {
  it("rejects AI demos and AI flags on every beta slot", () => {
    for (const slot of BETA_SLOTS) {
      expect(assertBetaAuthorship(slot, "human")).toBe("human");
      expect(() => assertBetaAuthorship(slot, "ai_demo")).toThrow(ValidationError);
      expect(() => assertBetaAuthorship(slot, "ai_flag")).toThrow(ValidationError);
    }
  });

  it("lists the book and each song's required slots that are still empty", () => {
    const missing = missingBetaSlots([{ id: "song_1", title: "Verse" }], [{ slot: "arrangement", songId: "song_1" }]);
    expect(missing.map((slot) => `${slot.slot}:${slot.songId ?? "book"}`)).toEqual([
      "beta_book:book",
      "rehearsal_score:song_1",
      "example_track:song_1",
      "beta_backing_track:song_1",
    ]);
  });
});
