import { z } from "zod";
import { NotFoundError, TenantScopeError, UnavailableError, ValidationError } from "@/lib/errors";
import { requireSession } from "@/server/auth/require-session";
import { bffRoute } from "@/server/bff";
import { sessionActor } from "@/test/actors";

jest.mock("./auth/require-session", () => ({
  requireSession: jest.fn(),
  isResponse: (value: unknown) => value instanceof Response,
}));

const session = jest.mocked(requireSession);
const actor = sessionActor("user_a");

function post(body: unknown) {
  return new Request("http://localhost/api/thing", { method: "POST", body: JSON.stringify(body) });
}

async function errorOf(response: Response) {
  return { status: response.status, body: await response.json() };
}

beforeEach(() => {
  session.mockReset();
  session.mockResolvedValue(actor);
});

describe("bffRoute", () => {
  it("returns the session's 401 without running the handler", async () => {
    session.mockResolvedValue(Response.json({ error: "sign in" }, { status: 401 }));
    const run = jest.fn();

    const response = await bffRoute({ run })(post({}));

    expect(response.status).toBe(401);
    expect(run).not.toHaveBeenCalled();
  });

  it("asks for a tenant only when the route requires one", async () => {
    const run = jest.fn(async () => Response.json({ ok: true }));
    await bffRoute({ run })(post({}));
    await bffRoute({ tenant: true, run })(post({}));

    expect(session).toHaveBeenNthCalledWith(1, { tenant: false });
    expect(session).toHaveBeenNthCalledWith(2, { tenant: true });
  });

  it("rejects a body that fails the schema with a 400 that names the field", async () => {
    const route = bffRoute({ body: z.object({ title: z.string().min(1) }), run: async () => Response.json({}) });

    const { status, body } = await errorOf(await route(post({ title: "" })));

    expect(status).toBe(400);
    expect(body.error).toBe("invalid request");
    expect(body.issues[0].path).toBe("title");
  });

  it("passes the parsed body, the actor, and the route params to the handler", async () => {
    const run = jest.fn(async () => Response.json({ ok: true }));
    const route = bffRoute({ body: z.object({ title: z.string() }), run });

    await route(post({ title: "Act 1", extra: true }), { params: Promise.resolve({ id: "project_1" }) });

    expect(run).toHaveBeenCalledWith(expect.objectContaining({ actor, params: { id: "project_1" }, body: { title: "Act 1" } }));
  });

  it("turns a null result into a 404 with the route's message", async () => {
    const response = await bffRoute({ notFound: "Project was not found", run: async () => null })(post({}));

    expect(await errorOf(response)).toEqual({ status: 404, body: { error: "Project was not found" } });
  });

  it.each([
    [new ValidationError("Title is required"), 400],
    [new TenantScopeError("Only the owner can do that"), 403],
    [new NotFoundError("Scene was not found"), 404],
    [new UnavailableError("Payments are not configured"), 503],
  ])("maps %p to %i", async (error, status) => {
    const response = await bffRoute({ run: async () => { throw error; } })(post({}));

    expect(await errorOf(response)).toEqual({ status, body: { error: error.message } });
  });

  it("rethrows an unknown error so Next reports it", async () => {
    await expect(bffRoute({ run: async () => { throw new Error("boom"); } })(post({}))).rejects.toThrow("boom");
  });
});
