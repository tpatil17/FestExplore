import { v } from "convex/values";

import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx } from "./_generated/server";
import { mutation, query } from "./_generated/server";
import {
  analyzeMovement,
  festivalTimeToMinutes,
  minutesToFestivalTime,
  recommendLiveRendezvous,
} from "../lib/location";

const locationSource = v.union(v.literal("simulation"), v.literal("browser"));
const movementStatus = v.union(v.literal("on_track"), v.literal("late"), v.literal("moving_away"), v.literal("arrived"));
const promptReason = v.union(v.literal("late"), v.literal("moving_away"));
const memberIntent = v.union(v.literal("still_coming"), v.literal("need_ten_minutes"), v.literal("meet_at_next_set"));

const locationValidator = v.object({
  _id: v.id("memberLocations"),
  memberId: v.id("groupMembers"),
  source: locationSource,
  x: v.number(),
  y: v.number(),
  festivalMinute: v.number(),
  recordedAt: v.number(),
  etaMinutes: v.number(),
  status: movementStatus,
  isLate: v.boolean(),
  isMovingAway: v.boolean(),
  distanceToDestination: v.number(),
});

const intentPromptValidator = v.object({
  _id: v.id("locationIntentPrompts"),
  memberId: v.id("groupMembers"),
  rendezvousId: v.id("rendezvousPlans"),
  reason: promptReason,
  prompt: v.string(),
  festivalMinute: v.number(),
  detectedAt: v.number(),
});

const updateResultValidator = v.object({
  locationId: v.id("memberLocations"),
  status: movementStatus,
  isLate: v.boolean(),
  isMovingAway: v.boolean(),
  etaMinutes: v.number(),
  promptId: v.union(v.id("locationIntentPrompts"), v.null()),
});

const recalculateResultValidator = v.union(
  v.object({
    status: v.literal("recommended"),
    rendezvousId: v.id("rendezvousPlans"),
    anchorName: v.string(),
    startsAt: v.string(),
    bufferMinutes: v.number(),
  }),
  v.object({
    status: v.literal("no_feasible_rendezvous"),
    rendezvousId: v.id("rendezvousPlans"),
    message: v.string(),
  }),
);

function assertLocationInput(args: {
  x: number;
  y: number;
  festivalMinute: number;
  accuracy?: number;
}) {
  if (!Number.isFinite(args.x) || !Number.isFinite(args.y) || Math.abs(args.x) > 500 || Math.abs(args.y) > 500) {
    throw new Error("Location coordinates are outside the supported festival map.");
  }
  if (!Number.isInteger(args.festivalMinute) || args.festivalMinute < 0 || args.festivalMinute >= 1440) {
    throw new Error("festivalMinute must be an integer between 0 and 1439.");
  }
  if (args.accuracy !== undefined && (!Number.isFinite(args.accuracy) || args.accuracy < 0)) {
    throw new Error("Location accuracy must be non-negative.");
  }
}

async function requireActiveRendezvous(
  ctx: MutationCtx,
  groupId: Id<"groups">,
  memberId: Id<"groupMembers">,
): Promise<{ group: Doc<"groups">; member: Doc<"groupMembers">; rendezvous: Doc<"rendezvousPlans"> }> {
  const [group, member] = await Promise.all([
    ctx.db.get("groups", groupId),
    ctx.db.get("groupMembers", memberId),
  ]);
  if (!group || !member) throw new Error("Group or member not found.");
  if (member.groupId !== group._id) throw new Error("Member must belong to the group.");
  if (!group.currentPlanId) throw new Error("The group has no active plan.");
  const rendezvous = await ctx.db
    .query("rendezvousPlans")
    .withIndex("by_plan", (q) => q.eq("planId", group.currentPlanId as Id<"plans">))
    .first();
  if (!rendezvous) throw new Error("The active plan has no rendezvous.");
  return { group, member, rendezvous };
}

