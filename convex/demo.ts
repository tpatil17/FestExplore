import { v } from "convex/values";

import type { Id } from "./_generated/dataModel";
import { mutation, query } from "./_generated/server";
import {
  DEMO_FESTIVAL_SLUG,
  DEMO_GROUP_SLUG,
  anchors,
  festivalSets,
  members,
  preferences,
  stages,
  walkingEdges,
} from "./demoSeed";

const planType = v.union(v.literal("together"), v.literal("split"));
const planStatus = v.union(v.literal("proposed"), v.literal("accepted"), v.literal("completed"), v.literal("cancelled"));
const rendezvousStatus = v.union(v.literal("proposed"), v.literal("confirmed"), v.literal("at_risk"), v.literal("completed"), v.literal("cancelled"));

const groupValidator = v.object({
  _id: v.id("groups"),
  _creationTime: v.number(),
  festivalId: v.id("festivals"),
  slug: v.string(),
  name: v.string(),
  currentPlanId: v.optional(v.id("plans")),
});

const memberValidator = v.object({
  _id: v.id("groupMembers"),
  _creationTime: v.number(),
  groupId: v.id("groups"),
  memberKey: v.string(),
  name: v.string(),
  initials: v.string(),
  color: v.union(v.literal("amber"), v.literal("violet"), v.literal("cyan")),
  status: v.string(),
});

const planValidator = v.object({
  _id: v.id("plans"),
  _creationTime: v.number(),
  groupId: v.id("groups"),
  type: planType,
  status: planStatus,
  version: v.number(),
  title: v.string(),
  summary: v.string(),
  acceptedAt: v.optional(v.number()),
  acceptedByMemberIds: v.array(v.id("groupMembers")),
});

const squadValidator = v.object({
  _id: v.id("squads"),
  _creationTime: v.number(),
  groupId: v.id("groups"),
  planId: v.id("plans"),
  kind: v.union(v.literal("home"), v.literal("temporary")),
  label: v.string(),
  status: v.union(v.literal("active"), v.literal("paused"), v.literal("ended")),
  endsAt: v.optional(v.string()),
  memberIds: v.array(v.id("groupMembers")),
});

const rendezvousValidator = v.object({
  _id: v.id("rendezvousPlans"),
  _creationTime: v.number(),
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
  anchorName: v.string(),
  anchorX: v.number(),
  anchorY: v.number(),
  nextArtist: v.string(),
});

const preferenceValidator = v.object({
  _id: v.id("preferences"),
  _creationTime: v.number(),
  groupId: v.id("groups"),
  memberId: v.id("groupMembers"),
  setId: v.id("sets"),
  level: v.union(v.literal("must"), v.literal("interested"), v.literal("skip")),
  setExternalKey: v.string(),
});

export const getDemoState = query({
  args: { groupSlug: v.string() },
  returns: v.union(
    v.null(),
    v.object({
      group: groupValidator,
      members: v.array(memberValidator),
      plans: v.array(planValidator),
      currentPlan: v.union(v.null(), planValidator),
      preferences: v.array(preferenceValidator),
      squads: v.array(squadValidator),
      rendezvous: v.union(v.null(), rendezvousValidator),
    }),
  ),
  handler: async (ctx, args) => {
    const group = await ctx.db
      .query("groups")
      .withIndex("by_slug", (q) => q.eq("slug", args.groupSlug))
      .unique();
    if (!group) return null;

    const [groupMembers, plans, preferenceDocuments, scheduledSets, squads] = await Promise.all([
      ctx.db.query("groupMembers").withIndex("by_group", (q) => q.eq("groupId", group._id)).take(20),
      ctx.db.query("plans").withIndex("by_group", (q) => q.eq("groupId", group._id)).take(10),
      ctx.db.query("preferences").withIndex("by_group", (q) => q.eq("groupId", group._id)).take(100),
      ctx.db.query("sets").withIndex("by_festival", (q) => q.eq("festivalId", group.festivalId)).take(200),
      ctx.db.query("squads").withIndex("by_group", (q) => q.eq("groupId", group._id)).take(10),
    ]);

    groupMembers.sort((left, right) => left.name.localeCompare(right.name));
    plans.sort((left, right) => left.type.localeCompare(right.type));

    const currentPlan = group.currentPlanId
      ? (plans.find((plan) => plan._id === group.currentPlanId) ?? null)
      : (plans.find((plan) => plan.type === "split") ?? null);

    const squadsWithMembers = await Promise.all(
      squads.map(async (squad) => {
        const memberships = await ctx.db
          .query("squadMembers")
          .withIndex("by_squad", (q) => q.eq("squadId", squad._id))
          .take(20);
        return { ...squad, memberIds: memberships.map((membership) => membership.memberId) };
      }),
    );

    const setExternalKeyById = new Map(scheduledSets.map((festivalSet) => [festivalSet._id, festivalSet.externalKey]));
    const preferencesWithSetKeys = preferenceDocuments.map((preference) => {
      const setExternalKey = setExternalKeyById.get(preference.setId);
      if (!setExternalKey) throw new Error("A saved preference references an unknown festival set.");
      return { ...preference, setExternalKey };
    });

    const rendezvous = await (async () => {
      if (!currentPlan) return null;
      const record = await ctx.db
        .query("rendezvousPlans")
        .withIndex("by_plan", (q) => q.eq("planId", currentPlan._id))
        .first();
      if (!record) return null;
      const [anchor, nextSet] = await Promise.all([
        ctx.db.get(record.anchorId),
        ctx.db.get(record.nextSetId),
      ]);
      if (!anchor || !nextSet) return null;
      return {
        ...record,
        anchorName: anchor.name,
        anchorX: anchor.x,
        anchorY: anchor.y,
        nextArtist: nextSet.artist,
      };
    })();

    return {
      group,
      members: groupMembers,
      plans,
      currentPlan,
      preferences: preferencesWithSetKeys,
      squads: squadsWithMembers,
      rendezvous,
    };
  },
});

