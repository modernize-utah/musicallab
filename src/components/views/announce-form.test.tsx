/**
 * @jest-environment jsdom
 */
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AnnounceForm } from "@/components/views/announce-form";
import { mockFetch, renderWithQuery } from "@/test/render";

describe("AnnounceForm", () => {
  it("keeps event reminders closed until they are opened", async () => {
    mockFetch({
      "/api/bff/productions/lic/script": { body: { script: { title: "Harbor", characters: [], acts: [], songs: [] } } },
      "/api/bff/productions/lic/casts": { body: { canManage: true, characters: [], casts: [] } },
      "/api/bff/productions/lic/people": {
        body: { assignments: [], relationships: [], invites: [], members: [], people: [], canManage: true },
      },
    });
    renderWithQuery(<AnnounceForm licenseId="lic" />);

    expect(await screen.findByLabelText("Message")).toBeInTheDocument();
    expect(screen.queryByLabelText("Minutes before each event")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Event reminders" }));
    expect(screen.getByLabelText("Minutes before each event")).toBeInTheDocument();
  });

  it("keeps cast and scene filters hidden until Narrow audience is opened", async () => {
    mockFetch({
      "/api/bff/productions/lic/script": { body: { script: { title: "Harbor", characters: [], acts: [], songs: [] } } },
      "/api/bff/productions/lic/casts": { body: { canManage: true, characters: [], casts: [] } },
      "/api/bff/productions/lic/people": {
        body: { assignments: [], relationships: [], invites: [], members: [], people: [], canManage: true },
      },
    });
    renderWithQuery(<AnnounceForm licenseId="lic" />);

    expect(await screen.findByLabelText("Position")).toHaveValue("");
    expect(screen.queryByLabelText("Cast")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Narrow audience" }));
    expect(screen.getByLabelText("Cast")).toBeInTheDocument();
  });

  it("marks an unsaved announcement message before it is sent", async () => {
    mockFetch({
      "/api/bff/productions/lic/script": { body: { script: { title: "Harbor", characters: [], acts: [], songs: [] } } },
      "/api/bff/productions/lic/casts": { body: { canManage: true, characters: [], casts: [] } },
      "/api/bff/productions/lic/people": {
        body: { assignments: [], relationships: [], invites: [], members: [], people: [], canManage: true },
      },
    });
    renderWithQuery(<AnnounceForm licenseId="lic" />);

    await userEvent.type(await screen.findByLabelText("Message"), "Dock call is six");
    expect(screen.getByText("You have unsaved changes.")).toBeInTheDocument();
  });
});