export const getGroupLocationState = query({
  args: { groupId: v.id("groups") },
  returns: v.object({
    locations: v.array(locationValidator),
    pendingPrompts: v.array(intentPromptValidator),
  }),
  handler: async (ctx, args) => {
    const group = await ctx.db.get("groups", args.groupId);
    if (!group) throw new Error("Group not found.");
    const [locations, prompts] = await Promise.all([
      ctx.db
        .query("memberLocations")
        .withIndex("by_group", (q) => q.eq("groupId", group._id))
        .take(20),
      ctx.db
        .query("locationIntentPrompts")
        .withIndex("by_group_and_status", (q) => q.eq("groupId", group._id).eq("status", "pending"))
        .take(20),
    ]);
    return {
      locations: locations.map((location) => ({
        _id: location._id,
        memberId: location.memberId,
        source: location.source,
        x: location.x,
        y: location.y,
        festivalMinute: location.festivalMinute,
        recordedAt: location.recordedAt,
        etaMinutes: location.etaMinutes,
        status: location.status,
        isLate: location.isLate,
        isMovingAway: location.isMovingAway,
        distanceToDestination: location.distanceToDestination,
      })),
      pendingPrompts: prompts.map((prompt) => ({
        _id: prompt._id,
        memberId: prompt.memberId,
        rendezvousId: prompt.rendezvousId,
        reason: prompt.reason,
        prompt: prompt.prompt,
        festivalMinute: prompt.festivalMinute,
        detectedAt: prompt.detectedAt,
      })),
    };
  },
});

export const updateMemberLocation = mutation({
  args: {
    groupId: v.id("groups"),
    memberId: v.id("groupMembers"),
    source: locationSource,
    x: v.number(),
    y: v.number(),
    festivalMinute: v.number(),
    accuracy: v.optional(v.number()),
  },
  returns: updateResultValidator,
  handler: async (ctx, args) => {
    assertLocationInput(args);
    const { member, rendezvous } = await requireActiveRendezvous(ctx, args.groupId, args.memberId);
    const anchor = await ctx.db.get("anchors", rendezvous.anchorId);
    if (!anchor) throw new Error("Rendezvous anchor not found.");
    const previous = await ctx.db
      .query("memberLocations")
      .withIndex("by_group_and_member", (q) => q.eq("groupId", args.groupId).eq("memberId", args.memberId))
      .unique();

    const accuracyMapUnits = args.accuracy === undefined ? undefined : args.accuracy * (100 / 4800);
    const analysis = analyzeMovement({
      previous: previous
        ? { x: previous.x, y: previous.y, festivalMinute: previous.festivalMinute }
        : null,
      current: {
        x: args.x,
        y: args.y,
        festivalMinute: args.festivalMinute,
        ...(accuracyMapUnits === undefined ? {} : { accuracyMapUnits }),
      },
      destination: { x: anchor.x, y: anchor.y },
      dueAtMinute: festivalTimeToMinutes(rendezvous.startsAt),
    });
    const now = Date.now();
    const locationFields = {
      groupId: args.groupId,
      memberId: args.memberId,
      rendezvousId: rendezvous._id,
      source: args.source,
      x: args.x,
      y: args.y,
      festivalMinute: args.festivalMinute,
      recordedAt: now,
      distanceToDestination: analysis.distanceToDestination,
      previousDistanceToDestination: analysis.previousDistanceToDestination,
      etaMinutes: analysis.etaMinutes,
      status: analysis.status,
      isLate: analysis.isLate,
      isMovingAway: analysis.isMovingAway,
      ...(args.accuracy === undefined ? {} : { accuracy: args.accuracy }),
    };
    const locationId = previous
      ? (await ctx.db.replace("memberLocations", previous._id, locationFields), previous._id)
      : await ctx.db.insert("memberLocations", locationFields);

    let promptId: Id<"locationIntentPrompts"> | null = null;
    if (analysis.needsIntentPrompt && analysis.promptReason && analysis.prompt) {
      const existingPrompt = await ctx.db
        .query("locationIntentPrompts")
        .withIndex("by_group_and_member_and_status", (q) =>
          q.eq("groupId", args.groupId).eq("memberId", args.memberId).eq("status", "pending"),
        )
        .first();
      if (existingPrompt?.rendezvousId === rendezvous._id) {
        await ctx.db.patch("locationIntentPrompts", existingPrompt._id, {
          reason: analysis.promptReason,
          prompt: analysis.prompt,
          festivalMinute: args.festivalMinute,
          detectedAt: now,
        });
        promptId = existingPrompt._id;
      } else {
        if (existingPrompt) {
          await ctx.db.patch("locationIntentPrompts", existingPrompt._id, { status: "dismissed", respondedAt: now });
        }
        promptId = await ctx.db.insert("locationIntentPrompts", {
          groupId: args.groupId,
          memberId: args.memberId,
          rendezvousId: rendezvous._id,
          reason: analysis.promptReason,
          status: "pending",
          prompt: analysis.prompt,
          festivalMinute: args.festivalMinute,
          detectedAt: now,
        });
      }

      const lateMemberIds = analysis.isLate && !rendezvous.lateMemberIds.includes(member._id)
        ? [...rendezvous.lateMemberIds, member._id]
        : rendezvous.lateMemberIds;
      await ctx.db.patch("rendezvousPlans", rendezvous._id, {
        status: "at_risk",
        lateMemberIds,
        updatedAt: now,
      });
    }

    const memberStatus = analysis.needsIntentPrompt
      ? "Check-in requested"
      : analysis.status === "arrived"
        ? `At ${anchor.name}`
        : `On route · ${analysis.etaMinutes} min`;
    await ctx.db.patch("groupMembers", member._id, { status: memberStatus });
    return {
      locationId,
      status: analysis.status,
      isLate: analysis.isLate,
      isMovingAway: analysis.isMovingAway,
      etaMinutes: analysis.etaMinutes,
      promptId,
    };
  },
});

