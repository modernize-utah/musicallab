import { auditionVideoPath, createAuditionService, type AuditionRepository, type ApplicationRecord, type AuditionRecord, type NoteRecord, type PlacementRecord } from "@/server/productions/audition-service";
import type { Actor } from "@/server/auth/actor";
import { ValidationError } from "@/server/tenancy/errors";

const staff: Actor = { userId: "user_admin", tenantId: "tenant_school_a", email: "admin@example.com", method: "session" };
const applicant: Actor = { userId: "user_youth", tenantId: "tenant_school_a", email: "youth@example.com", method: "session" };
const outsider: Actor = { userId: "user_other", tenantId: "tenant_school_b", email: "other@example.com", method: "session" };

function memory() {
  const auditions: AuditionRecord[] = [];
  const applications: ApplicationRecord[] = [];
  const notes: NoteRecord[] = [];
  const placements: PlacementRecord[] = [];
  const assignments: string[] = [];
  const births = new Map<string, string | null>([["user_youth", "2012-01-01"], ["user_adult", "1990-01-01"]]);
  const repository: AuditionRepository = {
    license: async (id) => (id === "license_a" ? { producerTenantId: "tenant_school_a", status: "accepted", state: null } : null),
    role: async (_tenantId, userId) => (userId === "user_admin" ? "owner" : userId === "user_youth" || userId === "user_adult" ? "member" : null),
    assignments: async () => [],
    birthDate: async (userId) => (births.has(userId) ? births.get(userId) ?? null : null),
    relationships: async () => [],
    policies: async () => [{ state: "default", guardianRequiredUnder: 18, chatLimited: true }],
    character: async (_tenantId, characterId) =>
      characterId === "char_marina" || characterId === "char_theo"
        ? { id: characterId, licenseId: "license_a", name: characterId === "char_marina" ? "Marina" : "Theo" }
        : characterId === "char_other"
          ? { id: characterId, licenseId: "license_other", name: "Other" }
          : null,
    characters: async () => [
      { id: "char_marina", name: "Marina" },
      { id: "char_theo", name: "Theo" },
    ],
    insertAudition: async (_tenantId, audition) => {
      auditions.push(audition);
    },
    audition: async (tenantId, auditionId) => (tenantId === "tenant_school_a" ? auditions.find((row) => row.id === auditionId) ?? null : null),
    insertApplication: async (_tenantId, application) => {
      applications.push(application);
    },
    applicationByUser: async (tenantId, auditionId, userId) =>
      tenantId === "tenant_school_a" ? applications.find((row) => row.auditionId === auditionId && row.userId === userId) ?? null : null,
    application: async (tenantId, applicationId) =>
      tenantId === "tenant_school_a" ? applications.find((row) => row.id === applicationId) ?? null : null,
    applications: async (tenantId, auditionId) =>
      tenantId === "tenant_school_a" ? applications.filter((row) => row.auditionId === auditionId) : [],
    markSeen: async (_tenantId, applicationId) => {
      const row = applications.find((item) => item.id === applicationId);
      if (row) row.status = "seen";
    },
    insertNote: async (_tenantId, note) => {
      notes.push(note);
    },
    notes: async (tenantId, applicationId) => (tenantId === "tenant_school_a" ? notes.filter((note) => note.applicationId === applicationId) : []),
    insertCast: async () => undefined,
    casts: async () => [],
    cast: async () => null,
    insertPlacement: async (_tenantId, placement) => {
      placements.push(placement);
    },
    placements: async () => placements,
    ensureCastAssignment: async (_tenantId, _licenseId, userId) => {
      assignments.push(userId);
    },
    profile: async () => ({ name: "", email: "", vocalRange: "Mezzo", training: "", interests: "", media: [] }),
  };
  const casts = new Map<string, { id: string; licenseId: string; name: string; position: number }>();
  repository.insertCast = async (_tenantId, cast) => {
    casts.set(cast.id, cast);
  };
  repository.casts = async () => [...casts.values()];
  repository.cast = async (tenantId, castId) => (tenantId === "tenant_school_a" ? casts.get(castId) ?? null : null);
  return { repository, applications, notes, placements, assignments, births };
}

function service(db: ReturnType<typeof memory>) {
  return createAuditionService(db.repository, async () => false, { now: () => new Date("2026-12-09T12:00:00Z") });
}

describe("auditions", () => {
  it("requires answers, rejects a disallowed video, hides notes from the applicant, and places two roles", async () => {
    const db = memory();
    const auditions = service(db);
    const published = await auditions.publish(staff, "license_a", {
      title: "Spring auditions",
      opensAt: "2026-12-01T00:00:00.000Z",
      closesAt: "2026-12-20T00:00:00.000Z",
      videoAllowed: false,
      questions: [{ prompt: "Why this show?", required: true }],
    });
    const questionId = published?.questions[0]?.id ?? "";
    await expect(
      auditions.apply(applicant, published?.id ?? "", {
        answers: [],
        videoPathname: auditionVideoPath("tenant_school_a", "license_a", "apply_1"),
      }),
    ).rejects.toThrow("This audition does not accept video");
    expect(db.applications).toHaveLength(0);
    await expect(auditions.apply(applicant, published?.id ?? "", { answers: [] })).rejects.toThrow(ValidationError);
    const applied = await auditions.apply(applicant, published?.id ?? "", {
      applicationId: "apply_1",
      answers: [{ questionId, body: "I know the harbor." }],
    });
    await auditions.addNote(staff, applied?.id ?? "", "Keep her on the list");
    const hidden = await auditions.readApplication(applicant, applied?.id ?? "");
    expect(JSON.stringify(hidden)).not.toContain("Keep her on the list");
    expect(hidden && "notes" in hidden).toBe(false);
    const visible = await auditions.readApplication(staff, applied?.id ?? "");
    expect(JSON.stringify(visible)).toContain("Keep her on the list");
    expect(visible && "profile" in visible && visible.profile.vocalRange).toBe("Mezzo");
    await expect(auditions.readApplication(outsider, applied?.id ?? "")).resolves.toBeNull();

    const opening = await auditions.createCast(staff, "license_a", { name: "Opening cast" });
    const alternate = await auditions.createCast(staff, "license_a", { name: "Alternate cast" });
    await expect(auditions.place(staff, opening?.id ?? "", { userId: "user_youth", characterId: "char_marina", understudy: false })).rejects.toThrow(
      "A guardian is required before this person can join the cast",
    );
    expect(db.placements).toHaveLength(0);
    await expect(auditions.place(staff, opening?.id ?? "", { userId: "user_adult", characterId: "char_other", understudy: false })).rejects.toThrow(
      "That character is not in this production",
    );
    await auditions.place(staff, opening?.id ?? "", { userId: "user_adult", characterId: "char_marina", understudy: false });
    await auditions.place(staff, alternate?.id ?? "", { userId: "user_adult", characterId: "char_theo", understudy: true });
    expect(db.placements).toHaveLength(2);
    expect(db.assignments).toEqual(["user_adult", "user_adult"]);
  });
});
