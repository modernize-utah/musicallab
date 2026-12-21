/**
 * React Query keys. Every key starts with a distinct word so prefix invalidation never reaches
 * an unrelated query.
 */
export const queryKeys = {
  brand: ["brand"] as const,
  tenantNotes: ["tenant-notes"] as const,
  platformMe: ["platform-me"] as const,
  profile: ["profile"] as const,
  performer: ["performer-profile"] as const,
  profileMedia: ["profile-media"] as const,
  skills: ["skills"] as const,
  communities: ["communities"] as const,
  notices: ["notices"] as const,
  chatOptIn: ["chat-opt-in"] as const,
  paymentsConfig: ["payments-config"] as const,
  paymentStatus: (purpose: string, localId: string) => ["payment-status", purpose, localId] as const,
  staffPeople: ["staff-people"] as const,

  pitches: {
    mine: ["pitches"] as const,
    detail: (pitchId: string) => ["pitch", pitchId] as const,
    standing: (pitchId: string) => ["pitch-standing", pitchId] as const,
    staffQueue: ["staff-pitches"] as const,
    staffDetail: (pitchId: string) => ["staff-pitch", pitchId] as const,
  },

  labProjects: {
    list: ["lab-projects"] as const,
    detail: (projectId: string) => ["lab-project", projectId] as const,
    script: (projectId: string) => ["script", projectId] as const,
    songs: (projectId: string) => ["songs", projectId] as const,
    songRevisions: (projectId: string, songId: string) => ["song-revisions", projectId, songId] as const,
    sceneRevisions: (projectId: string, sceneId: string) => ["scene-revisions", projectId, sceneId] as const,
    credits: (projectId: string) => ["credits", projectId] as const,
    collection: (collection: string, projectId: string) => [collection, projectId] as const,
    notes: (projectId: string, targetType: string, targetId: string) =>
      ["lab-notes", projectId, targetType, targetId] as const,
    assets: (projectId: string) => ["assets", projectId] as const,
    versions: (projectId: string) => ["versions", projectId] as const,
    version: (projectId: string, versionId: string) => ["version", projectId, versionId] as const,
    plan: (projectId: string) => ["lab-plan", projectId] as const,
    campaign: (projectId: string) => ["lab-campaign", projectId] as const,
    demo: (projectId: string) => ["demo-package", projectId] as const,
    vetting: (projectId: string) => ["vetting", projectId] as const,
    beta: (projectId: string) => ["beta-package", projectId] as const,
    terms: (projectId: string) => ["lab-terms", projectId] as const,
    polish: (projectId: string) => ["polish", projectId] as const,
  },

  productions: {
    list: ["productions"] as const,
    script: (licenseId: string) => ["production-script", licenseId] as const,
    people: (licenseId: string) => ["production-people", licenseId] as const,
    casts: (licenseId: string) => ["casts", licenseId] as const,
    schedule: (licenseId: string) => ["schedule", licenseId] as const,
    channels: (licenseId: string) => ["channels", licenseId] as const,
    messages: (channelId: string) => ["messages", channelId] as const,
    program: (licenseId: string) => ["program", licenseId] as const,
    feedback: (licenseId: string) => ["feedback", licenseId] as const,
    audition: (auditionId: string) => ["audition", auditionId] as const,
    auditionApplications: (auditionId: string) => ["audition-applications", auditionId] as const,
    application: (applicationId: string) => ["application", applicationId] as const,
    offers: (licenseId: string) => ["ticket-offers", licenseId] as const,
    charts: (licenseId: string) => ["ticket-charts", licenseId] as const,
    leaderboard: (licenseId: string) => ["ticket-leaderboard", licenseId] as const,
    quote: (licenseId: string) => ["ticket-quote", licenseId] as const,
  },
};
