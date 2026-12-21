/**
 * @jest-environment jsdom
 */
import { screen } from "@testing-library/react";
import { DoorDesk } from "@/components/views/door-desk";
import { renderWithQuery } from "@/test/render";

describe("DoorDesk", () => {
  it("defaults to a single ticket", () => {
    renderWithQuery(<DoorDesk />);
    expect(screen.getByLabelText("Mode")).toHaveValue("ticket");
    expect(screen.getByRole("button", { name: "Check in" })).toBeInTheDocument();
  });
});
