import { signAssetPath, verifyAssetSignature } from "@/lib/asset-url";

describe("asset read urls", () => {
  const previous = process.env.AUTH_SECRET;

  beforeEach(() => {
    process.env.AUTH_SECRET = "test-secret";
  });

  afterAll(() => {
    process.env.AUTH_SECRET = previous;
  });

  it("accepts a signature until it expires", () => {
    const now = Date.parse("2026-11-25T00:00:00Z");
    const path = signAssetPath("file_asset1", now);
    expect(path).toContain("/api/assets/file_asset1");
    const url = new URL(path ?? "", "https://app.test");
    expect(verifyAssetSignature("file_asset1", url.searchParams.get("exp") ?? "", url.searchParams.get("sig") ?? "", now)).toBe(
      true,
    );
    expect(
      verifyAssetSignature(
        "file_asset1",
        url.searchParams.get("exp") ?? "",
        url.searchParams.get("sig") ?? "",
        now + 11 * 60 * 1000,
      ),
    ).toBe(false);
  });
});
