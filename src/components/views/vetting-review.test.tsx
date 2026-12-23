/**
 * @jest-environment jsdom
 */
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Link from "next/link";
import { VettingReview } from "@/components/views/vetting-review";
import { renderWithQuery } from "@/test/render";
import { useUiStore } from "@/stores/ui-store";

const push = jest.fn();

jest.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh: jest.fn() }) }));

jest.mock("next/link", () => ({
  __esModule: true,
  default: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: React.ReactNode;
  } & React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

describe("VettingReview", () => {
  beforeEach(() => {
    push.mockClear();
    useUiStore.setState({ pageDraftDirty: false });
  });

  it("marks a typed comment as unsaved until the review is submitted", async () => {
    renderWithQuery(
      <VettingReview slug="harbor" targets={[{ targetType: "book", songId: null, title: "Book" }]} />,
    );

    expect(screen.queryByText("You have unsaved changes.")).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Comment"), "The book holds together.");
    expect(screen.getByText("You have unsaved changes.")).toBeInTheDocument();
  });

  it("lets a hash jump stay on a dirty review and asks before leaving the page", async () => {
    renderWithQuery(
      <>
        <VettingReview slug="harbor" targets={[{ targetType: "book", songId: null, title: "Book" }]} />
        <a href="#reviews">Go to the review</a>
        <Link href="/catalog">Catalog</Link>
      </>,
    );

    await userEvent.type(screen.getByLabelText("Comment"), "The book holds together.");
    await userEvent.click(screen.getByRole("link", { name: "Go to the review" }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("link", { name: "Catalog" }));
    expect(await screen.findByRole("alertdialog", { name: "Discard unsaved changes?" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Stay" }));
    expect(screen.getByLabelText("Comment")).toHaveValue("The book holds together.");
    expect(push).not.toHaveBeenCalled();
  });
});
