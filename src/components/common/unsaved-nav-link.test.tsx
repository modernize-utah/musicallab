/**
 * @jest-environment jsdom
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { UnsavedNavLink } from "@/components/common/unsaved-nav-link";

const push = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
}));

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

describe("UnsavedNavLink", () => {
  beforeEach(() => {
    push.mockClear();
  });

  it("links directly when the draft is clean", () => {
    render(
      <UnsavedNavLink href="/app/pitches" dirty={false}>
        Back to pitches
      </UnsavedNavLink>,
    );
    expect(screen.getByRole("link", { name: "Back to pitches" })).toHaveAttribute("href", "/app/pitches");
  });

  it("asks Stay or Discard when the draft is dirty", async () => {
    render(
      <UnsavedNavLink href="/app/pitches" dirty>
        Back to pitches
      </UnsavedNavLink>,
    );

    await userEvent.click(screen.getByRole("button", { name: "Back to pitches" }));
    expect(await screen.findByRole("heading", { name: "Discard unsaved changes?" })).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Stay" }));
    expect(push).not.toHaveBeenCalled();
    expect(screen.queryByRole("heading", { name: "Discard unsaved changes?" })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Back to pitches" }));
    await userEvent.click(await screen.findByRole("button", { name: "Discard" }));
    expect(push).toHaveBeenCalledWith("/app/pitches");
  });
});
