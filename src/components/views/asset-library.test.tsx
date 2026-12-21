/**
 * @jest-environment jsdom
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AssetLibrary } from "@/components/views/asset-library";
import { mockFetch } from "@/test/render";

type Asset = { id: string; label: string; tags: string[]; uploaderEmail: string };

function renderLibrary() {
  const saved: Asset[] = [];
  let fail = false;
  mockFetch({
    "/api/bff/lab-projects/proj/assets": (init) => {
      if (init?.method === "POST") {
        if (fail) return { status: 400, body: { error: "Upload failed" } };
        const form = init.body as FormData;
        const asset = {
          id: `asset_${saved.length + 1}`,
          label: String(form.get("label")),
          tags: String(form.get("tags") ?? "")
            .split(",")
            .map((tag) => tag.trim())
            .filter(Boolean),
          uploaderEmail: "ada@example.com",
        };
        saved.push(asset);
        return { status: 201, body: { asset } };
      }
      return { body: { canWrite: true, assets: saved.map((asset) => ({ ...asset })) } };
    },
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <AssetLibrary projectId="proj" />
    </QueryClientProvider>,
  );
  return {
    failNext: () => {
      fail = true;
    },
  };
}

describe("AssetLibrary", () => {
  it("keeps saved files when a later upload fails and clears the input after success", async () => {
    const user = userEvent.setup();
    const library = renderLibrary();

    expect(await screen.findByText("No assets yet.")).toBeInTheDocument();
    await user.upload(screen.getByLabelText("Asset file"), new File(["logo"], "logo.png", { type: "image/png" }));
    await user.type(screen.getByLabelText("Label"), "Logo");
    await user.click(screen.getByRole("button", { name: "Upload" }));

    expect(await screen.findByRole("link", { name: "Logo" })).toBeInTheDocument();
    expect(screen.getByLabelText("Label")).toHaveValue("");

    await user.upload(screen.getByLabelText("Asset file"), new File(["poster"], "poster.png", { type: "image/png" }));
    await user.type(screen.getByLabelText("Label"), "Poster");
    await user.click(screen.getByRole("button", { name: "Upload" }));
    expect(await screen.findByRole("link", { name: "Poster" })).toBeInTheDocument();

    library.failNext();
    await user.upload(screen.getByLabelText("Asset file"), new File(["bad"], "bad.png", { type: "image/png" }));
    await user.type(screen.getByLabelText("Label"), "Bad");
    await user.click(screen.getByRole("button", { name: "Upload" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Upload failed");
    expect(screen.getByLabelText("Label")).toHaveValue("Bad");
    expect(screen.getByRole("link", { name: "Logo" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Poster" })).toBeInTheDocument();
  });

  it("marks an unsaved asset label before upload", async () => {
    const user = userEvent.setup();
    renderLibrary();

    await user.type(await screen.findByLabelText("Label"), "Logo");
    expect(screen.getByText("You have unsaved changes.")).toBeInTheDocument();
  });
});
