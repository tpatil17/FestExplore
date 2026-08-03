export type NormalizedExternalIdentifier = {
  source: string;
  identifier: string;
};

export type NormalizedJamBaseSeries = {
  externalId: string;
  name: string;
  url?: string;
  imageUrl?: string;
};

export type NormalizedJamBaseEdition = {
  externalId: string;
  name: string;
  startDate: string;
  endDate: string;
  year: number;
  eventStatus?: string;
  url?: string;
  imageUrl?: string;
  venueName?: string;
  city?: string;
  region?: string;
  country?: string;
};

export type NormalizedJamBaseArtist = {
  externalId: string;
  name: string;
  normalizedName: string;
  imageUrl?: string;
  genres: string[];
  externalIds: NormalizedExternalIdentifier[];
  spotifyId?: string;
  musicBrainzId?: string;
};

export type NormalizedJamBasePerformance = {
  editionExternalId: string;
  artistExternalId: string;
  performanceDate: string;
  billingRank: number;
  isHeadliner: boolean;
};

export type NormalizedJamBaseArchive = {
  series: NormalizedJamBaseSeries;
  editions: NormalizedJamBaseEdition[];
  artists: NormalizedJamBaseArtist[];
  performances: NormalizedJamBasePerformance[];
  pageCount: number;
};

export type NormalizedJamBaseArchivePage = Omit<NormalizedJamBaseArchive, "pageCount"> & {
  page: number;
  totalPages: number;
};

export function normalizeJamBaseArchivePage(payload: unknown): NormalizedJamBaseArchivePage {
  const root = expectObject(payload, "JamBase archive response");
  if (root.success === false) throw new Error("JamBase returned an unsuccessful archive response.");

  const seriesRecord = expectObject(root["x-festivalSeries"], "x-festivalSeries");
  const series = normalizeSeries(seriesRecord);
  const eventRecords = expectArray(root.events, "events");
  const editions: NormalizedJamBaseEdition[] = [];
  const artistsByExternalId = new Map<string, NormalizedJamBaseArtist>();
  const performances: NormalizedJamBasePerformance[] = [];

  for (const eventValue of eventRecords) {
    const event = expectObject(eventValue, "festival edition");
    const edition = normalizeEdition(event);
    editions.push(edition);

    for (const performerValue of expectArray(event.performer, `${edition.externalId}.performer`)) {
      const performer = expectObject(performerValue, `${edition.externalId} performer`);
      const artist = normalizeArtist(performer);
      const currentArtist = artistsByExternalId.get(artist.externalId);
      artistsByExternalId.set(artist.externalId, currentArtist ? mergeArtist(currentArtist, artist) : artist);
      performances.push({
        editionExternalId: edition.externalId,
        artistExternalId: artist.externalId,
        performanceDate: expectDate(performer["x-performanceDate"], `${artist.externalId}.x-performanceDate`),
        billingRank: expectPositiveInteger(performer["x-performanceRank"], `${artist.externalId}.x-performanceRank`),
        isHeadliner: performer["x-isHeadliner"] === true,
      });
    }
  }

  const pagination = asObject(root.pagination);
  const page = readPositiveInteger(pagination?.page) ?? 1;
  const totalPages = readPositiveInteger(pagination?.totalPages) ?? 1;

  return {
    series,
    editions,
    artists: [...artistsByExternalId.values()],
    performances,
    page,
    totalPages,
  };
}

