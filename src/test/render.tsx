import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, renderHook, type RenderOptions } from "@testing-library/react";

/** A query client that fails fast, so a test sees errors instead of retries. */
export function testQueryClient() {
  return new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false } } });
}

function wrapperFor(client: QueryClient) {
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  };
}

export function renderWithQuery(ui: React.ReactElement, options: RenderOptions & { client?: QueryClient } = {}) {
  const client = options.client ?? testQueryClient();
  return { client, ...render(ui, { wrapper: wrapperFor(client), ...options }) };
}

export function renderHookWithQuery<Result>(hook: () => Result, client = testQueryClient()) {
  return { client, ...renderHook(hook, { wrapper: wrapperFor(client) }) };
}

type Reply = { status?: number; body?: unknown };

/**
 * Replaces `fetch` with a stub that answers by path (query string included). Unknown paths get a
 * 404. Returns the jest mock so a test can inspect calls.
 */
export function mockFetch(routes: Record<string, Reply | ((init?: RequestInit) => Reply)>) {
  const stub = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const path = typeof input === "string" ? input : input instanceof URL ? input.pathname + input.search : input.url;
    const route = routes[path];
    const reply = typeof route === "function" ? route(init) : (route ?? { status: 404, body: { error: `No stub for ${path}` } });
    const status = reply.status ?? 200;
    // jsdom has no Response, so this mirrors the parts apiFetch reads.
    return {
      ok: status >= 200 && status < 300,
      status,
      json: async () => {
        if (status === 204) throw new SyntaxError("Unexpected end of JSON input");
        return reply.body ?? {};
      },
    };
  });
  global.fetch = stub as unknown as typeof fetch;
  return stub;
}