export const seedDemo = mutation({
  args: {},
  returns: v.object({
    groupId: v.id("groups"),
    festivalId: v.id("festivals"),
    created: v.boolean(),
  }),
  handler: async (ctx) => {
    const existingGroup = await ctx.db
      .query("groups")
      .withIndex("by_slug", (q) => q.eq("slug", DEMO_GROUP_SLUG))
      .unique();
    if (existingGroup) {
      return { groupId: existingGroup._id, festivalId: existingGroup.festivalId, created: false };
    }

    const festivalId = await ctx.db.insert("festivals", {
      slug: DEMO_FESTIVAL_SLUG,
      name: "Outside Lands 2026",
      day: "Friday · August 7",
      timezone: "America/Los_Angeles",
    });

    const stageIds = new Map<string, Id<"stages">>();
    for (const stage of stages) {
      const stageId = await ctx.db.insert("stages", { festivalId, ...stage });
      stageIds.set(stage.externalKey, stageId);
    }

    const setIds = new Map<string, Id<"sets">>();
    for (const festivalSet of festivalSets) {
      const stageId = stageIds.get(festivalSet.stageKey);
      if (!stageId) throw new Error(`Missing seeded stage ${festivalSet.stageKey}.`);
      const setId = await ctx.db.insert("sets", {
        festivalId,
        externalKey: festivalSet.externalKey,
        artist: festivalSet.artist,
        stageId,
        startsAt: festivalSet.startsAt,
        endsAt: festivalSet.endsAt,
        genres: [...festivalSet.genres],
      });
      setIds.set(festivalSet.externalKey, setId);
    }

    const anchorIds = new Map<string, Id<"anchors">>();
    for (const anchor of anchors) {
      const anchorId = await ctx.db.insert("anchors", { festivalId, ...anchor });
      anchorIds.set(anchor.externalKey, anchorId);
    }

    for (const edge of walkingEdges) {
      await ctx.db.insert("walkingEdges", { festivalId, ...edge });
    }

    const groupId = await ctx.db.insert("groups", {
      festivalId,
      slug: DEMO_GROUP_SLUG,
      name: "Golden Hour Crew",
    });

    const memberIds = new Map<string, Id<"groupMembers">>();
    for (const member of members) {
      const memberId = await ctx.db.insert("groupMembers", { groupId, ...member });
      memberIds.set(member.memberKey, memberId);
    }

    for (const preference of preferences) {
      const memberId = memberIds.get(preference.memberKey);
      const setId = setIds.get(preference.setKey);
      if (!memberId || !setId) throw new Error("Invalid seeded preference reference.");
      await ctx.db.insert("preferences", { groupId, memberId, setId, level: preference.level });
    }

    const togetherPlanId = await ctx.db.insert("plans", {
      groupId,
      type: "together",
      status: "proposed",
      version: 1,
      title: "Stay Together",
      summary: "Keep the full group at Wet Leg, refuel, then head to Charli xcx.",
      acceptedByMemberIds: [],
    });
    const splitPlanId = await ctx.db.insert("plans", {
      groupId,
      type: "split",
      status: "proposed",
      version: 1,
      title: "Split Smartly",
      summary: "Protect every must-see and reconnect at Taste of the Bay.",
      acceptedByMemberIds: [],
    });
    await ctx.db.patch(groupId, { currentPlanId: splitPlanId });

    const alexId = requiredId(memberIds, "alex");
    const samId = requiredId(memberIds, "sam");
    const chrisId = requiredId(memberIds, "chris");
    const wetLegId = requiredId(setIds, "wet-leg");
    const subtronicsId = requiredId(setIds, "subtronics");
    const charliId = requiredId(setIds, "charli");
    const foodCourtId = requiredId(anchorIds, "taste-food-court");

    await ctx.db.insert("planItems", {
      planId: togetherPlanId,
      setId: wetLegId,
      memberIds: [alexId, samId, chrisId],
      startsAt: "16:20",
      endsAt: "17:05",
      label: "Wet Leg · all together",
    });
    await ctx.db.insert("planItems", {
      planId: splitPlanId,
      setId: subtronicsId,
      memberIds: [alexId],
      startsAt: "16:15",
      endsAt: "17:00",
      label: "Alex → Subtronics",
    });
    await ctx.db.insert("planItems", {
      planId: splitPlanId,
      setId: wetLegId,
      memberIds: [samId, chrisId],
      startsAt: "16:20",
      endsAt: "17:05",
      label: "Sam + Chris → Wet Leg",
    });
    await ctx.db.insert("planItems", {
      planId: splitPlanId,
      anchorId: foodCourtId,
      memberIds: [alexId, samId, chrisId],
      startsAt: "17:10",
      endsAt: "17:35",
      label: "Taste of the Bay rendezvous",
    });

    const alexSquadId = await ctx.db.insert("squads", {
      groupId,
      planId: splitPlanId,
      kind: "temporary",
      label: "Twin Peaks path",
      status: "active",
      endsAt: "17:10",
    });
    const indieSquadId = await ctx.db.insert("squads", {
      groupId,
      planId: splitPlanId,
      kind: "temporary",
      label: "Lands End path",
      status: "active",
      endsAt: "17:10",
    });
    const now = Date.now();
    await ctx.db.insert("squadMembers", { groupId, squadId: alexSquadId, memberId: alexId, joinedAt: now });
    await ctx.db.insert("squadMembers", { groupId, squadId: indieSquadId, memberId: samId, joinedAt: now });
    await ctx.db.insert("squadMembers", { groupId, squadId: indieSquadId, memberId: chrisId, joinedAt: now });

    await ctx.db.insert("rendezvousPlans", {
      groupId,
      planId: togetherPlanId,
      anchorId: foodCourtId,
      nextSetId: charliId,
      startsAt: "17:10",
      expiresAt: "17:35",
      status: "proposed",
      bufferMinutes: 31,
      walkingMinutes: [
        { memberId: alexId, minutes: 4 },
        { memberId: samId, minutes: 4 },
        { memberId: chrisId, minutes: 4 },
      ],
      lateMemberIds: [],
      updatedAt: now,
    });

    await ctx.db.insert("rendezvousPlans", {
      groupId,
      planId: splitPlanId,
      anchorId: foodCourtId,
      nextSetId: charliId,
      startsAt: "17:10",
      expiresAt: "17:35",
      status: "proposed",
      bufferMinutes: 31,
      walkingMinutes: [
        { memberId: alexId, minutes: 3 },
        { memberId: samId, minutes: 4 },
        { memberId: chrisId, minutes: 4 },
      ],
      lateMemberIds: [],
      updatedAt: now,
    });

    return { groupId, festivalId, created: true };
  },
});

