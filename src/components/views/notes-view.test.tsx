/**
 * @jest-environment jsdom
 */
import { screen } from "@testing-library/react";
import { NotesView } from "@/components/views/notes-view";
import { mockFetch, renderWithQuery } from "@/test/render";

describe("NotesView", () => {
  it("shows an empty state when the tenant has no notes", async () => {
    mockFetch({ "/api/bff/notes": { body: { notes: [] } } });
    renderWithQuery(<NotesView />);

    expect(await screen.findByText("No notes yet")).toBeInTheDocument();
    expect(screen.getByLabelText("Title")).toBeInTheDocument();
  });

  it("shows retry and hides the empty state when notes fail to load", async () => {
    mockFetch({ "/api/bff/notes": { status: 500, body: { error: "Notes could not be loaded" } } });
    renderWithQuery(<NotesView />);

    expect(await screen.findByRole("button", { name: "Try again" })).toBeInTheDocument();
    expect(screen.queryByText("No notes yet")).not.toBeInTheDocument();
  });
});
