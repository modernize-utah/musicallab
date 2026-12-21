/**
 * @jest-environment jsdom
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ThemeToggle } from "@/components/theme-toggle";

const setTheme = jest.fn();
let theme = "system";
let resolvedTheme = "light";

jest.mock("next-themes", () => ({
  useTheme: () => ({ theme, resolvedTheme, setTheme }),
}));

describe("ThemeToggle", () => {
  beforeEach(() => {
    setTheme.mockReset();
    theme = "system";
    resolvedTheme = "light";
  });

  it("names the active choice and can return to System", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<ThemeToggle />);

    expect(screen.getByRole("button", { name: "Theme: System" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Theme: System" }));
    await user.click(screen.getByRole("menuitemradio", { name: "Dark" }));
    expect(setTheme).toHaveBeenCalledWith("dark");

    theme = "dark";
    resolvedTheme = "dark";
    rerender(<ThemeToggle />);
    expect(screen.getByRole("button", { name: "Theme: Dark" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Theme: Dark" }));
    expect(screen.getByRole("menuitemradio", { name: "Dark" })).toHaveAttribute("aria-checked", "true");
    await user.click(screen.getByRole("menuitemradio", { name: "System" }));
    expect(setTheme).toHaveBeenCalledWith("system");
  });
});
