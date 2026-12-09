import { interpolateScript } from "@/lib/script-text";

const names = {
  characters: { char_ada: "Ada" },
  ensembles: { ens_town: "Townsfolk" },
};

describe("interpolateScript", () => {
  it("replaces a character token, an ensemble token, and both in one line", () => {
    expect(interpolateScript("[[character:char_ada]] enters", names)).toBe("Ada enters");
    expect(interpolateScript("[[ensemble:ens_town]] sings", names)).toBe("Townsfolk sings");
    expect(interpolateScript("[[character:char_ada]] meets [[ensemble:ens_town]]", names)).toBe("Ada meets Townsfolk");
  });

  it("marks a missing id and leaves the stored text otherwise unchanged", () => {
    expect(interpolateScript("[[character:char_gone]]", names)).toBe("[missing name]");
    expect(interpolateScript("Hello [[character:char_ada]]", names)).toBe("Hello Ada");
  });
});