export const setPreference = mutation({
  args: {
    groupId: v.id("groups"),
    memberId: v.id("groupMembers"),
    setExternalKey: v.string(),
    level: v.union(v.literal("must"), v.literal("interested"), v.literal("skip")),
  },
  returns: v.object({
    preferenceId: v.id("preferences"),
    level: v.union(v.literal("must"), v.literal("interested"), v.literal("skip")),
  }),
  handler: async (ctx, args) => {
    const [group, member] = await Promise.all([ctx.db.get(args.groupId), ctx.db.get(args.memberId)]);
    if (!group || !member) throw new Error("Group or member not found.");
    if (member.groupId !== group._id) throw new Error("Member must belong to the group.");

    const festivalSet = await ctx.db
      .query("sets")
      .withIndex("by_festival_and_external_key", (q) =>
        q.eq("festivalId", group.festivalId).eq("externalKey", args.setExternalKey),
      )
      .unique();
    if (!festivalSet) throw new Error("Festival set not found.");

    const existingPreference = await ctx.db
      .query("preferences")
      .withIndex("by_group_and_member_and_set", (q) =>
        q.eq("groupId", group._id).eq("memberId", member._id).eq("setId", festivalSet._id),
      )
      .unique();

    if (existingPreference) {
      await ctx.db.patch(existingPreference._id, { level: args.level });
      return { preferenceId: existingPreference._id, level: args.level };
    }

    const preferenceId = await ctx.db.insert("preferences", {
      groupId: group._id,
      memberId: member._id,
      setId: festivalSet._id,
      level: args.level,
    });
    return { preferenceId, level: args.level };
  },
});

