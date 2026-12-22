/**
 * @jest-environment jsdom
 */
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { UnsavedDraftProvider } from "@/components/common/unsaved-draft";
import { NoteThread } from "@/components/views/note-thread";
import { mockFetch, renderWithQuery } from "@/test/render";

describe("NoteThread", () => {
  it("marks a typed note as unsaved until it is added", async () => {
    mockFetch({
      "/api/bff/lab-projects/proj/notes?targetType=scene&targetId=s1": { body: { canWrite: true, notes: [] } },
    });
    renderWithQuery(
      <UnsavedDraftProvider>
        <NoteThread projectId="proj" targetType="scene" targetId="s1" label="Scene note" />
      </UnsavedDraftProvider>,
    );

    const note = await screen.findByLabelText("Scene note");
    expect(screen.queryByText("You have unsaved changes.")).not.toBeInTheDocument();
    await userEvent.type(note, "Tighten this");
    expect(screen.getByText("You have unsaved changes.")).toBeInTheDocument();
  });
});
