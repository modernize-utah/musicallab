/**
 * @jest-environment jsdom
 */
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ProgramDesk } from "@/components/views/program-desk";
import { mockFetch, renderWithQuery } from "@/test/render";

describe("ProgramDesk", () => {
  it("keeps the sponsor form closed until Add a sponsor", async () => {
    mockFetch({
      "/api/bff/productions/lic/program": { body: { program: { title: "Harbor", program: null, sponsors: [] } } },
    });
    renderWithQuery(<ProgramDesk licenseId="lic" />);

    expect(await screen.findByRole("button", { name: "Save program" })).toBeInTheDocument();
    expect(screen.queryByLabelText("Sponsor name")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Add a sponsor" }));
    expect(screen.getByLabelText("Sponsor name")).toBeInTheDocument();
  });

  it("keeps QR download unavailable until the program is saved", async () => {
    mockFetch({
      "/api/bff/productions/lic/program": { body: { program: { title: "Harbor", program: null, sponsors: [] } } },
    });
    renderWithQuery(<ProgramDesk licenseId="lic" />);

    expect(await screen.findByRole("button", { name: "Save program" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Download QR" })).not.toBeInTheDocument();
    expect(screen.getByText("Save the program before downloading the QR code.")).toBeInTheDocument();
  });

  it("marks an unsaved sponsor name before it is added", async () => {
    const user = userEvent.setup();
    mockFetch({
      "/api/bff/productions/lic/program": { body: { program: { title: "Harbor", program: null, sponsors: [] } } },
    });
    renderWithQuery(<ProgramDesk licenseId="lic" />);

    await user.click(await screen.findByRole("button", { name: "Add a sponsor" }));
    await user.type(screen.getByLabelText("Sponsor name"), "Harbor Bank");
    expect(screen.getByText("You have unsaved changes.")).toBeInTheDocument();
  });
});
