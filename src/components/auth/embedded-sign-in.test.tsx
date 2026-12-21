/**
 * @jest-environment jsdom
 */
import { webcrypto } from "node:crypto";
import { TextDecoder, TextEncoder } from "node:util";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EmbeddedSignIn } from "@/components/auth/embedded-sign-in";
import { mockFetch } from "@/test/render";

Object.defineProperty(globalThis, "crypto", { value: webcrypto });
Object.assign(globalThis, { TextDecoder, TextEncoder });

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

async function iframeWithState() {
  const frame = await screen.findByTitle("Sign in with Modernize Utah");
  await waitFor(() => expect(frame).toHaveAttribute("src", expect.stringContaining("state=")));
  const src = frame.getAttribute("src") ?? "";
  const state = new URL(src).searchParams.get("state");
  if (!state) throw new Error("authorize URL missing state");
  return { frame: frame as HTMLIFrameElement, state };
}

function postFromFrame(frame: HTMLIFrameElement, data: unknown) {
  window.dispatchEvent(
    new MessageEvent("message", {
      data,
      origin: window.location.origin,
      source: frame.contentWindow,
    }),
  );
}

describe("EmbeddedSignIn", () => {
  beforeEach(() => {
    mockFetch({});
  });

  it("names the loading state and keeps the iframe title", async () => {
    render(<EmbeddedSignIn clientId="muc_test" redirectTo="/app" />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading sign-in…");
    expect(await screen.findByTitle("Sign in with Modernize Utah")).toBeInTheDocument();
  });

  it("offers Try again and a home link after a provider error", async () => {
    render(<EmbeddedSignIn clientId="muc_test" redirectTo="/app" />);
    const { frame, state } = await iframeWithState();

    act(() => {
      postFromFrame(frame, {
        type: "authorization_response",
        state,
        error: "access_denied",
        error_description: "Sign-in was denied.",
      });
    });

    expect(await screen.findByRole("alert")).toHaveTextContent("Sign-in was denied.");
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to home" })).toHaveAttribute("href", "/");
  });

  it("recovers when the session exchange fails", async () => {
    mockFetch({
      "/api/auth/mu-embed": { status: 500, body: { error: "Sign-in could not be completed." } },
    });
    render(<EmbeddedSignIn clientId="muc_test" redirectTo="/app" />);
    const { frame, state } = await iframeWithState();

    act(() => {
      postFromFrame(frame, { type: "authorization_response", state, code: "auth_code" });
    });

    expect(await screen.findByRole("status")).toHaveTextContent("Signing in…");
    expect(await screen.findByRole("alert")).toHaveTextContent("Sign-in could not be completed.");
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });

  it("recovers when the session exchange is offline or not JSON", async () => {
    global.fetch = jest.fn(async () => {
      throw new TypeError("Failed to fetch");
    }) as unknown as typeof fetch;
    render(<EmbeddedSignIn clientId="muc_test" redirectTo="/app" />);
    const { frame, state } = await iframeWithState();

    act(() => {
      postFromFrame(frame, { type: "authorization_response", state, code: "auth_code" });
    });

    expect(await screen.findByRole("alert")).toHaveTextContent("Sign-in could not be completed.");
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByTitle("Sign in with Modernize Utah")).toBeInTheDocument();
  });

  it("recovers when PKCE digest fails", async () => {
    const digest = jest.spyOn(crypto.subtle, "digest").mockRejectedValueOnce(new Error("digest failed"));
    render(<EmbeddedSignIn clientId="muc_test" redirectTo="/app" />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Sign-in could not be started.");
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
    digest.mockRestore();
  });

  it("times out when the provider never answers", async () => {
    const scheduled: Array<() => void> = [];
    const realTimeout = window.setTimeout.bind(window);
    const timeout = jest.spyOn(window, "setTimeout").mockImplementation((handler, delay, ...args) => {
      if (delay === 20_000 && typeof handler === "function") {
        scheduled.push(handler);
        return 1 as unknown as ReturnType<typeof window.setTimeout>;
      }
      return realTimeout(handler, delay, ...args) as unknown as ReturnType<typeof window.setTimeout>;
    });
    render(<EmbeddedSignIn clientId="muc_test" redirectTo="/app" />);
    await iframeWithState();
    act(() => {
      scheduled.forEach((handler) => handler());
    });

    expect(screen.getByRole("alert")).toHaveTextContent("Sign-in timed out.");
    expect(screen.getByRole("link", { name: "Back to home" })).toBeInTheDocument();
    timeout.mockRestore();
  });
});
