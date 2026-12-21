/**
 * @jest-environment jsdom
 */
import { render, screen } from "@testing-library/react";
import { CampaignProgress } from "@/components/campaign/campaign-progress";

describe("CampaignProgress", () => {
  it("emphasizes raised amount, goal, and an accessible progress bar", () => {
    render(<CampaignProgress goalCents={10000} paidCents={5000} />);

    const region = screen.getByRole("region", { name: "Campaign progress" });
    expect(region).toHaveTextContent("Money received $50.00");
    expect(region).toHaveTextContent("Goal $100.00");
    const bar = screen.getByRole("progressbar", { name: "Funding progress" });
    expect(bar).toHaveAttribute("aria-valuenow", "50");
    expect(bar).toHaveAttribute("aria-valuemin", "0");
    expect(bar).toHaveAttribute("aria-valuemax", "100");
  });
});
