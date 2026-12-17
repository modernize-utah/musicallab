export async function readJson<T>(response: Response): Promise<T> {
  const body = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) {
    throw new Error(body.error ?? "Request failed");
  }
  return body;
}

type ApiInit = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  /** A plain object is sent as JSON. FormData is sent as multipart. */
  body?: unknown;
};

/** Calls a backend-for-frontend route and returns its JSON, throwing the server's error message. */
export async function apiFetch<T = unknown>(path: string, init: ApiInit = {}): Promise<T> {
  const { method = init.body === undefined ? "GET" : "POST", body } = init;
  const request: RequestInit = { method };
  if (body instanceof FormData) {
    request.body = body;
  } else if (body !== undefined) {
    request.body = JSON.stringify(body);
    request.headers = { "content-type": "application/json" };
  }
  return readJson<T>(await fetch(path, request));
}
