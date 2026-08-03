import { v } from "convex/values";

import type { Id } from "./_generated/dataModel";
import { internalMutation } from "./_generated/server";
import {
  JAMBASE_ARCHIVE_CACHE_TTL_MS,
  JAMBASE_SOURCE,
  OUTSIDE_LANDS_SERIES_EXTERNAL_ID,
} from "./jambaseConstants";
import { jambaseArchiveValidator, jambaseImportCountsValidator } from "./jambaseValidators";

const MAX_EDITIONS = 100;
const MAX_ARTISTS = 2_500;
const MAX_PERFORMANCES = 3_000;
const MAX_IMPORT_WRITES = 7_500;

export const replaceOutsideLandsArchive = internalMutation({
  args: {
    importId: v.id("externalDataImports"),
    archive: jambaseArchiveValidator,
  },
  returns: jambaseImportCountsValidator,
  handler: async (ctx, args) => {
    const importDocument = await ctx.db.get(args.importId);
    if (!importDocument || importDocument.source !== JAMBASE_SOURCE) {
      throw new Error("JamBase import record not found.");
    }
    if (args.archive.series.externalId !== OUTSIDE_LANDS_SERIES_EXTERNAL_ID) {
      throw new Error("JamBase response did not describe the Outside Lands festival series.");
    }
    if (args.archive.editions.length > MAX_EDITIONS) throw new Error("JamBase archive exceeds the edition import limit.");
    if (args.archive.artists.length > MAX_ARTISTS) throw new Error("JamBase archive exceeds the artist import limit.");
    if (args.archive.performances.length > MAX_PERFORMANCES) {
      throw new Error("JamBase archive exceeds the performance import limit.");
    }

    const importedAt = Date.now();
    const existingSeries = await ctx.db
      .query("jambaseFestivalSeries")
      .withIndex("by_external_id", (q) => q.eq("externalId", args.archive.series.externalId))
      .unique();

    let seriesId: Id<"jambaseFestivalSeries">;
    if (existingSeries) {
      await ctx.db.replace(existingSeries._id, {
        source: JAMBASE_SOURCE,
        ...args.archive.series,
        importedAt,
      });
      seriesId = existingSeries._id;
    } else {
      seriesId = await ctx.db.insert("jambaseFestivalSeries", {
        source: JAMBASE_SOURCE,
        ...args.archive.series,
        importedAt,
      });
    }

    const [existingEditions, existingArtists, existingPerformances] = await Promise.all([
      ctx.db
        .query("jambaseFestivalEditions")
        .withIndex("by_series_external_id_and_start_date", (q) =>
          q.eq("seriesExternalId", args.archive.series.externalId),
        )
        .take(MAX_EDITIONS + 1),
      ctx.db
        .query("jambaseArtists")
        .withIndex("by_source", (q) => q.eq("source", JAMBASE_SOURCE))
        .take(MAX_ARTISTS + 1),
      ctx.db
        .query("jambaseFestivalPerformances")
        .withIndex("by_series_external_id", (q) =>
          q.eq("seriesExternalId", args.archive.series.externalId),
        )
        .take(MAX_PERFORMANCES + 1),
    ]);
    if (existingEditions.length > MAX_EDITIONS) throw new Error("Cached edition count exceeds the import limit.");
    if (existingArtists.length > MAX_ARTISTS) throw new Error("Cached artist count exceeds the import limit.");
    if (existingPerformances.length > MAX_PERFORMANCES) {
      throw new Error("Cached performance count exceeds the import limit.");
    }
    const estimatedWrites =
      existingPerformances.length +
      args.archive.performances.length +
      args.archive.artists.length +
      args.archive.editions.length +
      existingEditions.length +
      2;
    if (estimatedWrites > MAX_IMPORT_WRITES) {
      throw new Error("JamBase archive refresh exceeds the safe transaction write budget.");
    }

    for (const performance of existingPerformances) await ctx.db.delete(performance._id);

    const existingEditionByExternalId = new Map(
      existingEditions.map((edition) => [edition.externalId, edition]),
    );
    const importedEditionExternalIds = new Set(args.archive.editions.map((edition) => edition.externalId));
    const editionIdByExternalId = new Map<string, Id<"jambaseFestivalEditions">>();

    for (const edition of args.archive.editions) {
      const existingEdition = existingEditionByExternalId.get(edition.externalId);
      if (existingEdition) {
        await ctx.db.replace(existingEdition._id, {
          source: JAMBASE_SOURCE,
          seriesId,
          seriesExternalId: args.archive.series.externalId,
          ...edition,
          importedAt,
        });
        editionIdByExternalId.set(edition.externalId, existingEdition._id);
      } else {
        const editionId = await ctx.db.insert("jambaseFestivalEditions", {
          source: JAMBASE_SOURCE,
          seriesId,
          seriesExternalId: args.archive.series.externalId,
          ...edition,
          importedAt,
        });
        editionIdByExternalId.set(edition.externalId, editionId);
      }
    }

    for (const edition of existingEditions) {
      if (!importedEditionExternalIds.has(edition.externalId)) await ctx.db.delete(edition._id);
    }

    const existingArtistByExternalId = new Map(existingArtists.map((artist) => [artist.externalId, artist]));
    const artistIdByExternalId = new Map<string, Id<"jambaseArtists">>();
    for (const artist of args.archive.artists) {
      const existingArtist = existingArtistByExternalId.get(artist.externalId);
      if (existingArtist) {
        await ctx.db.replace(existingArtist._id, {
          source: JAMBASE_SOURCE,
          ...artist,
          importedAt,
        });
        artistIdByExternalId.set(artist.externalId, existingArtist._id);
      } else {
        const artistId = await ctx.db.insert("jambaseArtists", {
          source: JAMBASE_SOURCE,
          ...artist,
          importedAt,
        });
        artistIdByExternalId.set(artist.externalId, artistId);
      }
    }

    for (const performance of args.archive.performances) {
      const editionId = editionIdByExternalId.get(performance.editionExternalId);
      const artistId = artistIdByExternalId.get(performance.artistExternalId);
      if (!editionId || !artistId) throw new Error("Normalized JamBase performance has a missing relation.");
      await ctx.db.insert("jambaseFestivalPerformances", {
        source: JAMBASE_SOURCE,
        seriesExternalId: args.archive.series.externalId,
        editionId,
        editionExternalId: performance.editionExternalId,
        artistId,
        artistExternalId: performance.artistExternalId,
        performanceDate: performance.performanceDate,
        billingRank: performance.billingRank,
        isHeadliner: performance.isHeadliner,
        importedAt,
      });
    }

    const counts = {
      pageCount: args.archive.pageCount,
      editionCount: args.archive.editions.length,
      artistCount: args.archive.artists.length,
      performanceCount: args.archive.performances.length,
    };
    await ctx.db.patch(args.importId, {
      status: "ready",
      fetchedAt: importedAt,
      expiresAt: importedAt + JAMBASE_ARCHIVE_CACHE_TTL_MS,
      lastError: null,
      ...counts,
    });
    return counts;
  },
});

export const markOutsideLandsImportFailed = internalMutation({
  args: {
    importId: v.id("externalDataImports"),
    error: v.string(),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const importDocument = await ctx.db.get(args.importId);
    if (!importDocument) return null;
    await ctx.db.patch(args.importId, {
      status: "failed",
      fetchedAt: null,
      expiresAt: null,
      lastError: args.error.slice(0, 500),
    });
    return null;
  },
});
