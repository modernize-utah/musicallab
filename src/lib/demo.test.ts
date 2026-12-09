import { assertDemoAuthorship, missingSlots } from "@/lib/demo";
import { ValidationError } from "@/server/tenancy/errors";

describe("demo authorship", () => {
  it("allows an AI demo only on the demo recording", () => {
    expect(assertDemoAuthorship("demo_audio", "ai_demo")).toBe("ai_demo");
    expect(assertDemoAuthorship("demo_audio", "human")).toBe("human");
    for (const slot of ["book", "melody_sheet", "notation", "backing_track"]) {
      expect(assertDemoAuthorship(slot, "human")).toBe("human");
      expect(() => assertDemoAuthorship(slot, "ai_demo")).toThrow(ValidationError);
      expect(() => assertDemoAuthorship(slot, "ai_flag")).toThrow(ValidationError);
    }
    expect(() => assertDemoAuthorship("demo_audio", "ai_flag")).toThrow(ValidationError);
  });

  it("lists the book and each song's required slots that are still empty", () => {
    const missing = missingSlots(
      [{ id: "song_1", title: "Verse" }],
      [{ slot: "melody_sheet", songId: "song_1" }],
    );
    expect(missing.map((slot) => `${slot.slot}:${slot.songId ?? "book"}`)).toEqual([
      "book:book",
      "demo_audio:song_1",
      "backing_track:song_1",
    ]);
  });
});
