/**
 * @jest-environment jsdom
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ScriptSections } from "@/components/views/script-sections";
import { mockFetch } from "@/test/render";

function renderSections(canWrite: boolean) {
  mockFetch({
    "/api/bff/lab-projects/proj/characters": { body: { characters: [{ id: "char_ada", name: "Ada", description: "Lead" }] } },
    "/api/bff/lab-projects/proj/ensembles": { body: { ensembles: [] } },
    "/api/bff/lab-projects/proj/locations": { body: { locations: [] } },
    "/api/bff/lab-projects/proj/credits": { body: { credits: [{ id: "credit_1", kind: "book", name: "Ada Lovelace", detail: "" }] } },
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ScriptSections projectId="proj" canWrite={canWrite} />
    </QueryClientProvider>,
  );
}

describe("ScriptSections", () => {
  it("explains that a linked character is refused, and cancel leaves edit mode", async () => {
    const user = userEvent.setup();
    renderSections(true);

    await user.click(await screen.findByRole("button", { name: "Delete Ada" }));
    expect(screen.getByRole("alertdialog")).toHaveTextContent("Ada stays if it is still used in a scene or song.");
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    await user.click(screen.getByRole("button", { name: "Edit Ada" }));
    expect(screen.getByLabelText("Character name")).toHaveValue("Ada");
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByLabelText("Character name")).toHaveValue("");
    expect(screen.getByRole("button", { name: "Add character" })).toBeInTheDocument();
  });

  it("hides edit controls from a reader", async () => {
    renderSections(false);

    expect(await screen.findByText("Ada")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Delete Ada" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add character" })).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Character name")).not.toBeInTheDocument();
  });

  it("marks an unsaved character name before it is added", async () => {
    const user = userEvent.setup();
    renderSections(true);

    await user.type(await screen.findByLabelText("Character name"), "Bea");
    expect(screen.getByText("You have unsaved changes.")).toBeInTheDocument();
  });
});
