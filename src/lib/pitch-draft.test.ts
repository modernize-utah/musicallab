import { pitchDraftDirty } from "@/lib/pitch-draft";

const saved = {
  title: "Harbor",
  premise: "A town.",
  outline: "",
  storyline: "",
  slug: "harbor",
};

describe("pitchDraftDirty", () => {
  it("is clean when there is no local draft", () => {
    expect(pitchDraftDirty(saved, null)).toBe(false);
  });

  it("is clean when the draft matches the saved pitch", () => {
    expect(pitchDraftDirty(saved, { ...saved })).toBe(false);
  });

  it("is dirty when any field differs", () => {
    expect(pitchDraftDirty(saved, { ...saved, title: "Harbor Song" })).toBe(true);
    expect(pitchDraftDirty(saved, { ...saved, premise: "Changed" })).toBe(true);
    expect(pitchDraftDirty(saved, { ...saved, slug: "harbor-song" })).toBe(true);
  });
});
