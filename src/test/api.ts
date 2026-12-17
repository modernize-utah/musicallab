import { createApi, type ApiDeps } from "@/server/api/create-api";
import type { Actor } from "@/server/auth/actor";
import type { ServiceDeps } from "@/server/service-deps";
import { DEFAULT_KEYS } from "@/test/actors";
import { fake } from "@/test/fakes";

const SERVICES: Array<keyof ServiceDeps> = [
  "notes", "platform", "pitches", "ratings", "decisions", "labProjects", "credits", "company", "script", "songs",
  "labNotes", "labAssets", "versions", "plans", "campaigns", "demos", "vetting", "betas", "catalogs", "licenses",
  "deliveries", "people", "auditions", "schedule", "announcements", "chat", "tickets", "seating", "payments",
  "programs", "release",
];

/** Every service as a fake that throws when called, so a test names only the services its routes use. */
export function fakeServices(overrides: Partial<ServiceDeps> = {}): ServiceDeps {
  return Object.fromEntries(SERVICES.map((name) => [name, overrides[name] ?? fake(name)])) as ServiceDeps;
}

export type TestApi = ReturnType<typeof createApi>;

/**
 * Builds the Hono API with fake services. Authenticate with the `x-api-key` header using a key from
 * `DEFAULT_KEYS` or from `keys`, or pass `authenticate` to replace the lookup.
 */
export function createTestApi(overrides: Partial<ApiDeps> = {}, keys: Record<string, Actor> = {}): TestApi {
  const actors = { ...DEFAULT_KEYS, ...keys };
  const { authenticate, ...services } = overrides;
  return createApi({
    ...fakeServices(services),
    authenticate: authenticate ?? (async (request) => actors[request.headers.get("x-api-key") ?? ""] ?? null),
  });
}

/** Sends a request to the test API. A plain `body` is sent as JSON. */
export function call(
  api: TestApi,
  path: string,
  { key, method, body }: { key?: string; method?: string; body?: unknown } = {},
): Promise<Response> {
  const headers: Record<string, string> = {};
  if (key) headers["x-api-key"] = key;
  if (body !== undefined) headers["content-type"] = "application/json";
  return Promise.resolve(
    api.request(`http://localhost/api/v1${path}`, {
      method: method ?? (body === undefined ? "GET" : "POST"),
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  );
}
