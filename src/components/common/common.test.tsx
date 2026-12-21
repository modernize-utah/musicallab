/**
 * @jest-environment jsdom
 */
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ConfirmButton } from "@/components/common/confirm-button";
import { FormError, FormField, FormStatus } from "@/components/common/form-field";
import { PageActions, PageHeader, PageSection } from "@/components/common/page";
import { EmptyState, ErrorState, LoadingState, QueryState } from "@/components/common/states";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { pageType } from "@/lib/design-tokens";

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

  it("announces a polite status and hides when empty", () => {
    const { rerender, container } = render(<FormStatus message="Saved." />);
    expect(screen.getByRole("status")).toHaveTextContent("Saved.");

    rerender(<FormStatus message={null} />);
    expect(container.querySelector("[role='status']")).toBeNull();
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

  it("returns focus to the trigger after a keyboard cancel", async () => {
    const { user } = setup();
    const trigger = screen.getByRole("button", { name: "Release" });

    trigger.focus();
    await user.keyboard("{Enter}");
    expect(screen.getByRole("alertdialog", { name: "Release the show?" })).toBeInTheDocument();

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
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

describe("LoadingState and EmptyState", () => {
  it("exposes a custom loading label to assistive technology", () => {
    render(<LoadingState label="Loading pitches…" />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading pitches…");
  });

  it("reserves skeleton rows so the loading state does not collapse", () => {
    const { container } = render(<LoadingState label="Loading lab projects…" rows={3} />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading lab projects…");
    expect(container.querySelectorAll("[data-slot='skeleton']")).toHaveLength(3);
  });

  it("renders an optional empty-state action after the description", () => {
    render(
      <EmptyState title="No pitches yet" description="Start with a premise." action={<Button type="button">New pitch</Button>} />,
    );
    const region = screen.getByText("No pitches yet").closest("div");
    expect(region).not.toBeNull();
    expect(within(region!).getByRole("button", { name: "New pitch" })).toBeInTheDocument();
    expect(screen.getByText("Start with a premise.")).toBeInTheDocument();
  });
});

describe("ErrorState", () => {
  it("retries with a named button that meets the touch-target class baseline", async () => {
    const retry = jest.fn();
    render(<ErrorState error={new Error("Timed out")} retry={retry} />);

    const button = screen.getByRole("button", { name: "Try again" });
    expect(button.className).toMatch(/min-h-11/);
    await userEvent.click(button);
    expect(retry).toHaveBeenCalled();
  });
});

describe("PageHeader and PageActions", () => {
  it("uses the page type scale for the title and helper description", () => {
    render(<PageHeader title="Pitches" description="Drafts stay private." />);
    expect(screen.getByRole("heading", { level: 1, name: "Pitches" })).toHaveClass(pageType.title);
    expect(screen.getByText("Drafts stay private.")).toHaveClass(pageType.helper);
  });

  it("uses the section type scale for PageSection titles", () => {
    render(
      <PageSection title="Materials" description="Optional attachments.">
        <p>Body</p>
      </PageSection>,
    );
    expect(screen.getByRole("heading", { level: 2, name: "Materials" })).toHaveClass(pageType.section);
    expect(screen.getByText("Optional attachments.")).toHaveClass(pageType.helper);
  });

  it("keeps one primary CTA slot and secondary actions separate", () => {
    render(
      <PageHeader
        title="Tickets"
        actions={
          <PageActions
            primary={<Button type="button">Buy tickets</Button>}
            secondary={
              <>
                <Button type="button" variant="outline">
                  Door
                </Button>
                <Button type="button" variant="ghost">
                  Codes
                </Button>
              </>
            }
          />
        }
      />,
    );

    const group = screen.getByRole("group", { name: "Page actions" });
    expect(group.querySelector('[data-slot="page-actions-primary"]')).toHaveTextContent("Buy tickets");
    expect(group.querySelector('[data-slot="page-actions-secondary"]')).toHaveTextContent("Door");
    expect(within(group).getAllByRole("button")).toHaveLength(3);
  });
});

describe("touch targets and named icon controls", () => {
  it("sizes default and icon buttons for a 44px touch target on small screens", () => {
    const { rerender } = render(<Button type="button">Save</Button>);
    expect(screen.getByRole("button", { name: "Save" }).className).toMatch(/min-h-11/);

    rerender(
      <Button type="button" size="icon" aria-label="Open menu">
        <span aria-hidden="true">☰</span>
      </Button>,
    );
    const icon = screen.getByRole("button", { name: "Open menu" });
    expect(icon.className).toMatch(/min-h-11/);
    expect(icon.className).toMatch(/min-w-11/);
  });

  it("offers an explicit System, Light, and Dark theme choice", async () => {
    const user = userEvent.setup();
    render(<ThemeToggle />);

    const trigger = screen.getByRole("button", { name: /Theme/ });
    expect(trigger).not.toHaveAttribute("aria-pressed");
    await user.click(trigger);

    expect(screen.getByRole("menuitemradio", { name: "System" })).toBeInTheDocument();
    expect(screen.getByRole("menuitemradio", { name: "Light" })).toBeInTheDocument();
    expect(screen.getByRole("menuitemradio", { name: "Dark" })).toBeInTheDocument();
  });
});
