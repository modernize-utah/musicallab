/**
 * @jest-environment jsdom
 */
import { screen } from "@testing-library/react";
import { ProductionScript } from "@/components/views/production-script";
import { mockFetch, renderWithQuery } from "@/test/render";

const script = {
  title: "Harbor",
  characters: [{ sourceId: "char_1", name: "Marina" }],
  acts: [
    {
      title: "Act 1",
      scenes: [
        { id: "scene_open", title: "Opening", lines: [{ rendered: "Hello Marina" }] },
        { id: "scene_close", title: "Closing", lines: [{ rendered: "Goodbye" }] },
      ],
    },
  ],
};

describe("ProductionScript", () => {
  it("lists scenes under the act and offers continue reading", async () => {
    mockFetch({
      "/api/bff/productions/lic/script": { body: { script } },
    });
    renderWithQuery(<ProductionScript licenseId="lic" />);

    expect(await screen.findByRole("heading", { name: "Act 1" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Opening" })).toHaveAttribute("href", "/app/productions/lic/scenes/scene_open");
    expect(screen.getByRole("link", { name: "Closing" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Start reading Opening" })).toBeInTheDocument();
    expect(screen.queryByText("Hello Marina")).not.toBeInTheDocument();
  });

  it("does not show an empty script while the load is pending", () => {
    mockFetch({
      "/api/bff/productions/lic/script": () => ({ body: { script } }),
    });
    renderWithQuery(<ProductionScript licenseId="lic" />);

    expect(screen.getByRole("status")).toHaveTextContent("Loading script…");
    expect(screen.queryByText("No scenes yet.")).not.toBeInTheDocument();
  });

  it("keeps a failed load distinct from an empty script", async () => {
    mockFetch({
      "/api/bff/productions/lic/script": { status: 500, body: { error: "Script could not be loaded" } },
    });
    renderWithQuery(<ProductionScript licenseId="lic" />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Script could not be loaded");
    expect(screen.queryByText("No scenes yet.")).not.toBeInTheDocument();
  });
});
