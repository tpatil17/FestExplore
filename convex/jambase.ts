import { v } from "convex/values";

import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { env, mutation, query } from "./_generated/server";
import {
  JAMBASE_SOURCE,
  OUTSIDE_LANDS_2026_EXTERNAL_ID,
  OUTSIDE_LANDS_CACHE_KEY,
} from "./jambaseConstants";
import { externalIdentifierValidator } from "./jambaseValidators";

const importStatusValidator = v.union(
  v.literal("pending"),
  v.literal("ready"),
  v.literal("failed"),
);
const requestStatusValidator = v.union(
  v.literal("scheduled"),
  v.literal("already_fresh"),
  v.literal("already_pending"),
);
const PENDING_IMPORT_TIMEOUT_MS = 10 * 60 * 1_000;

type ImportRequestResult = {
  status: "scheduled" | "already_fresh" | "already_pending";
  importId: Id<"externalDataImports">;
  scheduledFunctionId: Id<"_scheduled_functions"> | null;
  expiresAt: number | null;
};

export const requestOutsideLandsImport = mutation({
  args: {
    importToken: v.string(),
    force: v.optional(v.boolean()),
  },
  returns: v.object({
    status: requestStatusValidator,
    importId: v.id("externalDataImports"),
    scheduledFunctionId: v.union(v.id("_scheduled_functions"), v.null()),
    expiresAt: v.union(v.number(), v.null()),
  }),
  handler: async (ctx, args): Promise<ImportRequestResult> => {
    const configuredImportToken = env.JAMBASE_IMPORT_TOKEN?.trim();
    if (!configuredImportToken || configuredImportToken.length < 24) {
      throw new Error("JAMBASE_IMPORT_TOKEN must be configured in Convex with at least 24 characters.");
    }
    if (!tokensMatch(args.importToken, configuredImportToken)) throw new Error("Invalid JamBase import token.");
    if (!env.JAMBASE_API_KEY?.trim()) {
      throw new Error("JAMBASE_API_KEY is not configured in the Convex deployment.");
    }

    const now = Date.now();
    const existingImport = await ctx.db
      .query("externalDataImports")
      .withIndex("by_source_and_cache_key", (q) =>
        q.eq("source", JAMBASE_SOURCE).eq("cacheKey", OUTSIDE_LANDS_CACHE_KEY),
      )
      .unique();

    if (
      existingImport &&
      existingImport.status === "ready" &&
      existingImport.expiresAt !== null &&
      existingImport.expiresAt > now &&
      args.force !== true
    ) {
      return {
        status: "already_fresh" as const,
        importId: existingImport._id,
        scheduledFunctionId: null,
        expiresAt: existingImport.expiresAt,
      };
    }

    if (
      existingImport &&
      existingImport.status === "pending" &&
      existingImport.requestedAt > now - PENDING_IMPORT_TIMEOUT_MS &&
      args.force !== true
    ) {
      return {
        status: "already_pending" as const,
        importId: existingImport._id,
        scheduledFunctionId: null,
        expiresAt: existingImport.expiresAt,
      };
    }

    const importId = existingImport
      ? existingImport._id
      : await ctx.db.insert("externalDataImports", {
          source: JAMBASE_SOURCE,
          cacheKey: OUTSIDE_LANDS_CACHE_KEY,
          status: "pending",
          requestedAt: now,
          fetchedAt: null,
          expiresAt: null,
          lastError: null,
          pageCount: 0,
          editionCount: 0,
          artistCount: 0,
          performanceCount: 0,
        });

    if (existingImport) {
      await ctx.db.patch(existingImport._id, {
        status: "pending",
        requestedAt: now,
        lastError: null,
      });
    }

    const scheduledFunctionId: Id<"_scheduled_functions"> = await ctx.scheduler.runAfter(
      0,
      internal.jambaseImport.importOutsideLandsArchive,
      { importId },
    );
    return {
      status: "scheduled" as const,
      importId,
      scheduledFunctionId,
      expiresAt: existingImport?.expiresAt ?? null,
    };
  },
});

