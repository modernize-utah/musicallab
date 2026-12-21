/**
 * @jest-environment jsdom
 */
import { render, screen, within } from "@testing-library/react";
import { PublicHeader } from "@/components/layout/public-header";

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

jest.mock("next-themes", () => ({
  useTheme: () => ({ theme: "system", resolvedTheme: "light", setTheme: jest.fn() }),
}));

jest.mock("../auth/sign-in-form", () => ({
  SignInForm: () => <button type="button">Sign in</button>,
}));

describe("PublicHeader", () => {
  it("presents Musical Lab as the primary brand link", () => {
    render(<PublicHeader />);
    const brand = screen.getByRole("link", { name: "Musical Lab" });
    expect(brand).toHaveAttribute("href", "/");
    expect(brand.className).toMatch(/text-base|text-lg/);
    expect(brand.className).toMatch(/break-words/);
    expect(brand.closest("header")?.querySelector("div")?.className).toMatch(/flex-wrap/);
    expect(within(screen.getByRole("navigation", { name: "Primary" })).getByRole("link", { name: "Catalog" })).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Theme: System" }).length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: "Open menu" })).toBeInTheDocument();
  });
});
