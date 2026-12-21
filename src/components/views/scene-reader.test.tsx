/**
 * @jest-environment jsdom
 */
import { render, screen } from "@testing-library/react";
import { SceneReader } from "@/components/views/scene-reader";
import type { DeliveredScene } from "@/server/productions/script-delivery-service";

function scene(overrides: Partial<DeliveredScene> = {}): DeliveredScene {
  return {
    id: "scene_open",
    title: "Opening",
    actTitle: "Act 1",
    previousId: null,
    nextId: "scene_close",
    previousTitle: null,
    nextTitle: "Closing",
    locations: ["Dock"],
    characters: ["Marina"],
    lines: ["Hello Marina"],
    notes: ["Keep the harbor quiet."],
    showTitle: "Harbor",
    ...overrides,
  };
}

describe("SceneReader", () => {
  it("names the next scene and the PDF downloads", () => {
    render(<SceneReader licenseId="lic" scene={scene()} />);

    expect(screen.getByRole("link", { name: "Next: Closing" })).toHaveAttribute("href", "/app/productions/lic/scenes/scene_close");
    expect(screen.getByRole("link", { name: "Download Opening as PDF" })).toHaveAttribute(
      "href",
      "/api/bff/productions/lic/scenes/scene_open/download",
    );
    expect(screen.getByRole("link", { name: "Download the full script as PDF" })).toHaveAttribute(
      "href",
      "/api/bff/productions/lic/script/download",
    );
  });

  it("shows production notes as notes and stays quiet when there are none", () => {
    const { rerender } = render(<SceneReader licenseId="lic" scene={scene()} />);
    expect(screen.getByRole("heading", { name: "Production notes" })).toBeInTheDocument();
    expect(screen.getByText("Keep the harbor quiet.")).toBeInTheDocument();

    rerender(<SceneReader licenseId="lic" scene={scene({ notes: [], nextId: null, nextTitle: null })} />);
    expect(screen.queryByRole("heading", { name: "Production notes" })).not.toBeInTheDocument();
    expect(screen.queryByText("No notes for this scene.")).not.toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
