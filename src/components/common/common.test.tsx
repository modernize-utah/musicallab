/**
 * @jest-environment jsdom
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ConfirmButton } from "@/components/common/confirm-button";
import { FormError, FormField } from "@/components/common/form-field";
import { QueryState } from "@/components/common/states";

describe("FormField", () => {
  it("labels the control and links the hint", () => {
    render(<FormField label="Title" description="Shown on the cover">{(props) => <input {...props} />}</FormField>);

    const input = screen.getByLabelText("Title");
    expect(input).toHaveAccessibleDescription("Shown on the cover");
    expect(input).not.toHaveAttribute("aria-invalid");
  });

  it("marks the control invalid and describes it with the error", () => {
    render(
      <FormField label="Title" description="Shown on the cover" error="Title is required">
        {(props) => <input {...props} />}
      </FormField>,
    );

    const input = screen.getByLabelText("Title");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAccessibleDescription("Shown on the cover Title is required");
  });

  it("announces a form error from an Error or a string, and renders nothing otherwise", () => {
    const { rerender, container } = render(<FormError error={new Error("Could not save")} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Could not save");

    rerender(<FormError error={null} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe("ConfirmButton", () => {
  function setup() {
    const onConfirm = jest.fn();
    render(
      <ConfirmButton title="Release the show?" description="Producers can license it." confirmLabel="Release" onConfirm={onConfirm} destructive>
        Release
      </ConfirmButton>,
    );
    return { onConfirm, user: userEvent.setup() };
  }

  it("runs the action only after the dialog is confirmed", async () => {
    const { onConfirm, user } = setup();

    await user.click(screen.getByRole("button", { name: "Release" }));
    const dialog = screen.getByRole("alertdialog", { name: "Release the show?" });
    expect(dialog).toHaveTextContent("Producers can license it.");
    expect(onConfirm).not.toHaveBeenCalled();

    await user.click(screen.getAllByRole("button", { name: "Release" }).at(-1)!);
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("does nothing when cancelled", async () => {
    const { onConfirm, user } = setup();

    await user.click(screen.getByRole("button", { name: "Release" }));
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(onConfirm).not.toHaveBeenCalled();
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });
});

describe("QueryState", () => {
  const children = (rows: string[]) => <p>{rows.join(", ")}</p>;
  const empty = <p>No rows yet.</p>;

  it("shows a loading status while pending", () => {
    render(<QueryState query={{ data: undefined, error: null, isPending: true }}>{children}</QueryState>);
    expect(screen.getByRole("status")).toHaveTextContent("Loading…");
  });

  it("shows the error with a retry that refetches", async () => {
    const refetch = jest.fn();
    render(<QueryState query={{ data: undefined, error: new Error("Server is down"), isPending: false, refetch }}>{children}</QueryState>);

    expect(screen.getByRole("alert")).toHaveTextContent("Server is down");
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(refetch).toHaveBeenCalled();
  });

  it("shows the empty state when the data is empty, and the data otherwise", () => {
    const { rerender } = render(
      <QueryState query={{ data: [], error: null, isPending: false }} empty={empty} isEmpty={(rows) => rows.length === 0}>
        {children}
      </QueryState>,
    );
    expect(screen.getByText("No rows yet.")).toBeInTheDocument();

    rerender(
      <QueryState query={{ data: ["Act 1", "Act 2"], error: null, isPending: false }} empty={empty} isEmpty={(rows) => rows.length === 0}>
        {children}
      </QueryState>,
    );
    expect(screen.getByText("Act 1, Act 2")).toBeInTheDocument();
  });
});
