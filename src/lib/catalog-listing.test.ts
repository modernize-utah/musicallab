import { listingGaps } from "@/lib/catalog-listing";

const confirmed = {
  versionId: "ver_2",
  kind: "beta",
  ownerConfirmed: true,
  pmConfirmed: true,
  minProductions: 1,
  maxProductions: 3,
};

describe("listingGaps", () => {
  it("waits for a fresh confirmation on the latest version", () => {
    const gaps = listingGaps({
      catalogStatus: "beta",
      versions: [
        { id: "ver_1", number: 1 },
        { id: "ver_2", number: 2 },
      ],
      terms: [{ ...confirmed, versionId: "ver_1" }, { ...confirmed, versionId: "ver_2", ownerConfirmed: false, pmConfirmed: false }],
    });
    expect(gaps).toContain("Latest terms still need the owner.");
    expect(gaps).toContain("Latest terms still need the project manager.");
  });

  it("does not treat an older confirmed version as the one that lists", () => {
    const gaps = listingGaps({
      catalogStatus: "beta",
      versions: [
        { id: "ver_1", number: 1 },
        { id: "ver_2", number: 2 },
      ],
      terms: [{ ...confirmed, versionId: "ver_1" }],
    });
    expect(gaps).toEqual(["The latest version has no terms."]);
  });

  it("names a catalog status that cannot list", () => {
    expect(
      listingGaps({
        catalogStatus: "in_development",
        versions: [{ id: "ver_1", number: 1 }],
        terms: [{ ...confirmed, versionId: "ver_1" }],
      }),
    ).toContain("Listing waits until the catalog status is Beta or Final.");
  });
});