export function mergeJamBaseArchivePages(pages: NormalizedJamBaseArchivePage[]): NormalizedJamBaseArchive {
  if (pages.length === 0) throw new Error("JamBase returned no archive pages.");

  const series = pages[0].series;
  const editionsByExternalId = new Map<string, NormalizedJamBaseEdition>();
  const artistsByExternalId = new Map<string, NormalizedJamBaseArtist>();
  const performancesByKey = new Map<string, NormalizedJamBasePerformance>();

  for (const page of pages) {
    if (page.series.externalId !== series.externalId) {
      throw new Error("JamBase archive pages reference different festival series.");
    }
    for (const edition of page.editions) editionsByExternalId.set(edition.externalId, edition);
    for (const artist of page.artists) {
      const currentArtist = artistsByExternalId.get(artist.externalId);
      artistsByExternalId.set(artist.externalId, currentArtist ? mergeArtist(currentArtist, artist) : artist);
    }
    for (const performance of page.performances) {
      const key = `${performance.editionExternalId}|${performance.artistExternalId}|${performance.performanceDate}`;
      performancesByKey.set(key, performance);
    }
  }

  return {
    series,
    editions: [...editionsByExternalId.values()].sort((left, right) => right.startDate.localeCompare(left.startDate)),
    artists: [...artistsByExternalId.values()].sort((left, right) => left.externalId.localeCompare(right.externalId)),
    performances: [...performancesByKey.values()].sort(
      (left, right) =>
        right.performanceDate.localeCompare(left.performanceDate) || left.billingRank - right.billingRank,
    ),
    pageCount: pages.length,
  };
}

export function normalizePerformerName(name: string): { name: string; normalizedName: string } {
  const displayName = name.normalize("NFKC").replace(/\s+/g, " ").trim();
  if (!displayName) throw new Error("JamBase performer name is empty.");
  return { name: displayName, normalizedName: displayName.toLocaleLowerCase("en-US") };
}

function normalizeSeries(record: Record<string, unknown>): NormalizedJamBaseSeries {
  const externalId = expectString(record.identifier, "festival series identifier");
  const name = normalizeDisplayText(expectString(record.name, "festival series name"));
  const url = readString(record.url);
  const imageUrl = readImageUrl(record.image);
  return {
    externalId,
    name,
    ...(url ? { url } : {}),
    ...(imageUrl ? { imageUrl } : {}),
  };
}

function normalizeEdition(record: Record<string, unknown>): NormalizedJamBaseEdition {
  const externalId = expectString(record.identifier, "festival edition identifier");
  const name = normalizeDisplayText(expectString(record.name, `${externalId} name`));
  const startDate = expectDate(record.startDate, `${externalId}.startDate`);
  const endDate = expectDate(record.endDate, `${externalId}.endDate`);
  const year = Number(startDate.slice(0, 4));
  const location = asObject(record.location);
  const address = asObject(location?.address);
  const eventStatus = readString(record.eventStatus);
  const url = readString(record.url);
  const imageUrl = readImageUrl(record.image);
  const venueName = readString(location?.name);
  const city = readString(address?.addressLocality);
  const region = readString(address?.addressRegion);
  const country = readString(address?.addressCountry);

  return {
    externalId,
    name,
    startDate,
    endDate,
    year,
    ...(eventStatus ? { eventStatus } : {}),
    ...(url ? { url } : {}),
    ...(imageUrl ? { imageUrl } : {}),
    ...(venueName ? { venueName } : {}),
    ...(city ? { city } : {}),
    ...(region ? { region } : {}),
    ...(country ? { country } : {}),
  };
}

function normalizeArtist(record: Record<string, unknown>): NormalizedJamBaseArtist {
  const externalId = expectString(record.identifier, "performer identifier");
  const normalizedName = normalizePerformerName(expectString(record.name, `${externalId} name`));
  const genres = normalizeGenres(record.genre);
  const externalIds = normalizeExternalIdentifiers(record["x-externalIdentifiers"]);
  const imageUrl = readImageUrl(record.image);
  const spotifyId = externalIds.find((identifier) => identifier.source === "spotify")?.identifier;
  const musicBrainzId = externalIds.find((identifier) => identifier.source === "musicbrainz")?.identifier;

  return {
    externalId,
    ...normalizedName,
    genres,
    externalIds,
    ...(imageUrl ? { imageUrl } : {}),
    ...(spotifyId ? { spotifyId } : {}),
    ...(musicBrainzId ? { musicBrainzId } : {}),
  };
}

