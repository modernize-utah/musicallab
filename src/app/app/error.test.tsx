/**
 * @jest-environment jsdom
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import AppError from "@/app/app/error";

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

describe("AppError", () => {
  it("focuses Try again and hides the error digest", async () => {
    const retry = jest.fn();
    render(<AppError error={Object.assign(new Error("secret boom"), { digest: "abc123" })} retry={retry} />);

    const tryAgain = screen.getByRole("button", { name: "Try again" });
    expect(tryAgain).toHaveFocus();
    expect(screen.queryByText("abc123")).not.toBeInTheDocument();
    expect(screen.queryByText("secret boom")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Go to overview" })).toHaveAttribute("href", "/app");

    await userEvent.click(tryAgain);
    expect(retry).toHaveBeenCalled();
  });
});
