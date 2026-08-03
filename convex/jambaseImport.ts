import { v } from "convex/values";

import { internal } from "./_generated/api";
import { env, internalAction } from "./_generated/server";
import { OUTSIDE_LANDS_SERIES_ID } from "./jambaseConstants";
import {
  mergeJamBaseArchivePages,
  normalizeJamBaseArchivePage,
  type NormalizedJamBaseArchive,
  type NormalizedJamBaseArchivePage,
} from "./jambaseNormalize";

const JAMBASE_API_ORIGIN = "https://api.data.jambase.com";
const ARCHIVE_PER_PAGE = 50;
const MAX_ARCHIVE_PAGES = 20;

type ImportCounts = {
  pageCount: number;
  editionCount: number;
  artistCount: number;
  performanceCount: number;
};

export const importOutsideLandsArchive = internalAction({
  args: { importId: v.id("externalDataImports") },
  returns: v.null(),
  handler: async (ctx, args) => {
    try {
      const apiKey = env.JAMBASE_API_KEY?.trim();
      if (!apiKey) throw new Error("JAMBASE_API_KEY is not configured in the Convex deployment.");
      const archive = await fetchOutsideLandsArchive(apiKey);
      const counts: ImportCounts = await ctx.runMutation(
        internal.jambaseCache.replaceOutsideLandsArchive,
        { importId: args.importId, archive },
      );
      console.info("JamBase Outside Lands archive cached", counts);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown JamBase import error.";
      await ctx.runMutation(internal.jambaseCache.markOutsideLandsImportFailed, {
        importId: args.importId,
        error: message,
      });
      throw new Error(message);
    }
    return null;
  },
});

async function fetchOutsideLandsArchive(apiKey: string): Promise<NormalizedJamBaseArchive> {
  const pages: NormalizedJamBaseArchivePage[] = [];
  let pageNumber = 1;
  let totalPages = 1;

  do {
    const url = new URL(`/v3/festivals/${OUTSIDE_LANDS_SERIES_ID}/events`, JAMBASE_API_ORIGIN);
    url.searchParams.set("expandExternalIdentifiers", "true");
    url.searchParams.set("page", String(pageNumber));
    url.searchParams.set("perPage", String(ARCHIVE_PER_PAGE));
    const response = await fetch(url, {
      method: "GET",
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${apiKey}`,
        "User-Agent": "DynamicRendezvousEngine/0.1",
      },
      signal: AbortSignal.timeout(20_000),
    });

    if (!response.ok) {
      const responseBody = (await response.text()).slice(0, 300);
      throw new Error(`JamBase archive request failed (${response.status}): ${responseBody}`);
    }

    const payload: unknown = await response.json();
    const normalizedPage = normalizeJamBaseArchivePage(payload);
    if (normalizedPage.page !== pageNumber) {
      throw new Error(`JamBase returned page ${normalizedPage.page} while page ${pageNumber} was requested.`);
    }
    totalPages = normalizedPage.totalPages;
    if (totalPages > MAX_ARCHIVE_PAGES) throw new Error("JamBase archive exceeds the pagination safety limit.");
    pages.push(normalizedPage);
    pageNumber += 1;
  } while (pageNumber <= totalPages);

  return mergeJamBaseArchivePages(pages);
}
