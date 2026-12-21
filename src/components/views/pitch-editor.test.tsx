/**
 * @jest-environment jsdom
 */
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PitchEditor } from "@/components/views/pitch-editor";
import { mockFetch, renderWithQuery } from "@/test/render";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn() }),
}));

jest.mock("next/link", () => ({
  __esModule: true,
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode } & React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

const pitch = {
  id: "pitch_1",
  title: "The River Show",
  premise: "",
  outline: "",
  storyline: "",
  slug: null,
  status: "draft" as const,
  publishedAt: null,
  updatedAt: "2026-12-17T00:00:00.000Z",
  materials: [
    { id: "mat_1", kind: "theme", title: "Harbor theme", body: "Quiet water.", url: "", pathname: "", contentType: "", position: 0 },
    { id: "mat_2", kind: "theme", title: "Harbor theme notes", body: "Keep it slow.", url: "", pathname: "", contentType: "", position: 1 },
    { id: "mat_3", kind: "file", title: "Score", body: "", url: "", pathname: "tenants/platform/pitches/pitch_1/score.pdf", contentType: "application/pdf", position: 2 },
    { id: "mat_4", kind: "file", title: "Missing score", body: "", url: "", pathname: "", contentType: "", position: 3 },
    { id: "mat_5", kind: "link", title: "Reference", body: "", url: "https://example.com/ref", pathname: "", contentType: "", position: 4 },
    { id: "mat_6", kind: "link", title: "Bad link", body: "", url: "javascript:alert(1)", pathname: "", contentType: "", position: 5 },
    { id: "mat_7", kind: "theme", title: "Harbor theme", body: "Second copy.", url: "", pathname: "", contentType: "", position: 6 },
  ],
};

describe("PitchEditor materials", () => {
  it("confirms the named material and cancel leaves both", async () => {
    mockFetch({
      "/api/bff/pitches/pitch_1": { body: { pitch } },
    });
    renderWithQuery(<PitchEditor pitchId="pitch_1" />);
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: "Remove Harbor theme (1)" }));
    const dialog = screen.getByRole("alertdialog", { name: "Remove Harbor theme (1)?" });
    expect(dialog).toHaveTextContent("Harbor theme (1)");
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(screen.getByText("Quiet water.")).toBeInTheDocument();
    expect(screen.getByText("Keep it slow.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Remove Harbor theme (1)" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Remove Harbor theme notes" })).toBeInTheDocument();
  });

  it("opens files and links, and names an unavailable material", async () => {
    mockFetch({
      "/api/bff/pitches/pitch_1": { body: { pitch } },
    });
    renderWithQuery(<PitchEditor pitchId="pitch_1" />);

    expect(await screen.findByRole("link", { name: "Download Score" })).toHaveAttribute(
      "href",
      "/api/bff/pitches/pitch_1/materials/mat_3",
    );
    expect(screen.getByText("This file is unavailable.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open Reference" })).toHaveAttribute("href", "https://example.com/ref");
    expect(screen.getByText("This link is unavailable.")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Open Bad link" })).not.toBeInTheDocument();
  });

  it("clears the file input after a failed upload and after a successful one", async () => {
    const user = userEvent.setup();
    let attempts = 0;
    mockFetch({
      "/api/bff/pitches/pitch_1": { body: { pitch: { ...pitch, materials: [] } } },
      "/api/bff/pitches/pitch_1/materials": () => {
        attempts += 1;
        if (attempts === 1) return { status: 500, body: { error: "Upload failed" } };
        return {
          status: 201,
          body: {
            pitch: {
              ...pitch,
              materials: [
                {
                  id: "mat_file",
                  kind: "file",
                  title: "Score",
                  body: "",
                  url: "",
                  pathname: "tenants/platform/pitches/pitch_1/score.pdf",
                  contentType: "application/pdf",
                  position: 0,
                },
              ],
            },
          },
        };
      },
    });
    renderWithQuery(<PitchEditor pitchId="pitch_1" />);

    await user.click(await screen.findByRole("button", { name: "Add material" }));
    await user.selectOptions(screen.getByLabelText("Kind"), "file");
    await user.type(screen.getByLabelText("Material title"), "Score");
    const file = new File(["score"], "score.pdf", { type: "application/pdf" });
    await user.upload(screen.getByLabelText("File"), file);
    expect(screen.getByLabelText("File")).toHaveValue("C:\\fakepath\\score.pdf");

    await user.click(screen.getByRole("button", { name: "Add material" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Upload failed");
    expect(screen.getByLabelText("File")).toHaveValue("");

    await user.upload(screen.getByLabelText("File"), file);
    await user.click(screen.getByRole("button", { name: "Add material" }));
    expect(await screen.findByRole("link", { name: "Download Score" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Add material" }));
    await user.selectOptions(screen.getByLabelText("Kind"), "file");
    expect(screen.getByLabelText("File")).toHaveValue("");
  });

  it("removes one of two same-titled materials from the keyboard", async () => {
    const user = userEvent.setup();
    mockFetch({
      "/api/bff/pitches/pitch_1": { body: { pitch } },
      "/api/bff/pitches/pitch_1/materials/mat_1": {
        body: { pitch: { ...pitch, materials: pitch.materials.filter((material) => material.id !== "mat_1") } },
      },
    });
    renderWithQuery(<PitchEditor pitchId="pitch_1" />);

    const removeFirst = await screen.findByRole("button", { name: "Remove Harbor theme (1)" });
    removeFirst.focus();
    await user.keyboard("{Enter}");
    const dialog = screen.getByRole("alertdialog", { name: "Remove Harbor theme (1)?" });
    await user.click(dialog.querySelector("button:last-of-type") ?? screen.getByRole("button", { name: "Remove Harbor theme (1)" }));

    expect(await screen.findByText("Second copy.")).toBeInTheDocument();
    expect(screen.queryByText("Quiet water.")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Remove Harbor theme" })).toBeInTheDocument();
  });

  it("keeps text typed while a save is in flight", async () => {
    let release: ((value: unknown) => void) | undefined;
    const pending = new Promise((resolve) => {
      release = resolve;
    });
    global.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const path = typeof input === "string" ? input : input instanceof URL ? input.pathname + input.search : input.url;
      const method = init?.method ?? "GET";
      if (path === "/api/bff/pitches/pitch_1" && method === "PATCH") {
        await pending;
        const body = JSON.parse(String(init?.body ?? "{}")) as { title: string; premise: string; outline: string; storyline: string };
        return {
          ok: true,
          status: 200,
          json: async () => ({ pitch: { ...pitch, ...body } }),
        };
      }
      if (path === "/api/bff/pitches/pitch_1") {
        return { ok: true, status: 200, json: async () => ({ pitch }) };
      }
      return { ok: false, status: 404, json: async () => ({ error: `No stub for ${path}` }) };
    }) as unknown as typeof fetch;

    renderWithQuery(<PitchEditor pitchId="pitch_1" />);
    const user = userEvent.setup();
    const premise = await screen.findByLabelText("Premise");
    await user.clear(premise);
    await user.type(premise, "Saved premise");
    await user.click(screen.getByRole("button", { name: "Save" }));
    await user.type(premise, " later");
    expect(screen.getByLabelText("Premise")).toHaveValue("Saved premise later");
    release?.(undefined);

    await waitFor(() => {
      expect((global.fetch as jest.Mock).mock.calls.some((call) => (call[1] as RequestInit | undefined)?.method === "PATCH")).toBe(true);
    });
    expect(await screen.findByLabelText("Premise")).toHaveValue("Saved premise later");
  });

  it("uses one page heading for the editor", async () => {
    mockFetch({
      "/api/bff/pitches/pitch_1": { body: { pitch } },
    });
    renderWithQuery(<PitchEditor pitchId="pitch_1" />);

    expect(await screen.findByRole("heading", { level: 1, name: "Edit pitch" })).toBeInTheDocument();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("link", { name: "Back to pitches" })).toHaveAttribute("href", "/app/pitches");
  });
});
