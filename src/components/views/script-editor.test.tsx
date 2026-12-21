/**
 * @jest-environment jsdom
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ScriptEditor } from "@/components/views/script-editor";
import { mockFetch } from "@/test/render";
import { useUiStore } from "@/stores/ui-store";

const script = {
  canWrite: false,
  characters: [],
  ensembles: [],
  locations: [],
  acts: [
    {
      id: "act_1",
      title: "Act I",
      scenes: [
        { id: "scene_1", title: "Opening", presence: { characterIds: [], ensembleIds: [], locationIds: [] }, lines: [] },
        { id: "scene_12", title: "Finale", presence: { characterIds: [], ensembleIds: [], locationIds: [] }, lines: [] },
      ],
    },
  ],
};

function renderEditor(current = script) {
  mockFetch({
    "/api/bff/lab-projects/proj/script": { body: { script: current } },
    "/api/bff/lab-projects/proj/songs": { body: { songs: [] } },
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ScriptEditor projectId="proj" />
    </QueryClientProvider>,
  );
}

describe("ScriptEditor", () => {
  it("jumps to a late scene and hides write controls for a reader", async () => {
    renderEditor();

    const jump = await screen.findByRole("link", { name: "Act I: Finale" });
    expect(jump).toHaveAttribute("href", "#scene-scene_12");
    expect(screen.queryByRole("button", { name: "Add act" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add scene" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add another scene" })).not.toBeInTheDocument();
  });

  it("marks an unsaved act title before it is added", async () => {
    const user = userEvent.setup();
    renderEditor({ ...script, canWrite: true, acts: [] });

    await user.type(await screen.findByLabelText("Act title"), "Act I");
    expect(screen.getByText("You have unsaved changes.")).toBeInTheDocument();
    expect(useUiStore.getState().pageDraftDirty).toBe(true);
  });
});
