/**
 * @jest-environment jsdom
 */
import { render, screen } from "@testing-library/react";
import { SetupRequired } from "@/components/setup-required";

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

describe("SetupRequired", () => {
  it("names the missing setup and offers a home link", () => {
    render(<SetupRequired />);
    expect(screen.getByRole("heading", { level: 1, name: "Connect this app" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to home" })).toHaveAttribute("href", "/");
  });
});
