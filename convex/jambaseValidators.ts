import { v } from "convex/values";

export const externalIdentifierValidator = v.object({
  source: v.string(),
  identifier: v.string(),
});

export const jambaseSeriesValidator = v.object({
  externalId: v.string(),
  name: v.string(),
  url: v.optional(v.string()),
  imageUrl: v.optional(v.string()),
});

export const jambaseEditionValidator = v.object({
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
});

export const jambaseArtistValidator = v.object({
  externalId: v.string(),
  name: v.string(),
  normalizedName: v.string(),
  imageUrl: v.optional(v.string()),
  genres: v.array(v.string()),
  externalIds: v.array(externalIdentifierValidator),
  spotifyId: v.optional(v.string()),
  musicBrainzId: v.optional(v.string()),
});

export const jambasePerformanceValidator = v.object({
  editionExternalId: v.string(),
  artistExternalId: v.string(),
  performanceDate: v.string(),
  billingRank: v.number(),
  isHeadliner: v.boolean(),
});

export const jambaseArchiveValidator = v.object({
  series: jambaseSeriesValidator,
  editions: v.array(jambaseEditionValidator),
  artists: v.array(jambaseArtistValidator),
  performances: v.array(jambasePerformanceValidator),
  pageCount: v.number(),
});

export const jambaseImportCountsValidator = v.object({
  pageCount: v.number(),
  editionCount: v.number(),
  artistCount: v.number(),
  performanceCount: v.number(),
});
