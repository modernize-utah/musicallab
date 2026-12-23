/**
 * @jest-environment jsdom
 */
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Link from "next/link";
import { AcceptTerms } from "@/components/views/accept-terms";
import { renderWithQuery } from "@/test/render";
import { useUiStore } from "@/stores/ui-store";

const push = jest.fn();

jest.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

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

describe("AcceptTerms", () => {
  beforeEach(() => {
    push.mockClear();
    useUiStore.setState({ pageDraftDirty: false });
  });

  it("marks a typed company name as unsaved", async () => {
    renderWithQuery(<AcceptTerms slug="harbor" />);

    expect(screen.queryByText("You have unsaved changes.")).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Company name"), "Harbor High");
    expect(screen.getByText("You have unsaved changes.")).toBeInTheDocument();
  });

  it("asks Stay before a link leaves a typed company name", async () => {
    renderWithQuery(
      <>
        <AcceptTerms slug="harbor" />
        <Link href="/catalog">Catalog</Link>
      </>,
    );

    await userEvent.type(screen.getByLabelText("Company name"), "Harbor High");
    await userEvent.click(screen.getByRole("link", { name: "Catalog" }));
    expect(await screen.findByRole("alertdialog", { name: "Discard unsaved changes?" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Stay" }));
    expect(screen.getByLabelText("Company name")).toHaveValue("Harbor High");
    expect(push).not.toHaveBeenCalled();
  });
});
