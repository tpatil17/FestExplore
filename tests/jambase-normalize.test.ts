import assert from "node:assert/strict";
import test from "node:test";

import {
  mergeJamBaseArchivePages,
  normalizeJamBaseArchivePage,
  normalizePerformerName,
} from "../convex/jambaseNormalize.ts";

const archivePage = {
  success: true,
  pagination: { page: 1, perPage: 50, totalItems: 19, totalPages: 1 },
  "x-festivalSeries": {
    "@type": "FestivalSeries",
    identifier: "jambase:13969984",
    name: "Outside Lands",
    url: "https://www.jambase.com/festival-collection/outside-lands",
    image: "https://images.example/outside-lands.jpg",
  },
  events: [
    {
      "@type": "Festival",
      identifier: "jambase:15738826",
      name: "Outside Lands 2026",
      startDate: "2026-08-07",
      endDate: "2026-08-09",
      eventStatus: "scheduled",
      location: {
        "@type": "MusicVenue",
        name: "Golden Gate Park",
        address: {
          "@type": "PostalAddress",
          addressLocality: "San Francisco",
          addressRegion: "California",
          addressCountry: "US",
        },
      },
      performer: [
        {
          "@type": "MusicGroup",
          name: "  Charli   XCX ",
          identifier: "jambase:49881",
          image: "https://images.example/charli.jpg",
          genre: ["Pop", "indie", "pop"],
          "x-performanceDate": "2026-08-07",
          "x-performanceRank": 1,
          "x-isHeadliner": true,
          "x-externalIdentifiers": [
            { source: "musicbrainz", identifier: ["260b6184-8828-48eb-945c-bc4cb6fc34ca"] },
            { source: "spotify", identifier: ["25uiPmTg16RbhZWAqwLBy5"] },
          ],
        },
      ],
    },
  ],
};

test("normalizes the JamBase festival-series archive fields", () => {
  const page = normalizeJamBaseArchivePage(archivePage);
  const archive = mergeJamBaseArchivePages([page]);

  assert.deepEqual(archive.series, {
    externalId: "jambase:13969984",
    name: "Outside Lands",
    url: "https://www.jambase.com/festival-collection/outside-lands",
    imageUrl: "https://images.example/outside-lands.jpg",
  });
  assert.deepEqual(archive.editions[0], {
    externalId: "jambase:15738826",
    name: "Outside Lands 2026",
    startDate: "2026-08-07",
    endDate: "2026-08-09",
    year: 2026,
    eventStatus: "scheduled",
    venueName: "Golden Gate Park",
    city: "San Francisco",
    region: "California",
    country: "US",
  });
  assert.deepEqual(archive.artists[0], {
    externalId: "jambase:49881",
    name: "Charli XCX",
    normalizedName: "charli xcx",
    imageUrl: "https://images.example/charli.jpg",
    genres: ["indie", "pop"],
    externalIds: [
      { source: "musicbrainz", identifier: "260b6184-8828-48eb-945c-bc4cb6fc34ca" },
      { source: "spotify", identifier: "25uiPmTg16RbhZWAqwLBy5" },
    ],
    spotifyId: "25uiPmTg16RbhZWAqwLBy5",
    musicBrainzId: "260b6184-8828-48eb-945c-bc4cb6fc34ca",
  });
  assert.deepEqual(archive.performances[0], {
    editionExternalId: "jambase:15738826",
    artistExternalId: "jambase:49881",
    performanceDate: "2026-08-07",
    billingRank: 1,
    isHeadliner: true,
  });
});

test("normalizes Unicode performer names without losing display characters", () => {
  assert.deepEqual(normalizePerformerName("  RÜFÜS   DU SOL  "), {
    name: "RÜFÜS DU SOL",
    normalizedName: "rüfüs du sol",
  });
});

test("rejects a performer without a billing rank", () => {
  const malformedPage = structuredClone(archivePage);
  delete (malformedPage.events[0].performer[0] as Record<string, unknown>)["x-performanceRank"];

  assert.throws(
    () => normalizeJamBaseArchivePage(malformedPage),
    /x-performanceRank must be a positive integer/,
  );
});
