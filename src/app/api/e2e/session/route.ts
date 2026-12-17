import { randomBytes } from "node:crypto";
import { getPrisma } from "@/server/db/client";
import { deleteLabAssetBlob } from "@/server/files/blob-store";
import { withScope } from "@/server/db/scoped";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";

export const instant = false;

type Body = { userId?: string; role?: string };

function devOnly(request: Request): Response | null {
  const secret = process.env.E2E_SESSION_SECRET;
  if (process.env.NODE_ENV === "production" || process.env.VERCEL_ENV || !secret) {
    return new Response(null, { status: 404 });
  }
  if (request.headers.get("x-e2e-secret") !== secret) {
    return new Response(null, { status: 404 });
  }
  if (!process.env.DATABASE_URL) {
    return Response.json({ error: "DATABASE_URL is not set" }, { status: 500 });
  }
  return null;
}

function ids(rows: Array<Record<string, unknown>>) {
  return rows.map((row) => (typeof row.id === "string" ? row.id : "")).filter(Boolean);
}

export async function POST(request: Request) {
  const blocked = devOnly(request);
  if (blocked) return blocked;
  const body = (await request.json()) as Body;
  const userId = body.userId ?? "";
  const role = body.role === "staff" ? "staff" : "member";
  if (!userId.startsWith("user_")) {
    return Response.json({ error: "userId is required" }, { status: 400 });
  }

  const sessionToken = randomBytes(24).toString("hex");
  const prisma = getPrisma();
  await prisma.user.upsert({
    where: { id: userId },
    create: { id: userId, name: "Member", email: `${userId}@example.com` },
    update: {},
  });
  await prisma.session.deleteMany({ where: { userId } });
  // sessions.expires is timestamp without time zone. A one-hour lifetime is read
  // back already expired, and Auth.js then discards the session.
  await prisma.session.create({
    data: {
      id: `session_${userId}`,
      sessionToken,
      userId,
      expires: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    },
  });
  await withScope({ type: "tenant", tenantId: PLATFORM_TENANT_ID }, async (db) => {
    const existing = await db.membership.findFirst({ where: { userId } });
    if (existing) {
      await db.membership.updateMany({ where: { userId }, data: { role } });
      return;
    }
    await db.membership.create({
      data: { id: `member_${userId}`, tenantId: PLATFORM_TENANT_ID, userId, role },
    });
  });
  return Response.json({ sessionToken });
}

