import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

const planType = v.union(v.literal("together"), v.literal("split"));
const planStatus = v.union(v.literal("proposed"), v.literal("accepted"), v.literal("completed"), v.literal("cancelled"));
const squadStatus = v.union(v.literal("active"), v.literal("paused"), v.literal("ended"));
const rendezvousStatus = v.union(v.literal("proposed"), v.literal("confirmed"), v.literal("at_risk"), v.literal("completed"), v.literal("cancelled"));
const locationSource = v.union(v.literal("simulation"), v.literal("browser"));
const movementStatus = v.union(v.literal("on_track"), v.literal("late"), v.literal("moving_away"), v.literal("arrived"));
const intentPromptStatus = v.union(v.literal("pending"), v.literal("resolved"), v.literal("dismissed"));
const memberIntent = v.union(v.literal("still_coming"), v.literal("need_ten_minutes"), v.literal("meet_at_next_set"));

export default defineSchema({
  festivals: defineTable({
    slug: v.string(),
    name: v.string(),
    day: v.string(),
    timezone: v.string(),
  }).index("by_slug", ["slug"]),

  stages: defineTable({
    festivalId: v.id("festivals"),
    externalKey: v.string(),
    name: v.string(),
    x: v.number(),
    y: v.number(),
  })
    .index("by_festival", ["festivalId"])
    .index("by_festival_and_external_key", ["festivalId", "externalKey"]),

  sets: defineTable({
    festivalId: v.id("festivals"),
    externalKey: v.string(),
    artist: v.string(),
    stageId: v.id("stages"),
    startsAt: v.string(),
    endsAt: v.string(),
    genres: v.array(v.string()),
  })
    .index("by_festival", ["festivalId"])
    .index("by_festival_and_external_key", ["festivalId", "externalKey"]),

  anchors: defineTable({
    festivalId: v.id("festivals"),
    externalKey: v.string(),
    name: v.string(),
    kind: v.union(v.literal("food"), v.literal("water"), v.literal("restroom"), v.literal("landmark")),
    x: v.number(),
    y: v.number(),
    utilityValue: v.number(),
    visibility: v.number(),
    crowdLevel: v.number(),
  })
    .index("by_festival", ["festivalId"])
    .index("by_festival_and_external_key", ["festivalId", "externalKey"]),

  walkingEdges: defineTable({
    festivalId: v.id("festivals"),
    fromNodeKey: v.string(),
    toNodeKey: v.string(),
    minutes: v.number(),
  }).index("by_festival", ["festivalId"]),

  groups: defineTable({
    festivalId: v.id("festivals"),
    slug: v.string(),
    name: v.string(),
    currentPlanId: v.optional(v.id("plans")),
  })
    .index("by_slug", ["slug"])
    .index("by_festival", ["festivalId"]),

  groupMembers: defineTable({
    groupId: v.id("groups"),
    memberKey: v.string(),
    name: v.string(),
    initials: v.string(),
    color: v.union(v.literal("amber"), v.literal("violet"), v.literal("cyan")),
    status: v.string(),
  })
    .index("by_group", ["groupId"])
    .index("by_group_and_member_key", ["groupId", "memberKey"]),

  preferences: defineTable({
    groupId: v.id("groups"),
    memberId: v.id("groupMembers"),
    setId: v.id("sets"),
    level: v.union(v.literal("must"), v.literal("interested"), v.literal("skip")),
  })
    .index("by_group", ["groupId"])
    .index("by_group_and_member", ["groupId", "memberId"])
    .index("by_group_and_member_and_set", ["groupId", "memberId", "setId"]),

  plans: defineTable({
    groupId: v.id("groups"),
    type: planType,
    status: planStatus,
    version: v.number(),
    title: v.string(),
    summary: v.string(),
    acceptedAt: v.optional(v.number()),
    acceptedByMemberIds: v.array(v.id("groupMembers")),
  })
    .index("by_group", ["groupId"])
    .index("by_group_and_type", ["groupId", "type"]),

  planItems: defineTable({
    planId: v.id("plans"),
    setId: v.optional(v.id("sets")),
    anchorId: v.optional(v.id("anchors")),
    memberIds: v.array(v.id("groupMembers")),
    startsAt: v.string(),
    endsAt: v.string(),
    label: v.string(),
  }).index("by_plan", ["planId"]),

  squads: defineTable({
    groupId: v.id("groups"),
    planId: v.id("plans"),
    kind: v.union(v.literal("home"), v.literal("temporary")),
    label: v.string(),
    status: squadStatus,
    endsAt: v.optional(v.string()),
  })
    .index("by_group", ["groupId"])
    .index("by_plan", ["planId"]),

  squadMembers: defineTable({
    groupId: v.id("groups"),
    squadId: v.id("squads"),
    memberId: v.id("groupMembers"),
    joinedAt: v.number(),
  })
    .index("by_squad", ["squadId"])
    .index("by_group_and_member", ["groupId", "memberId"]),

  rendezvousPlans: defineTable({
    groupId: v.id("groups"),
    planId: v.id("plans"),
    anchorId: v.id("anchors"),
    nextSetId: v.id("sets"),
    startsAt: v.string(),
    expiresAt: v.string(),
    status: rendezvousStatus,
    bufferMinutes: v.number(),
    walkingMinutes: v.array(v.object({ memberId: v.id("groupMembers"), minutes: v.number() })),
    lateMemberIds: v.array(v.id("groupMembers")),
    updatedAt: v.number(),
    recalculatedAt: v.optional(v.number()),
    recalculationReason: v.optional(v.string()),
  })
    .index("by_group", ["groupId"])
    .index("by_plan", ["planId"]),

  memberLocations: defineTable({
    groupId: v.id("groups"),
    memberId: v.id("groupMembers"),
    rendezvousId: v.id("rendezvousPlans"),
    source: locationSource,
    x: v.number(),
    y: v.number(),
    accuracy: v.optional(v.number()),
    festivalMinute: v.number(),
    recordedAt: v.number(),
    distanceToDestination: v.number(),
    previousDistanceToDestination: v.union(v.number(), v.null()),
    etaMinutes: v.number(),
    status: movementStatus,
    isLate: v.boolean(),
    isMovingAway: v.boolean(),
  })
    .index("by_group", ["groupId"])
    .index("by_group_and_member", ["groupId", "memberId"]),

  locationIntentPrompts: defineTable({
    groupId: v.id("groups"),
    memberId: v.id("groupMembers"),
    rendezvousId: v.id("rendezvousPlans"),
    reason: v.union(v.literal("late"), v.literal("moving_away")),
    status: intentPromptStatus,
    prompt: v.string(),
    festivalMinute: v.number(),
    detectedAt: v.number(),
    intent: v.optional(memberIntent),
    respondedAt: v.optional(v.number()),
  })
    .index("by_group", ["groupId"])
    .index("by_group_and_status", ["groupId", "status"])
    .index("by_group_and_member_and_status", ["groupId", "memberId", "status"])
    .index("by_rendezvous_and_status", ["rendezvousId", "status"]),

  externalDataImports: defineTable({
    source: v.literal("jambase"),
    cacheKey: v.string(),
    status: v.union(v.literal("pending"), v.literal("ready"), v.literal("failed")),
    requestedAt: v.number(),
    fetchedAt: v.union(v.number(), v.null()),
    expiresAt: v.union(v.number(), v.null()),
    lastError: v.union(v.string(), v.null()),
    pageCount: v.number(),
    editionCount: v.number(),
    artistCount: v.number(),
    performanceCount: v.number(),
  }).index("by_source_and_cache_key", ["source", "cacheKey"]),

  jambaseFestivalSeries: defineTable({
    source: v.literal("jambase"),
    externalId: v.string(),
    name: v.string(),
    url: v.optional(v.string()),
    imageUrl: v.optional(v.string()),
    importedAt: v.number(),
  })
    .index("by_source", ["source"])
    .index("by_external_id", ["externalId"]),

  jambaseFestivalEditions: defineTable({
    source: v.literal("jambase"),
    seriesId: v.id("jambaseFestivalSeries"),
    seriesExternalId: v.string(),
    externalId: v.string(),
    name: v.string(),
    startDate: v.string(),
    endDate: v.string(),
    year: v.number(),
    eventStatus: v.optional(v.string()),
    url: v.optional(v.string()),
    imageUrl: v.optional(v.string()),
    venueName: v.optional(v.string()),
    city: v.optional(v.string()),
    region: v.optional(v.string()),
    country: v.optional(v.string()),
    importedAt: v.number(),
  })
    .index("by_external_id", ["externalId"])
    .index("by_series_external_id_and_start_date", ["seriesExternalId", "startDate"]),

  jambaseArtists: defineTable({
    source: v.literal("jambase"),
    externalId: v.string(),
    name: v.string(),
    normalizedName: v.string(),
    imageUrl: v.optional(v.string()),
    genres: v.array(v.string()),
    externalIds: v.array(v.object({ source: v.string(), identifier: v.string() })),
    spotifyId: v.optional(v.string()),
    musicBrainzId: v.optional(v.string()),
    importedAt: v.number(),
  })
    .index("by_source", ["source"])
    .index("by_external_id", ["externalId"])
    .index("by_normalized_name", ["normalizedName"]),

  jambaseFestivalPerformances: defineTable({
    source: v.literal("jambase"),
    seriesExternalId: v.string(),
    editionId: v.id("jambaseFestivalEditions"),
    editionExternalId: v.string(),
    artistId: v.id("jambaseArtists"),
    artistExternalId: v.string(),
    performanceDate: v.string(),
    billingRank: v.number(),
    isHeadliner: v.boolean(),
    importedAt: v.number(),
  })
    .index("by_series_external_id", ["seriesExternalId"])
    .index("by_edition_id_and_billing_rank", ["editionId", "billingRank"])
    .index("by_edition_id_and_artist_id", ["editionId", "artistId"])
    .index("by_artist_id", ["artistId"]),
});