export const acceptPlan = mutation({
  args: {
    groupId: v.id("groups"),
    planId: v.id("plans"),
    memberId: v.id("groupMembers"),
  },
  returns: v.object({
    planId: v.id("plans"),
    status: planStatus,
    acceptedByMemberIds: v.array(v.id("groupMembers")),
  }),
  handler: async (ctx, args) => {
    const [group, plan, member] = await Promise.all([
      ctx.db.get(args.groupId),
      ctx.db.get(args.planId),
      ctx.db.get(args.memberId),
    ]);
    if (!group || !plan || !member) throw new Error("Group, plan, or member not found.");
    if (plan.groupId !== group._id || member.groupId !== group._id) throw new Error("Plan and member must belong to the group.");

    const acceptedByMemberIds = plan.acceptedByMemberIds.includes(member._id)
      ? plan.acceptedByMemberIds
      : [...plan.acceptedByMemberIds, member._id];
    const now = Date.now();
    await ctx.db.patch(plan._id, { status: "accepted", acceptedAt: now, acceptedByMemberIds });
    await ctx.db.patch(group._id, { currentPlanId: plan._id });

    const rendezvous = await ctx.db
      .query("rendezvousPlans")
      .withIndex("by_plan", (q) => q.eq("planId", plan._id))
      .first();
    if (rendezvous && rendezvous.status === "proposed") {
      await ctx.db.patch(rendezvous._id, { status: "confirmed", updatedAt: now });
    }

    return { planId: plan._id, status: "accepted" as const, acceptedByMemberIds };
  },
});

export const reportLate = mutation({
  args: {
    groupId: v.id("groups"),
    memberId: v.id("groupMembers"),
  },
  returns: v.object({
    rendezvousId: v.id("rendezvousPlans"),
    status: rendezvousStatus,
    lateMemberIds: v.array(v.id("groupMembers")),
  }),
  handler: async (ctx, args) => {
    const [group, member] = await Promise.all([ctx.db.get(args.groupId), ctx.db.get(args.memberId)]);
    if (!group || !member) throw new Error("Group or member not found.");
    if (member.groupId !== group._id) throw new Error("Member must belong to the group.");
    const currentPlanId = group.currentPlanId;
    if (!currentPlanId) throw new Error("The group has no active plan.");

    const rendezvous = await ctx.db
      .query("rendezvousPlans")
      .withIndex("by_plan", (q) => q.eq("planId", currentPlanId))
      .first();
    if (!rendezvous) throw new Error("The active plan has no rendezvous.");

    const lateMemberIds = rendezvous.lateMemberIds.includes(member._id)
      ? rendezvous.lateMemberIds
      : [...rendezvous.lateMemberIds, member._id];
    await Promise.all([
      ctx.db.patch(rendezvous._id, { status: "at_risk", lateMemberIds, updatedAt: Date.now() }),
      ctx.db.patch(member._id, { status: "Running late" }),
    ]);

    return { rendezvousId: rendezvous._id, status: "at_risk" as const, lateMemberIds };
  },
});

function requiredId<TableName extends "stages" | "sets" | "anchors" | "groupMembers">(
  ids: Map<string, Id<TableName>>,
  key: string,
): Id<TableName> {
  const id = ids.get(key);
  if (!id) throw new Error(`Missing seeded id for ${key}.`);
  return id;
}
