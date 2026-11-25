import { classifyLink, embedSrc } from "@/lib/embeds";

describe("embeddable links", () => {
  it("recognizes video hosts and direct media files", () => {
    expect(classifyLink("https://www.youtube.com/watch?v=abc123")).toEqual({
      embeddable: true,
      provider: "youtube",
    });
    expect(classifyLink("https://www.canva.com/design/abc/view")).toMatchObject({ embeddable: true });
    expect(classifyLink("https://cdn.example.com/song.mp3")).toEqual({ embeddable: true, provider: "file" });
    expect(classifyLink("https://example.com/notes")).toEqual({ embeddable: false, provider: "" });
    expect(classifyLink("http://youtube.com/watch?v=abc")).toEqual({ embeddable: false, provider: "" });
  });

  it("builds an embed source only for the classified provider", () => {
    expect(embedSrc("https://youtu.be/abc123", "youtube")).toBe("https://www.youtube.com/embed/abc123");
    expect(embedSrc("https://example.com/phish", "youtube")).toBeNull();
  });
});
