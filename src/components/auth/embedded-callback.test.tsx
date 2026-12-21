/**
 * @jest-environment jsdom
 */
import { act, render, screen } from "@testing-library/react";
import { EmbeddedCallback } from "@/components/auth/embedded-callback";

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

describe("EmbeddedCallback", () => {
  it("announces signing in and offers a sign-in link when the wait times out", async () => {
    const scheduled: Array<() => void> = [];
    const realTimeout = window.setTimeout.bind(window);
    const timeout = jest.spyOn(window, "setTimeout").mockImplementation((handler, delay, ...args) => {
      if (delay === 8_000 && typeof handler === "function") {
        scheduled.push(handler);
        return 1 as unknown as ReturnType<typeof window.setTimeout>;
      }
      return realTimeout(handler, delay, ...args) as unknown as ReturnType<typeof window.setTimeout>;
    });
    render(<EmbeddedCallback />);

    expect(screen.getByRole("status")).toHaveTextContent("Signing in…");
    act(() => {
      scheduled.forEach((handler) => handler());
    });

    expect(screen.getByRole("alert")).toHaveTextContent("Sign-in did not finish.");
    expect(screen.getByRole("link", { name: "Back to sign in" })).toHaveAttribute("href", "/sign-in");
    timeout.mockRestore();
  });
});
