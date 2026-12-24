/**
 * @jest-environment jsdom
 */
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { UnsavedDraftProvider } from "@/components/common/unsaved-draft";
import { CodesPanel } from "@/components/tickets/codes-panel";
import { mockFetch, renderWithQuery } from "@/test/render";

function setup() {
  mockFetch({});
  renderWithQuery(
    <UnsavedDraftProvider>
      <CodesPanel licenseId="lic" people={[{ userId: "u1", name: "Ada", email: "ada@example.com" }]} canManage />
    </UnsavedDraftProvider>,
  );
}

describe("CodesPanel", () => {
  it("keeps the code forms closed until they are opened", async () => {
    setup();
    expect(screen.queryByRole("textbox", { name: "Referral code" })).not.toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "Discount code" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Add a referral code" }));
    expect(screen.getByRole("textbox", { name: "Referral code" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Add a discount code" }));
    expect(screen.getByRole("textbox", { name: "Discount code" })).toBeInTheDocument();
  });

  it("marks a typed referral code as unsaved until it is saved", async () => {
    setup();
    expect(screen.queryByText("You have unsaved changes.")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Add a referral code" }));
    await userEvent.type(screen.getByRole("textbox", { name: "Referral code" }), "harbor");
    expect(screen.getByText("You have unsaved changes.")).toBeInTheDocument();
  });

  it("marks a typed discount code as unsaved", async () => {
    setup();
    await userEvent.click(screen.getByRole("button", { name: "Add a discount code" }));
    await userEvent.type(screen.getByRole("textbox", { name: "Discount code" }), "ten");
    expect(screen.getByText("You have unsaved changes.")).toBeInTheDocument();
  });
});
