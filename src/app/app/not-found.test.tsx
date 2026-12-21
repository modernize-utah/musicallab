/**
 * @jest-environment jsdom
 */
import { render, screen } from "@testing-library/react";
import AppNotFound from "@/app/app/not-found";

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

describe("AppNotFound", () => {
  it("focuses the overview recovery link", () => {
    render(<AppNotFound />);
    expect(screen.getByRole("heading", { level: 1, name: "Not found" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Go to overview" })).toHaveFocus();
    expect(document.title).toBe("Not found · Musical Lab");
  });
});
