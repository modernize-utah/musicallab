/**
 * @jest-environment jsdom
 */
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ProfileView } from "@/components/views/profile-view";
import { mockFetch, renderWithQuery } from "@/test/render";

jest.mock("sonner", () => ({ toast: { success: jest.fn() } }));

const profile = {
  userId: "user_1",
  displayName: "Ada",
  birthDate: "1990-01-01",
  phone: "",
  emailOptIn: false,
  smsOptIn: false,
};

describe("ProfileView", () => {
  it("hides Save skills when the skills load fails", async () => {
    mockFetch({
      "/api/bff/profile": { body: { profile } },
      "/api/bff/me/chat-opt-in": { body: { enabled: false } },
      "/api/bff/me/skills": { status: 500, body: { error: "Skills could not be loaded" } },
      "/api/bff/me/performer-profile": { body: { profile: { vocalRange: "", training: "", interests: "" } } },
      "/api/bff/me/profile-media": { body: { media: [] } },
    });
    renderWithQuery(<ProfileView />);

    expect(await screen.findByRole("button", { name: "Save profile" })).toBeInTheDocument();
    expect(await screen.findByText("Skills could not be loaded")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Save skills" })).not.toBeInTheDocument();
  });

  it("does not treat an unknown chat preference as off", async () => {
    mockFetch({
      "/api/bff/profile": { body: { profile } },
      "/api/bff/me/chat-opt-in": { status: 500, body: { error: "Chat preference could not be loaded" } },
      "/api/bff/me/skills": { body: { profile: null } },
      "/api/bff/me/performer-profile": { body: { profile: { vocalRange: "", training: "", interests: "" } } },
      "/api/bff/me/profile-media": { body: { media: [] } },
    });
    renderWithQuery(<ProfileView />);

    expect(await screen.findByText("Chat preference is unknown.")).toBeInTheDocument();
    expect(screen.getByLabelText("Chat")).toBeDisabled();
    expect(screen.queryByText("Chat is off.")).not.toBeInTheDocument();
  });

  it("returns a failed chat toggle to the server value and announces the failure", async () => {
    mockFetch({
      "/api/bff/profile": { body: { profile } },
      "/api/bff/me/chat-opt-in": (init) =>
        init?.method === "PUT"
          ? { status: 500, body: { error: "Chat could not be changed" } }
          : { body: { enabled: false } },
      "/api/bff/me/skills": { body: { profile: null } },
      "/api/bff/me/performer-profile": { body: { profile: { vocalRange: "", training: "", interests: "" } } },
      "/api/bff/me/profile-media": { body: { media: [] } },
    });
    renderWithQuery(<ProfileView />);
    const user = userEvent.setup();

    const chat = await screen.findByLabelText("Chat");
    expect(chat).not.toBeChecked();
    await user.click(chat);

    expect(await screen.findByRole("alert")).toHaveTextContent("Chat could not be changed");
    expect(screen.getByLabelText("Chat")).not.toBeChecked();
  });
});
