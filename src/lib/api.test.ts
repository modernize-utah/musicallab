import { apiFetch } from "@/lib/api";
import { mockFetch } from "@/test/render";

describe("apiFetch", () => {
  it("sends a GET without a body", async () => {
    const fetch = mockFetch({ "/api/bff/notes": { body: { notes: [] } } });

    expect(await apiFetch("/api/bff/notes")).toEqual({ notes: [] });
    expect(fetch).toHaveBeenCalledWith("/api/bff/notes", { method: "GET" });
  });

  it("posts a plain object as JSON, and honors an explicit method", async () => {
    const fetch = mockFetch({ "/api/bff/notes": { status: 201, body: { note: { id: "n1" } } } });

    await apiFetch("/api/bff/notes", { body: { title: "Hi" } });
    await apiFetch("/api/bff/notes", { method: "PUT", body: { title: "Hi" } });

    expect(fetch.mock.calls[0][1]).toEqual({ method: "POST", body: '{"title":"Hi"}', headers: { "content-type": "application/json" } });
    expect(fetch.mock.calls[1][1]).toMatchObject({ method: "PUT" });
  });

  it("sends FormData as multipart without a JSON content type", async () => {
    const fetch = mockFetch({ "/api/bff/upload": { body: { ok: true } } });
    const form = new FormData();
    form.set("label", "Cover");

    await apiFetch("/api/bff/upload", { body: form });

    expect(fetch.mock.calls[0][1]).toEqual({ method: "POST", body: form });
  });

  it("throws the server's error message, with a fallback", async () => {
    mockFetch({
      "/api/bff/bad": { status: 400, body: { error: "Title is required" } },
      "/api/bff/broken": { status: 500, body: {} },
    });

    await expect(apiFetch("/api/bff/bad")).rejects.toThrow("Title is required");
    await expect(apiFetch("/api/bff/broken")).rejects.toThrow("Request failed");
  });

  it("accepts an empty 204 response", async () => {
    mockFetch({ "/api/bff/needs/1": { status: 204 } });

    await expect(apiFetch("/api/bff/needs/1", { method: "DELETE" })).resolves.toEqual({});
  });
});