export async function DELETE(request: Request) {
  const blocked = devOnly(request);
  if (blocked) return blocked;
  const body = (await request.json()) as Body;
  const userId = body.userId ?? "";
  if (!userId.startsWith("user_")) {
    return Response.json({ error: "userId is required" }, { status: 400 });
  }

  try {
  const assetPaths = await withScope({ type: "tenant", tenantId: PLATFORM_TENANT_ID }, async (db) => {
    await db.labVettingReview.deleteMany({ where: { userId } });
    const pitches = await db.pitch.findMany({ where: { ownerUserId: userId } });
    const pitchIds = ids(pitches);
    const projects = pitchIds.length ? await db.labProject.findMany({ where: { pitchId: { in: pitchIds } } }) : [];
    const projectIds = ids(projects);
    if (projectIds.length) {
      const rounds = await db.labVettingRound.findMany({ where: { projectId: { in: projectIds } } });
      const roundIds = ids(rounds);
      if (roundIds.length) {
        await db.labVettingReview.deleteMany({ where: { roundId: { in: roundIds } } });
        await db.labVettingApproval.deleteMany({ where: { roundId: { in: roundIds } } });
        await db.labVettingRule.deleteMany({ where: { roundId: { in: roundIds } } });
        await db.labVettingRound.deleteMany({ where: { id: { in: roundIds } } });
      }
    }
    const authored = await db.labProjectVersion.findMany({ where: { createdBy: userId } });
    const versionProjects = authored.map((row) => (typeof row.projectId === "string" ? row.projectId : "")).filter(Boolean);
    const versionProjectsIds = [...new Set([...projectIds, ...versionProjects])];
    if (versionProjectsIds.length) {
      const where = { projectId: { in: versionProjectsIds } };
      await db.labSnapSceneCharacter.deleteMany({ where });
      await db.labSnapSceneEnsemble.deleteMany({ where });
      await db.labSnapSceneLocation.deleteMany({ where });
      await db.labSnapSongCharacter.deleteMany({ where });
      await db.labSnapSongEnsemble.deleteMany({ where });
      await db.labSnapContent.deleteMany({ where });
      await db.labSnapSong.deleteMany({ where });
      await db.labSnapScene.deleteMany({ where });
      await db.labSnapAct.deleteMany({ where });
      await db.labSnapCharacter.deleteMany({ where });
      await db.labSnapEnsemble.deleteMany({ where });
      await db.labSnapLocation.deleteMany({ where });
      await db.labSnapCredit.deleteMany({ where });
      await db.labSnapNote.deleteMany({ where });
      await db.labSnapAsset.deleteMany({ where });
      await db.labSceneRevision.deleteMany({ where });
      await db.labSongRevision.deleteMany({ where });
      await db.labProjectVersion.deleteMany({ where: { OR: [{ createdBy: userId }, { projectId: { in: versionProjectsIds } }] } });
    } else {
      await db.labProjectVersion.deleteMany({ where: { createdBy: userId } });
    }
    const assets = await db.labAsset.findMany({
      where: projectIds.length ? { OR: [{ uploadedBy: userId }, { projectId: { in: projectIds } }] } : { uploadedBy: userId },
    });
    await db.labNote.deleteMany({
      where: projectIds.length ? { OR: [{ authorUserId: userId }, { projectId: { in: projectIds } }] } : { authorUserId: userId },
    });
    await db.labAsset.deleteMany({
      where: projectIds.length ? { OR: [{ uploadedBy: userId }, { projectId: { in: projectIds } }] } : { uploadedBy: userId },
    });
    await db.labSkillProfile.deleteMany({ where: { userId } });
    await db.labContribution.deleteMany({ where: { userId } });
    await db.labNeed.deleteMany({ where: { providerUserId: userId } });
    if (projectIds.length) {
      const campaigns = await db.labCampaign.findMany({ where: { projectId: { in: projectIds } } });
      const campaignIds = ids(campaigns);
      if (campaignIds.length) {
        const packages = await db.labPackage.findMany({ where: { campaignId: { in: campaignIds } } });
        const packageIds = ids(packages);
        if (packageIds.length) {
          await db.labPackagePerk.deleteMany({ where: { packageId: { in: packageIds } } });
          await db.labContribution.deleteMany({ where: { packageId: { in: packageIds } } });
        }
        await db.labContribution.deleteMany({ where: { campaignId: { in: campaignIds } } });
        await db.labPackage.deleteMany({ where: { campaignId: { in: campaignIds } } });
        await db.labCampaign.deleteMany({ where: { projectId: { in: projectIds } } });
      }
      await db.labDemoPackage.deleteMany({ where: { projectId: { in: projectIds } } });
      await db.labNeed.deleteMany({ where: { projectId: { in: projectIds } } });
      await db.labMilestone.deleteMany({ where: { projectId: { in: projectIds } } });
      await db.labPlan.deleteMany({ where: { projectId: { in: projectIds } } });
      await db.labContent.deleteMany({ where: { projectId: { in: projectIds } } });
      await db.labSongCharacter.deleteMany({ where: { projectId: { in: projectIds } } });
      await db.labSongEnsemble.deleteMany({ where: { projectId: { in: projectIds } } });
      await db.labSong.deleteMany({ where: { projectId: { in: projectIds } } });
      await db.labSceneCharacter.deleteMany({ where: { projectId: { in: projectIds } } });
      await db.labSceneEnsemble.deleteMany({ where: { projectId: { in: projectIds } } });
      await db.labSceneLocation.deleteMany({ where: { projectId: { in: projectIds } } });
      await db.labScene.deleteMany({ where: { projectId: { in: projectIds } } });
      await db.labAct.deleteMany({ where: { projectId: { in: projectIds } } });
      await db.labCredit.deleteMany({
        where: { OR: [{ userId }, { projectId: { in: projectIds } }] },
      });
      await db.labCharacter.deleteMany({ where: { projectId: { in: projectIds } } });
      await db.labEnsemble.deleteMany({ where: { projectId: { in: projectIds } } });
      await db.labLocation.deleteMany({ where: { projectId: { in: projectIds } } });
      await db.labProjectInvite.deleteMany({ where: { projectId: { in: projectIds } } });
    } else {
      await db.labCredit.deleteMany({ where: { userId } });
    }
    await db.labProjectRole.deleteMany({
      where: projectIds.length ? { OR: [{ userId }, { projectId: { in: projectIds } }] } : { userId },
    });
    if (projectIds.length) {
      await db.labProject.deleteMany({ where: { id: { in: projectIds } } });
    }
    await db.staffDecisionEvent.deleteMany({
      where: pitchIds.length ? { OR: [{ staffUserId: userId }, { pitchId: { in: pitchIds } }] } : { staffUserId: userId },
    });
    await db.staffDecision.deleteMany({
      where: pitchIds.length ? { OR: [{ staffUserId: userId }, { pitchId: { in: pitchIds } }] } : { staffUserId: userId },
    });
    await db.pitchRating.deleteMany({
      where: pitchIds.length ? { OR: [{ userId }, { pitchId: { in: pitchIds } }] } : { userId },
    });
    if (pitchIds.length) {
      await db.pitchMaterial.deleteMany({ where: { pitchId: { in: pitchIds } } });
    }
    await db.pitch.deleteMany({ where: { ownerUserId: userId } });
    await db.membership.deleteMany({ where: { userId } });
    return assets.map((asset) => (typeof asset.pathname === "string" ? asset.pathname : "")).filter(Boolean);
  }, { maxWait: 15_000, timeout: 30_000 });
  for (const pathname of assetPaths) {
    await deleteLabAssetBlob(pathname);
  }
  await withScope({ type: "user", userId }, async (db) => {
    await db.userProfile.deleteMany({ where: { userId } });
  });
  const prisma = getPrisma();
  await prisma.session.deleteMany({ where: { userId } });
  await prisma.user.deleteMany({ where: { id: userId } });
  return new Response(null, { status: 204 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "cleanup failed";
    return Response.json({ error: message }, { status: 500 });
  }
}
