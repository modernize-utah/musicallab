import type { Actor } from "@/server/auth/actor";
import type { CreditService } from "@/server/script/credit-service";
import type { PaymentService } from "@/server/payments/payment-service";
import type { ServiceDeps } from "@/server/service-deps";
import { findTool as tool, registerTools } from "@/test/mcp";

const EXPECTED_TOOLS = [
  "audition_add_note", "audition_publish", "cast_place", "catalog_license_accept", "chart_add_seats",
  "chat_list_messages", "chat_open_dm", "chat_post", "lab_act_create", "lab_asset_create",
  "lab_asset_list", "lab_beta_accept", "lab_beta_put_slot", "lab_beta_status", "lab_campaign_open_demo",
  "lab_campaign_publish", "lab_catalog_list", "lab_character_create", "lab_character_list", "lab_content_create",
  "lab_credit_create", "lab_credit_list", "lab_demo_accept", "lab_demo_put_slot", "lab_demo_status",
  "lab_ensemble_create", "lab_feedback_submit", "lab_location_create", "lab_mark_set", "lab_need_create",
  "lab_note_create", "lab_note_list", "lab_package_create", "lab_plan_get", "lab_project_get",
  "lab_project_invite", "lab_project_list", "lab_project_list_versions", "lab_project_release", "lab_project_snapshot",
  "lab_project_sponsor", "lab_scene_create", "lab_scene_list_revisions", "lab_scene_render", "lab_skill_profile_set",
  "lab_song_create", "lab_song_link_content", "lab_song_list", "lab_terms_save", "lab_vetting_enter_beta_prep",
  "lab_vetting_review", "lab_vetting_set_rule", "notes_create", "notes_list", "notices_list",
  "payment_confirm", "payment_start_checkout", "performer_profile_update", "pitch_add_material", "pitch_create",
  "pitch_list_mine", "pitch_publish", "pitch_rate", "pitch_rating_summary", "pitch_update",
  "platform_grant_staff", "platform_me", "production_announce", "production_calendar_rotate", "production_event_create",
  "production_event_list", "production_get_script", "production_invite", "production_link_guardian", "production_order_scripts",
  "production_read_scene", "program_export", "program_publish_live", "staff_pitch_decide", "staff_pitch_queue",
  "ticket_assign", "ticket_check_in", "ticket_leaderboard", "ticket_offer_create", "ticket_order_create",
];

/** Tools that intentionally omit the tenant-id sentence. Empty: every tool is scoped by the authenticated actor. */
const TENANT_FREE_EXCEPTIONS: string[] = [];

const actor: Actor = { tenantId: "tenant_school", userId: "user_author", email: null, method: "session" };

function register(deps: Partial<ServiceDeps>, options?: { appUrl?: string }) {
  return registerTools(actor, deps, options);
}

describe("createMcpServer", () => {
  const registrations = register({});
  const names = registrations.map((registration) => registration.name);

  it("registers each tool name once", () => {
    expect(new Set(names).size).toBe(names.length);
  });

  it("registers exactly the expected tools", () => {
    expect(names).toHaveLength(85);
    expect([...names].sort()).toEqual([...EXPECTED_TOOLS].sort());
  });

  it("tells the caller that no tool accepts a tenant id", () => {
    const missing = registrations
      .filter(({ name, config }) => !TENANT_FREE_EXCEPTIONS.includes(name) && !config.description?.includes("Does not accept a tenant id"))
      .map(({ name }) => name);
    expect(missing).toEqual([]);
  });

  it("passes every credit field to the credit service and returns structured content", async () => {
    const credit = { id: "credit_1", kind: "music", name: "Ada" };
    const create = jest.fn(async () => credit);
    const deps = { credits: { create } as unknown as CreditService } as ServiceDeps;
    const { callback } = tool(register(deps), "lab_credit_create");

    const input = { kind: "music", name: "Ada", userId: "user_ada", detail: "Orchestrations", position: 2 };
    const result = await callback({ projectId: "project_1", ...input }, {});

    expect(create).toHaveBeenCalledWith(actor, "project_1", input);
    expect(result.structuredContent).toEqual({ credit });
    expect(result.content).toEqual([{ type: "text", text: JSON.stringify({ credit }) }]);
  });

  it("uses the configured app url for checkout, falling back to localhost", async () => {
    const startCheckout = jest.fn(async () => ({ url: "https://zeffy.example" }));
    const deps = { payments: { startCheckout } as unknown as PaymentService } as ServiceDeps;

    await tool(register(deps, { appUrl: "https://lab.example" }), "payment_start_checkout").callback({ purpose: "ticket_order", localId: "order_1" }, {});
    await tool(register(deps), "payment_start_checkout").callback({ purpose: "ticket_order", localId: "order_1" }, {});

    expect(startCheckout).toHaveBeenNthCalledWith(1, actor, "ticket_order", "order_1", "https://lab.example");
    expect(startCheckout).toHaveBeenNthCalledWith(2, actor, "ticket_order", "order_1", "http://127.0.0.1:3000");
  });
});
