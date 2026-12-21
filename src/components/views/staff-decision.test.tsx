/**
 * @jest-environment jsdom
 */
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StaffDecisionForm } from "@/components/views/staff-decision";
import { mockFetch, renderWithQuery } from "@/test/render";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn() }),
}));

jest.mock("next/link", () => ({
  __esModule: true,
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode } & React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

const waiting = {
  id: "pitch_1",
  title: "Harbor Song",
  summary: {
    count: 12,
    scoreSum: 54,
    averageDisplay: "4.5",
    minRatings: 10,
    minAverage: 4,
    eligibleCount: true,
    eligibleAverage: true,
    greenlit: false,
    tosCompliant: false,
    eligible: false,
    decision: null,
    comment: "",
  },
  decision: null,
  eligible: false,
};

const eligible = {
  ...waiting,
  summary: { ...waiting.summary, greenlit: true, tosCompliant: true, eligible: true, decision: "greenlit" as const },
  decision: { score: 4, decision: "greenlit" as const, tosCompliant: true, comment: "Ready" },
  eligible: true,
};

describe("StaffDecisionForm", () => {
  it("does not record a greenlight when score and decision are untouched", async () => {
    const fetchMock = mockFetch({
      "/api/bff/staff/pitches/pitch_1": { body: { pitch: waiting, labProjectId: null } },
      "/api/bff/staff/pitches/pitch_1/decision": {
        body: {
          pitch: {
            ...waiting,
            summary: { ...waiting.summary, greenlit: true, decision: "greenlit" },
            decision: { score: 5, decision: "greenlit", tosCompliant: false, comment: "" },
          },
        },
      },
    });
    renderWithQuery(<StaffDecisionForm pitchId="pitch_1" />);
    const user = userEvent.setup();

    expect(await screen.findByRole("heading", { level: 1, name: "Harbor Song" })).toBeInTheDocument();
    expect(screen.getByLabelText("Staff score")).toHaveValue(null);
    expect(screen.getByRole("combobox", { name: "Decision" })).toHaveValue("");

    const save = screen.getByRole("button", { name: "Save decision" });
    if (!save.hasAttribute("disabled")) {
      await user.click(save);
      const dialog = screen.queryByRole("alertdialog");
      if (dialog) {
        await user.click(screen.getByRole("button", { name: "Save decision" }));
      }
    }

    await waitFor(() => {
      expect(fetchMock.mock.calls.some((call) => String(call[0]).includes("/decision"))).toBe(false);
    });
    expect(screen.queryByText("Decision: Greenlit")).not.toBeInTheDocument();
  });

  it("does not preselect the first staff member as project manager", async () => {
    mockFetch({
      "/api/bff/staff/pitches/pitch_1": { body: { pitch: eligible, labProjectId: null } },
      "/api/bff/staff/people": {
        body: {
          people: [
            { userId: "staff_first", email: "first@example.com" },
            { userId: "staff_second", email: "second@example.com" },
          ],
        },
      },
    });
    renderWithQuery(<StaffDecisionForm pitchId="pitch_1" />);

    const manager = await screen.findByRole("combobox", { name: "Project manager" });
    await screen.findByRole("option", { name: "first@example.com" });
    expect(manager).toHaveValue("");
    expect(screen.getByRole("button", { name: "Sponsor" })).toBeDisabled();
  });
});