export const respondToIntent = mutation({
  args: {
    groupId: v.id("groups"),
    memberId: v.id("groupMembers"),
    promptId: v.id("locationIntentPrompts"),
    intent: memberIntent,
  },
  returns: recalculateResultValidator,
  handler: async (ctx, args) => {
    const { group, member, rendezvous } = await requireActiveRendezvous(ctx, args.groupId, args.memberId);
    const prompt = await ctx.db.get("locationIntentPrompts", args.promptId);
    if (!prompt || prompt.groupId !== group._id || prompt.memberId !== member._id || prompt.rendezvousId !== rendezvous._id) {
      throw new Error("Intent prompt does not belong to this member and rendezvous.");
    }
    if (prompt.status !== "pending") throw new Error("This intent prompt has already been answered.");

    const [groupMembers, locations, anchors, stages, walkingEdges, planItems, scheduledSets, nextSet] = await Promise.all([
      ctx.db.query("groupMembers").withIndex("by_group", (q) => q.eq("groupId", group._id)).take(20),
      ctx.db.query("memberLocations").withIndex("by_group", (q) => q.eq("groupId", group._id)).take(20),
      ctx.db.query("anchors").withIndex("by_festival", (q) => q.eq("festivalId", group.festivalId)).take(100),
      ctx.db.query("stages").withIndex("by_festival", (q) => q.eq("festivalId", group.festivalId)).take(50),
      ctx.db.query("walkingEdges").withIndex("by_festival", (q) => q.eq("festivalId", group.festivalId)).take(250),
      ctx.db.query("planItems").withIndex("by_plan", (q) => q.eq("planId", rendezvous.planId)).take(50),
      ctx.db.query("sets").withIndex("by_festival", (q) => q.eq("festivalId", group.festivalId)).take(250),
      ctx.db.get("sets", rendezvous.nextSetId),
    ]);
    if (!nextSet) throw new Error("Next shared set not found.");
    const nextStage = stages.find((stage) => stage._id === nextSet.stageId);
    if (!nextStage) throw new Error("Next shared stage not found.");

    const locationsByMember = new Map(locations.map((location) => [location.memberId, location]));
    const setsById = new Map(scheduledSets.map((festivalSet) => [festivalSet._id, festivalSet]));
    const stagesById = new Map(stages.map((stage) => [stage._id, stage]));
    const participants = groupMembers
      .filter((candidate) => !(args.intent === "meet_at_next_set" && candidate._id === member._id))
      .map((candidate) => {
        const currentLocation = locationsByMember.get(candidate._id);
        if (currentLocation) {
          const extraMinutes = args.intent === "need_ten_minutes" && candidate._id === member._id ? 10 : 0;
          return {
            memberId: String(candidate._id),
            coordinate: { x: currentLocation.x, y: currentLocation.y },
            availableAtMinute: Math.max(prompt.festivalMinute, currentLocation.festivalMinute) + extraMinutes,
          };
        }
        const plannedItem = planItems.find((item) => item.setId && item.memberIds.includes(candidate._id));
        const plannedSet = plannedItem?.setId ? setsById.get(plannedItem.setId) : null;
        const plannedStage = plannedSet ? stagesById.get(plannedSet.stageId) : nextStage;
        if (!plannedStage) throw new Error(`No planned position is available for ${candidate.name}.`);
        const extraMinutes = args.intent === "need_ten_minutes" && candidate._id === member._id ? 10 : 0;
        return {
          memberId: String(candidate._id),
          coordinate: { x: plannedStage.x, y: plannedStage.y },
          availableAtMinute: prompt.festivalMinute + extraMinutes,
        };
      });

    const result = recommendLiveRendezvous({
      participants,
      nextSetArtist: nextSet.artist,
      nextSetStartsAt: nextSet.startsAt,
      nextStageId: nextStage.externalKey,
      anchors: anchors.map((anchor) => ({
        id: anchor.externalKey,
        name: anchor.name,
        kind: anchor.kind,
        coordinate: { x: anchor.x, y: anchor.y },
        utilityValue: anchor.utilityValue,
        visibility: anchor.visibility,
        crowdLevel: anchor.crowdLevel,
      })),
      walkingEdges: walkingEdges.map((edge) => ({
        from: edge.fromNodeKey,
        to: edge.toNodeKey,
        minutes: edge.minutes,
      })),
      minBufferMinutes: 10,
    });

    const now = Date.now();
    await ctx.db.patch("locationIntentPrompts", prompt._id, {
      status: "resolved",
      intent: args.intent,
      respondedAt: now,
    });
    const intentLabel = args.intent === "still_coming"
      ? `${member.name} confirmed they are still coming`
      : args.intent === "need_ten_minutes"
        ? `${member.name} asked for 10 more minutes`
        : `${member.name} will meet the group at ${nextSet.artist}`;
    await ctx.db.patch("groupMembers", member._id, {
      status: args.intent === "still_coming"
        ? "Route updated"
        : args.intent === "need_ten_minutes"
          ? "Joining in 10 min"
          : `Meet at ${nextSet.artist}`,
    });

    if (result.status === "no-feasible-rendezvous") {
      await ctx.db.patch("rendezvousPlans", rendezvous._id, {
        status: "at_risk",
        updatedAt: now,
        recalculatedAt: now,
        recalculationReason: `${intentLabel}. ${result.reason}`,
      });
      return {
        status: "no_feasible_rendezvous" as const,
        rendezvousId: rendezvous._id,
        message: result.reason,
      };
    }

    const recommendation = result.recommendation;
    const recommendedAnchor = anchors.find((anchor) => anchor.externalKey === recommendation.anchorId);
    if (!recommendedAnchor) throw new Error("Recommended anchor not found.");
    const walkingMinutes = participants.map((participant) => ({
      memberId: participant.memberId as Id<"groupMembers">,
      minutes: recommendation.walkingMinutesByMember[participant.memberId],
    }));
    const activeParticipantIds = new Set(participants.map((participant) => participant.memberId));
    const lateMemberIds = locations
      .filter((location) => location.isLate && activeParticipantIds.has(String(location.memberId)))
      .map((location) => location.memberId);
    const rendezvousMinute = festivalTimeToMinutes(recommendation.rendezvousAt);
    const expiresMinute = Math.min(
      rendezvousMinute + 20,
      festivalTimeToMinutes(nextSet.startsAt) - recommendation.walkToNextSetMinutes,
    );

    await ctx.db.patch("rendezvousPlans", rendezvous._id, {
      anchorId: recommendedAnchor._id,
      startsAt: recommendation.rendezvousAt,
      expiresAt: minutesToFestivalTime(expiresMinute),
      status: "proposed",
      bufferMinutes: recommendation.usableBufferMinutes,
      walkingMinutes,
      lateMemberIds,
      updatedAt: now,
      recalculatedAt: now,
      recalculationReason: intentLabel,
    });
    return {
      status: "recommended" as const,
      rendezvousId: rendezvous._id,
      anchorName: recommendedAnchor.name,
      startsAt: recommendation.rendezvousAt,
      bufferMinutes: recommendation.usableBufferMinutes,
    };
  },
});

