import { validateAsset } from "@/lib/assets";
import { ValidationError } from "@/server/tenancy/errors";

describe("project assets", () => {
  it("accepts images, pdfs, and mp3s under 10 MB", () => {
    expect(validateAsset({ contentType: "image/png", size: 1000, name: "poster.png" }).contentType).toBe(
      "image/png",
    );
    expect(validateAsset({ contentType: "audio/mpeg", size: 1000, name: "demo.mp3" }).size).toBe(1000);
  });

  it("rejects other types and files over 10 MB", () => {
    expect(() => validateAsset({ contentType: "text/plain", size: 10, name: "notes.txt" })).toThrow(
      ValidationError,
    );
    expect(() => validateAsset({ contentType: "application/pdf", size: 10 * 1024 * 1024 + 1, name: "big.pdf" })).toThrow(
      ValidationError,
    );
  });
});
