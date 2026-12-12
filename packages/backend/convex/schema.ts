import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

import {
  accountType,
  adoptionStatus,
  animalSex,
  animalSize,
  animalStatus,
  caseContactKind,
  caseStatus,
  caseUpdateKind,
  commitmentKind,
  commitmentStatus,
  condition,
  contentReportStatus,
  eventKind,
  geoPoint,
  locale,
  notificationCategory,
  orgKind,
  orgMemberStatus,
  orgRole,
  pledgeStatus,
  postCategory,
  postKind,
  postVisibility,
  reactionKind,
  species,
  targetType,
  urgency,
} from "./lib/validators";

export default defineSchema({
  users: defineTable({
    name: v.optional(v.string()),
    email: v.optional(v.string()),
    image: v.optional(v.string()),
    handle: v.optional(v.string()),
    bio: v.optional(v.string()),
    locale: v.optional(locale),
    homeCityId: v.optional(v.id("cities")),
    homeAreaId: v.optional(v.id("areas")),
    phone: v.optional(v.string()),
    backupPhone: v.optional(v.string()),
    phoneVerifiedAt: v.optional(v.number()),
    accountType: v.optional(accountType),
    notificationsPromptedAt: v.optional(v.number()),
    carePoints: v.optional(v.number()),
    role: v.optional(
      v.union(v.literal("member"), v.literal("moderator"), v.literal("admin")),
    ),
    onboardedAt: v.optional(v.number()),
  })
    .index("by_handle", ["handle"])
    .index("by_email", ["email"])
    .index("by_homeCity", ["homeCityId"])
    .index("by_homeArea", ["homeAreaId"])
    .index("by_phone", ["phone"]),

  cities: defineTable({
    name: v.string(),
    state: v.string(),
    center: geoPoint,
    bounds: v.object({ ne: geoPoint, sw: geoPoint }),
    ward: v.optional(v.string()),
  }).index("by_name", ["name"]),

  areas: defineTable({
    name: v.string(),
    slug: v.string(),
    cityId: v.id("cities"),
    center: geoPoint,
    radiusKm: v.number(),
    active: v.boolean(),
    createdBy: v.optional(v.id("users")),
  })
    .index("by_slug", ["slug"])
    .index("by_city", ["cityId"]),

  counters: defineTable({
    name: v.string(),
    value: v.number(),
  }).index("by_name", ["name"]),

  phoneVerifications: defineTable({
    userId: v.id("users"),
    phone: v.string(),
    codeHash: v.string(),
    expiresAt: v.number(),
    attempts: v.number(),
    consumedAt: v.optional(v.number()),
  })
    .index("by_user", ["userId"])
    .index("by_phone", ["phone"]),

  organizations: defineTable({
    name: v.string(),
    slug: v.string(),
    kind: orgKind,
    about: v.string(),
    logoId: v.optional(v.id("_storage")),
    contact: v.string(),
    website: v.optional(v.string()),
    cityIds: v.array(v.id("cities")),
    areaIds: v.optional(v.array(v.id("areas"))),
    address: v.optional(v.string()),
    geo: v.optional(geoPoint),
    verifiedAt: v.optional(v.number()),
    createdBy: v.id("users"),
  })
    .index("by_slug", ["slug"])
    .index("by_verifiedAt", ["verifiedAt"]),

  orgMembers: defineTable({
    orgId: v.id("organizations"),
    userId: v.id("users"),
    role: orgRole,
    status: orgMemberStatus,
  })
    .index("by_org", ["orgId"])
    .index("by_user", ["userId"])
    .index("by_org_and_user", ["orgId", "userId"]),

  cases: defineTable({
    title: v.string(),
    description: v.string(),
    species,
    condition,
    urgency,
    photoIds: v.array(v.id("_storage")),
    geo: geoPoint,
    geoFuzzed: geoPoint,
    geoSource: v.optional(v.union(v.literal("gps"), v.literal("manual"))),
    address: v.string(),
    cityId: v.optional(v.id("cities")),
    areaId: v.optional(v.id("areas")),
    landmark: v.optional(v.string()),
    reporterId: v.id("users"),
    anonymous: v.boolean(),
    caseCode: v.string(),
    status: caseStatus,
    customStatus: v.optional(v.string()),
    lastActivityAt: v.optional(v.number()),
    assignedOrgId: v.optional(v.id("organizations")),
    assignedUserId: v.optional(v.id("users")),
    animalId: v.optional(v.id("animals")),
    duplicateOf: v.optional(v.id("cases")),
    closedAt: v.optional(v.number()),
  })
    .index("by_status_and_urgency", ["status", "urgency"])
    .index("by_reporter", ["reporterId"])
    .index("by_city_and_status", ["cityId", "status"])
    .index("by_assignedOrg", ["assignedOrgId"])
    .index("by_caseCode", ["caseCode"])
    .index("by_area_and_status", ["areaId", "status"]),

  caseContacts: defineTable({
    caseId: v.id("cases"),
    kind: caseContactKind,
    userId: v.optional(v.id("users")),
    name: v.string(),
    phone: v.string(),
    backupPhone: v.optional(v.string()),
    label: v.optional(v.string()),
    notifyOnUpdate: v.boolean(),
    addedBy: v.id("users"),
  })
    .index("by_case", ["caseId"])
    .index("by_user", ["userId"]),

  caseUpdates: defineTable({
    caseId: v.id("cases"),
    authorId: v.id("users"),
    kind: caseUpdateKind,
    body: v.optional(v.string()),
    photoIds: v.optional(v.array(v.id("_storage"))),
    statusFrom: v.optional(caseStatus),
    statusTo: v.optional(caseStatus),
  }).index("by_case", ["caseId"]),

  caseCommitments: defineTable({
    caseId: v.id("cases"),
    userId: v.id("users"),
    kind: commitmentKind,
    note: v.optional(v.string()),
    status: commitmentStatus,
  })
    .index("by_case", ["caseId"])
    .index("by_user", ["userId"])
    .index("by_case_and_user", ["caseId", "userId"]),

  caseBookmarks: defineTable({
    caseId: v.id("cases"),
    userId: v.id("users"),
  })
    .index("by_user", ["userId"])
    .index("by_case", ["caseId"])
    .index("by_case_and_user", ["caseId", "userId"]),

  pledges: defineTable({
    caseId: v.id("cases"),
    userId: v.id("users"),
    amountMinor: v.number(),
    currency: v.literal("INR"),
    status: pledgeStatus,
    note: v.optional(v.string()),
    paymentRef: v.optional(v.string()),
  })
    .index("by_case", ["caseId"])
    .index("by_user", ["userId"])
    .index("by_case_and_user", ["caseId", "userId"]),

  events: defineTable({
    title: v.string(),
    description: v.string(),
    kind: eventKind,
    orgId: v.optional(v.id("organizations")),
    authorId: v.id("users"),
    areaId: v.optional(v.id("areas")),
    cityId: v.optional(v.id("cities")),
    venue: v.string(),
    geo: v.optional(geoPoint),
    startsAt: v.number(),
    endsAt: v.optional(v.number()),
    photoIds: v.optional(v.array(v.id("_storage"))),
    publishedAt: v.optional(v.number()),
  })
    .index("by_area_and_startsAt", ["areaId", "startsAt"])
    .index("by_city_and_startsAt", ["cityId", "startsAt"])
    .index("by_org", ["orgId"]),

  animals: defineTable({
    name: v.optional(v.string()),
    species,
    breed: v.optional(v.string()),
    sex: animalSex,
    approxAgeMonths: v.optional(v.number()),
    size: animalSize,
    photos: v.array(v.id("_storage")),
    description: v.string(),
    sterilized: v.optional(v.boolean()),
    vaccinated: v.optional(v.boolean()),
    medicalNotes: v.optional(v.string()),
    status: animalStatus,
    guardianUserId: v.optional(v.id("users")),
    guardianOrgId: v.optional(v.id("organizations")),
    originCaseId: v.optional(v.id("cases")),
  })
    .index("by_status", ["status"])
    .index("by_guardianOrg", ["guardianOrgId"])
    .index("by_guardianUser", ["guardianUserId"]),

  adoptions: defineTable({
    animalId: v.id("animals"),
    applicantId: v.id("users"),
    orgId: v.optional(v.id("organizations")),
    status: adoptionStatus,
    answers: v.record(v.string(), v.string()),
    decidedBy: v.optional(v.id("users")),
    decidedAt: v.optional(v.number()),
  })
    .index("by_animal", ["animalId"])
    .index("by_applicant", ["applicantId"])
    .index("by_org_and_status", ["orgId", "status"]),

  tips: defineTable({
    title: v.string(),
    slug: v.string(),
    species,
    category: v.string(),
    bodyMd: v.string(),
    coverId: v.optional(v.id("_storage")),
    authorId: v.id("users"),
    orgId: v.optional(v.id("organizations")),
    vetReviewedAt: v.optional(v.number()),
    locale,
    publishedAt: v.optional(v.number()),
  })
    .index("by_slug", ["slug"])
    .index("by_species_and_category", ["species", "category"])
    .searchIndex("search_body", { searchField: "bodyMd", filterFields: ["species", "locale"] }),

  posts: defineTable({
    authorId: v.id("users"),
    orgId: v.optional(v.id("organizations")),
    kind: postKind,
    category: v.optional(postCategory),
    body: v.string(),
    photoIds: v.optional(v.array(v.id("_storage"))),
    caseId: v.optional(v.id("cases")),
    animalId: v.optional(v.id("animals")),
    cityId: v.optional(v.id("cities")),
    areaId: v.optional(v.id("areas")),
    likeCount: v.optional(v.number()),
    commentCount: v.optional(v.number()),
    visibility: postVisibility,
  })
    .index("by_author", ["authorId"])
    .index("by_org", ["orgId"])
    .index("by_city", ["cityId"])
    .index("by_area", ["areaId"]),

  comments: defineTable({
    targetType,
    targetId: v.string(),
    authorId: v.id("users"),
    body: v.string(),
    likeCount: v.optional(v.number()),
    parentId: v.optional(v.id("comments")),
  })
    .index("by_target", ["targetType", "targetId"])
    .index("by_author", ["authorId"]),

  reactions: defineTable({
    userId: v.id("users"),
    targetType,
    targetId: v.string(),
    kind: reactionKind,
  })
    .index("by_target", ["targetType", "targetId"])
    .index("by_user_and_target", ["userId", "targetType", "targetId"]),

  follows: defineTable({
    followerId: v.id("users"),
    targetType,
    targetId: v.string(),
  })
    .index("by_follower", ["followerId"])
    .index("by_target", ["targetType", "targetId"]),

  alertSubscriptions: defineTable({
    userId: v.id("users"),
    areaId: v.optional(v.id("areas")),
    center: geoPoint,
    radiusKm: v.number(),
    species: v.optional(v.array(species)),
    minUrgency: urgency,
    channels: v.object({ push: v.boolean(), email: v.boolean() }),
    active: v.boolean(),
  }).index("by_user", ["userId"]),

  pushTokens: defineTable({
    userId: v.id("users"),
    token: v.string(),
    platform: v.union(v.literal("ios"), v.literal("android")),
    lastSeenAt: v.number(),
  })
    .index("by_user", ["userId"])
    .index("by_token", ["token"]),

  notifications: defineTable({
    userId: v.id("users"),
    category: notificationCategory,
    kind: v.string(),
    title: v.string(),
    body: v.string(),
    caseId: v.optional(v.id("cases")),
    actorId: v.optional(v.id("users")),
    photoId: v.optional(v.id("_storage")),
    link: v.optional(v.string()),
    readAt: v.optional(v.number()),
  })
    .index("by_user", ["userId"])
    .index("by_user_and_readAt", ["userId", "readAt"])
    .index("by_user_and_category", ["userId", "category"]),

  contentReports: defineTable({
    targetType,
    targetId: v.string(),
    reporterId: v.id("users"),
    reason: v.string(),
    detail: v.optional(v.string()),
    status: contentReportStatus,
    handledBy: v.optional(v.id("users")),
  })
    .index("by_status", ["status"])
    .index("by_target", ["targetType", "targetId"]),

  moderationActions: defineTable({
    actorId: v.id("users"),
    action: v.string(),
    targetType,
    targetId: v.string(),
    note: v.optional(v.string()),
  }).index("by_target", ["targetType", "targetId"]),
});