function mergeArtist(
  current: NormalizedJamBaseArtist,
  incoming: NormalizedJamBaseArtist,
): NormalizedJamBaseArtist {
  const externalIds = uniqueExternalIdentifiers([...current.externalIds, ...incoming.externalIds]);
  const spotifyId = externalIds.find((identifier) => identifier.source === "spotify")?.identifier;
  const musicBrainzId = externalIds.find((identifier) => identifier.source === "musicbrainz")?.identifier;
  const imageUrl = current.imageUrl ?? incoming.imageUrl;

  return {
    externalId: current.externalId,
    name: current.name,
    normalizedName: current.normalizedName,
    genres: [...new Set([...current.genres, ...incoming.genres])].sort(),
    externalIds,
    ...(imageUrl ? { imageUrl } : {}),
    ...(spotifyId ? { spotifyId } : {}),
    ...(musicBrainzId ? { musicBrainzId } : {}),
  };
}

function normalizeGenres(value: unknown): string[] {
  const rawGenres = Array.isArray(value) ? value : typeof value === "string" ? [value] : [];
  return [
    ...new Set(
      rawGenres
        .filter((genre): genre is string => typeof genre === "string")
        .map((genre) => genre.normalize("NFKC").trim().toLocaleLowerCase("en-US"))
        .filter(Boolean),
    ),
  ].sort();
}

function normalizeExternalIdentifiers(value: unknown): NormalizedExternalIdentifier[] {
  if (!Array.isArray(value)) return [];
  const identifiers: NormalizedExternalIdentifier[] = [];

  for (const item of value) {
    const record = asObject(item);
    const source = readString(record?.source)?.toLocaleLowerCase("en-US");
    if (!source) continue;
    const rawIdentifiers = Array.isArray(record?.identifier) ? record.identifier : [record?.identifier];
    for (const rawIdentifier of rawIdentifiers) {
      const identifier = readString(rawIdentifier);
      if (identifier) identifiers.push({ source, identifier });
    }
  }

  return uniqueExternalIdentifiers(identifiers);
}

function uniqueExternalIdentifiers(identifiers: NormalizedExternalIdentifier[]): NormalizedExternalIdentifier[] {
  const byKey = new Map<string, NormalizedExternalIdentifier>();
  for (const identifier of identifiers) {
    byKey.set(`${identifier.source}|${identifier.identifier}`, identifier);
  }
  return [...byKey.values()].sort(
    (left, right) => left.source.localeCompare(right.source) || left.identifier.localeCompare(right.identifier),
  );
}

function readImageUrl(value: unknown): string | undefined {
  const direct = readString(value);
  if (direct) return direct;
  const record = asObject(value);
  return readString(record?.url) ?? readString(record?.contentUrl);
}

function normalizeDisplayText(value: string): string {
  const normalized = value.normalize("NFKC").replace(/\s+/g, " ").trim();
  if (!normalized) throw new Error("JamBase display text is empty.");
  return normalized;
}

function expectDate(value: unknown, label: string): string {
  const date = expectString(value, label);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error(`${label} must be an ISO calendar date.`);
  return date;
}

function expectPositiveInteger(value: unknown, label: string): number {
  const number = readPositiveInteger(value);
  if (number === undefined) throw new Error(`${label} must be a positive integer.`);
  return number;
}

function readPositiveInteger(value: unknown): number | undefined {
  return typeof value === "number" && Number.isInteger(value) && value > 0 ? value : undefined;
}

function expectArray(value: unknown, label: string): unknown[] {
  if (!Array.isArray(value)) throw new Error(`${label} must be an array.`);
  return value;
}

function expectObject(value: unknown, label: string): Record<string, unknown> {
  const record = asObject(value);
  if (!record) throw new Error(`${label} must be an object.`);
  return record;
}

function asObject(value: unknown): Record<string, unknown> | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

function expectString(value: unknown, label: string): string {
  const string = readString(value);
  if (!string) throw new Error(`${label} must be a non-empty string.`);
  return string;
}

function readString(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed || undefined;
}
