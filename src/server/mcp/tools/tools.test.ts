import type { ServiceDeps } from "@/server/service-deps";
import { sessionActor, TENANT_A, TENANT_B } from "@/test/actors";
import { callTool } from "@/test/mcp";
import { fake, ownedBy } from "@/test/fakes";

const ownerA = sessionActor("user_a", TENANT_A);
const userB = sessionActor("user_b", TENANT_B);

type Case = {
  module: string;
  tool: string;
  service: keyof ServiceDeps;
  method: string;
  args: Record<string, unknown>;
  /** The arguments the service should receive after the actor. */
  expected: unknown[];
};

/** One read per tool module. Each service answers tenant A only, as RLS does. */
const CASES: Case[] = [
  { module: "platform", tool: "notes_list", service: "notes", method: "list", args: {}, expected: [] },
  { module: "pitches", tool: "pitch_update", service: "pitches", method: "update", args: { id: "pitch_1", title: "New" }, expected: ["pitch_1", { title: "New" }] },
  { module: "lab-projects", tool: "lab_project_get", service: "labProjects", method: "get", args: { projectId: "project_1" }, expected: ["project_1"] },
  { module: "script", tool: "lab_character_list", service: "company", method: "listCharacters", args: { projectId: "project_1" }, expected: ["project_1"] },
  { module: "planning", tool: "lab_plan_get", service: "plans", method: "getPlan", args: { projectId: "project_1" }, expected: ["project_1"] },
  { module: "materials", tool: "lab_demo_status", service: "demos", method: "status", args: { projectId: "project_1" }, expected: ["project_1"] },
  { module: "productions", tool: "production_get_script", service: "licenses", method: "getProduction", args: { licenseId: "license_1" }, expected: ["license_1"] },
  { module: "communications", tool: "chat_open_dm", service: "chat", method: "openDm", args: { licenseId: "license_1", userId: "user_c" }, expected: ["license_1", "user_c"] },
  { module: "tickets", tool: "ticket_leaderboard", service: "tickets", method: "leaderboard", args: { licenseId: "license_1" }, expected: ["license_1"] },
];

describe.each(CASES)("MCP $module tools", ({ tool, service, method, args, expected }) => {
  function services() {
    const spy = ownedBy(TENANT_A, { id: "row_1" });
    return { spy, deps: { [service]: fake(service, { [method]: spy }) } as Partial<ServiceDeps> };
  }

  it(`${tool} passes the authenticated actor and returns tenant A's data`, async () => {
    const { spy, deps } = services();

    const result = await callTool(ownerA, deps, tool, args);

    expect(spy).toHaveBeenCalledWith(ownerA, ...expected);
    expect(JSON.stringify(result.structuredContent)).toContain("row_1");
  });

  it(`${tool} gives tenant B nothing from tenant A`, async () => {
    const { spy, deps } = services();

    const result = await callTool(userB, deps, tool, args);

    expect(spy).toHaveBeenCalledWith(userB, ...expected);
    expect(JSON.stringify(result.structuredContent ?? null)).not.toContain("row_1");
  });
});
