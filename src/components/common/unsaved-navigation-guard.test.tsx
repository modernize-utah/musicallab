/**
 * @jest-environment jsdom
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Link from "next/link";
import { UnsavedNavigationGuard } from "@/components/common/unsaved-navigation-guard";
import { useUiStore } from "@/stores/ui-store";

const push = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
  usePathname: () => "/app/lab-projects/proj/script",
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

describe("UnsavedNavigationGuard", () => {
  beforeEach(() => {
    push.mockClear();
    useUiStore.setState({ pageDraftDirty: false });
  });

  it("asks Stay or Discard before leaving a dirty lab project page", async () => {
    useUiStore.setState({ pageDraftDirty: true });
    render(
      <>
        <UnsavedNavigationGuard />
        <Link href="/app/lab-projects/proj">Overview</Link>
      </>,
    );

    await userEvent.click(screen.getByRole("link", { name: "Overview" }));
    expect(await screen.findByRole("heading", { name: "Discard unsaved changes?" })).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Stay" }));
    expect(push).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole("link", { name: "Overview" }));
    await userEvent.click(await screen.findByRole("button", { name: "Discard" }));
    expect(push).toHaveBeenCalledWith("/app/lab-projects/proj");
  });

  it("lets a hash jump stay on the page", async () => {
    useUiStore.setState({ pageDraftDirty: true });
    render(
      <>
        <UnsavedNavigationGuard />
        <Link href="#scene-scene_12">Act I: Finale</Link>
      </>,
    );

    await userEvent.click(screen.getByRole("link", { name: "Act I: Finale" }));
    expect(screen.queryByRole("heading", { name: "Discard unsaved changes?" })).not.toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
  });
});