export const getOutsideLandsImportStatus = query({
  args: {},
  returns: v.union(
    v.null(),
    v.object({
      status: importStatusValidator,
      requestedAt: v.number(),
      fetchedAt: v.union(v.number(), v.null()),
      expiresAt: v.union(v.number(), v.null()),
      lastError: v.union(v.string(), v.null()),
      pageCount: v.number(),
      editionCount: v.number(),
      artistCount: v.number(),
      performanceCount: v.number(),
    }),
  ),
  handler: async (ctx) => {
    const importDocument = await ctx.db
      .query("externalDataImports")
      .withIndex("by_source_and_cache_key", (q) =>
        q.eq("source", JAMBASE_SOURCE).eq("cacheKey", OUTSIDE_LANDS_CACHE_KEY),
      )
      .unique();
    if (!importDocument) return null;
    return {
      status: importDocument.status,
      requestedAt: importDocument.requestedAt,
      fetchedAt: importDocument.fetchedAt,
      expiresAt: importDocument.expiresAt,
      lastError: importDocument.lastError,
      pageCount: importDocument.pageCount,
      editionCount: importDocument.editionCount,
      artistCount: importDocument.artistCount,
      performanceCount: importDocument.performanceCount,
    };
  },
});

export const getOutsideLandsEditionLineup = query({
  args: { editionExternalId: v.optional(v.string()) },
  returns: v.union(
    v.null(),
    v.object({
      edition: v.object({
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
      }),
      performers: v.array(
        v.object({
          externalId: v.string(),
          name: v.string(),
          normalizedName: v.string(),
          imageUrl: v.optional(v.string()),
          genres: v.array(v.string()),
          externalIds: v.array(externalIdentifierValidator),
          spotifyId: v.optional(v.string()),
          musicBrainzId: v.optional(v.string()),
          performanceDate: v.string(),
          billingRank: v.number(),
          isHeadliner: v.boolean(),
        }),
      ),
    }),
  ),
  handler: async (ctx, args) => {
    const editionExternalId = args.editionExternalId ?? OUTSIDE_LANDS_2026_EXTERNAL_ID;
    const edition = await ctx.db
      .query("jambaseFestivalEditions")
      .withIndex("by_external_id", (q) => q.eq("externalId", editionExternalId))
      .unique();
    if (!edition) return null;

    const performances = await ctx.db
      .query("jambaseFestivalPerformances")
      .withIndex("by_edition_id_and_billing_rank", (q) => q.eq("editionId", edition._id))
      .take(250);
    const performers = await Promise.all(
      performances.map(async (performance) => {
        const artist = await ctx.db.get(performance.artistId);
        if (!artist) throw new Error("Cached JamBase performance references a missing artist.");
        return {
          externalId: artist.externalId,
          name: artist.name,
          normalizedName: artist.normalizedName,
          genres: artist.genres,
          externalIds: artist.externalIds,
          performanceDate: performance.performanceDate,
          billingRank: performance.billingRank,
          isHeadliner: performance.isHeadliner,
          ...(artist.imageUrl ? { imageUrl: artist.imageUrl } : {}),
          ...(artist.spotifyId ? { spotifyId: artist.spotifyId } : {}),
          ...(artist.musicBrainzId ? { musicBrainzId: artist.musicBrainzId } : {}),
        };
      }),
    );

    return {
      edition: {
        externalId: edition.externalId,
        name: edition.name,
        startDate: edition.startDate,
        endDate: edition.endDate,
        year: edition.year,
        ...(edition.eventStatus ? { eventStatus: edition.eventStatus } : {}),
        ...(edition.url ? { url: edition.url } : {}),
        ...(edition.imageUrl ? { imageUrl: edition.imageUrl } : {}),
        ...(edition.venueName ? { venueName: edition.venueName } : {}),
        ...(edition.city ? { city: edition.city } : {}),
        ...(edition.region ? { region: edition.region } : {}),
        ...(edition.country ? { country: edition.country } : {}),
      },
      performers,
    };
  },
});

function tokensMatch(provided: string, expected: string): boolean {
  if (provided.length !== expected.length) return false;
  let mismatch = 0;
  for (let index = 0; index < provided.length; index += 1) {
    mismatch |= provided.charCodeAt(index) ^ expected.charCodeAt(index);
  }
  return mismatch === 0;
}
