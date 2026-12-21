/**
 * @jest-environment jsdom
 */
import { render, screen } from "@testing-library/react";
import { SignInPanel } from "@/components/auth/sign-in-panel";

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

describe("SignInPanel", () => {
  it("explains missing setup and offers a home link", () => {
    render(<SignInPanel />);
    expect(screen.getByRole("heading", { level: 1, name: "Sign-in is not configured" })).toBeInTheDocument();
    expect(screen.getByText(/AUTH_SECRET/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to home" })).toHaveAttribute("href", "/");
  });
});