export const clearMemberLocation = mutation({
  args: { groupId: v.id("groups"), memberId: v.id("groupMembers") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { member } = await requireActiveRendezvous(ctx, args.groupId, args.memberId);
    const [location, prompt] = await Promise.all([
      ctx.db
        .query("memberLocations")
        .withIndex("by_group_and_member", (q) => q.eq("groupId", args.groupId).eq("memberId", args.memberId))
        .unique(),
      ctx.db
        .query("locationIntentPrompts")
        .withIndex("by_group_and_member_and_status", (q) =>
          q.eq("groupId", args.groupId).eq("memberId", args.memberId).eq("status", "pending"),
        )
        .first(),
    ]);
    if (location) await ctx.db.delete("memberLocations", location._id);
    if (prompt) {
      await ctx.db.patch("locationIntentPrompts", prompt._id, { status: "dismissed", respondedAt: Date.now() });
    }
    await ctx.db.patch("groupMembers", member._id, { status: "Location sharing off" });
    return null;
  },
});

export const resetLocationDemo = mutation({
  args: { groupId: v.id("groups") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const group = await ctx.db.get("groups", args.groupId);
    if (!group || !group.currentPlanId) throw new Error("Active demo group not found.");
    const [locations, prompts, members, rendezvous, plan, foodCourt] = await Promise.all([
      ctx.db.query("memberLocations").withIndex("by_group", (q) => q.eq("groupId", group._id)).take(20),
      ctx.db.query("locationIntentPrompts").withIndex("by_group", (q) => q.eq("groupId", group._id)).take(100),
      ctx.db.query("groupMembers").withIndex("by_group", (q) => q.eq("groupId", group._id)).take(20),
      ctx.db.query("rendezvousPlans").withIndex("by_plan", (q) => q.eq("planId", group.currentPlanId as Id<"plans">)).first(),
      ctx.db.get("plans", group.currentPlanId),
      ctx.db
        .query("anchors")
        .withIndex("by_festival_and_external_key", (q) =>
          q.eq("festivalId", group.festivalId).eq("externalKey", "taste-food-court"),
        )
        .unique(),
    ]);
    for (const location of locations) await ctx.db.delete("memberLocations", location._id);
    for (const prompt of prompts) await ctx.db.delete("locationIntentPrompts", prompt._id);
    for (const member of members) {
      const status = member.memberKey === "alex" ? "Twin Peaks" : "Lands End";
      await ctx.db.patch("groupMembers", member._id, { status });
    }
    if (rendezvous && foodCourt) {
      await ctx.db.replace("rendezvousPlans", rendezvous._id, {
        groupId: rendezvous.groupId,
        planId: rendezvous.planId,
        anchorId: foodCourt._id,
        nextSetId: rendezvous.nextSetId,
        startsAt: "17:10",
        expiresAt: "17:35",
        status: plan?.status === "accepted" ? "confirmed" : "proposed",
        bufferMinutes: 31,
        walkingMinutes: members.map((member) => ({
          memberId: member._id,
          minutes: member.memberKey === "alex" && plan?.type === "split" ? 3 : 4,
        })),
        lateMemberIds: [],
        updatedAt: Date.now(),
      });
    }
    return null;
  },
});
