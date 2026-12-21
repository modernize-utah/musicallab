/**
 * @jest-environment jsdom
 */
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AuditionForm } from "@/components/views/audition-form";
import { renderWithQuery } from "@/test/render";

jest.mock("next/navigation", () => ({ useRouter: () => ({ push: jest.fn(), refresh: jest.fn() }) }));

describe("AuditionForm", () => {
  it("marks a typed audition title as unsaved before it is published", async () => {
    renderWithQuery(<AuditionForm licenseId="lic" />);

    expect(screen.queryByText("You have unsaved changes.")).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Title"), "Spring auditions");
    expect(screen.getByText("You have unsaved changes.")).toBeInTheDocument();
  });
});
