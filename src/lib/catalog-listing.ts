export type ListingTerms = {
  versionId: string;
  kind: string;
  ownerConfirmed: boolean;
  pmConfirmed: boolean;
  minProductions: number | null;
  maxProductions: number | null;
};

/** Why a show cannot appear in the producer catalog. Matches catalogCards. */
export function listingGaps(input: {
  catalogStatus: string;
  versions: Array<{ id: string; number: number }>;
  terms: ListingTerms[];
}): string[] {
  const gaps: string[] = [];
  if (input.catalogStatus !== "beta" && input.catalogStatus !== "final") {
    gaps.push("Listing waits until the catalog status is Beta or Final.");
  }
  const latest = [...input.versions].sort((left, right) => right.number - left.number)[0];
  if (!latest) {
    gaps.push("Snapshot a version before listing.");
    return gaps;
  }
  const terms = input.terms.find((row) => row.versionId === latest.id);
  if (!terms) {
    gaps.push("The latest version has no terms.");
    return gaps;
  }
  if (input.catalogStatus === "beta" || input.catalogStatus === "final") {
    if (terms.kind !== input.catalogStatus) {
      gaps.push(`The latest version needs ${input.catalogStatus} terms.`);
    }
  }
  if (!terms.ownerConfirmed) gaps.push("Latest terms still need the owner.");
  if (!terms.pmConfirmed) gaps.push("Latest terms still need the project manager.");
  if (terms.kind === "beta" && (terms.minProductions == null || terms.maxProductions == null || terms.maxProductions < 1)) {
    gaps.push("Beta terms need a minimum and a maximum number of productions.");
  }
  return gaps;
}
