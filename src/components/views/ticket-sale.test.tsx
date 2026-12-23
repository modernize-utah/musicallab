/**
 * @jest-environment jsdom
 */
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Link from "next/link";
import { TicketSale } from "@/components/views/ticket-sale";
import { mockFetch, renderWithQuery } from "@/test/render";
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

function routes() {
  mockFetch({
    "/api/bff/productions/lic/offers": {
      body: { canManage: false, offers: [{ id: "offer1", name: "Adult", priceCents: 1000, quantity: 10, chartId: null }] },
    },
    "/api/bff/payments/config": { body: { configured: false } },
  });
}

describe("TicketSale", () => {
  beforeEach(() => {
    push.mockClear();
    useUiStore.setState({ pageDraftDirty: false });
  });

  it("marks a typed referral code as unsaved", async () => {
    routes();
    renderWithQuery(<TicketSale licenseId="lic" />);

    await screen.findByRole("option", { name: "Adult" });
    expect(screen.queryByText("You have unsaved changes.")).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Referral code"), "harbor");
    expect(screen.getByText("You have unsaved changes.")).toBeInTheDocument();
  });

  it("asks Stay before a link leaves a typed referral code", async () => {
    routes();
    renderWithQuery(
      <>
        <TicketSale licenseId="lic" />
        <Link href="/catalog">Catalog</Link>
      </>,
    );

    await screen.findByRole("option", { name: "Adult" });
    await userEvent.type(screen.getByLabelText("Referral code"), "harbor");
    await userEvent.click(screen.getByRole("link", { name: "Catalog" }));
    expect(await screen.findByRole("alertdialog", { name: "Discard unsaved changes?" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Stay" }));
    expect(screen.getByLabelText("Referral code")).toHaveValue("harbor");
    expect(push).not.toHaveBeenCalled();
  });
});
