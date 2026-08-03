import type { Anchor, Coordinate, WalkEdge } from "./planning";

export type LocationSource = "simulation" | "browser";
export type MovementStatus = "on_track" | "late" | "moving_away" | "arrived";

export type LocationSample = Coordinate & {
  festivalMinute: number;
  accuracyMapUnits?: number;
};

export type MovementAnalysis = {
  status: MovementStatus;
  distanceToDestination: number;
  previousDistanceToDestination: number | null;
  etaMinutes: number;
  minutesUntilDue: number;
  isLate: boolean;
  isMovingAway: boolean;
  needsIntentPrompt: boolean;
  promptReason: "late" | "moving_away" | null;
  prompt: string | null;
};

export type LiveParticipant = {
  memberId: string;
  coordinate: Coordinate;
  availableAtMinute: number;
};

export type LiveRendezvousCandidate = {
  anchorId: string;
  anchorName: string;
  rendezvousAt: string;
  walkingMinutesByMember: Record<string, number>;
  walkToNextSetMinutes: number;
  usableBufferMinutes: number;
  score: number;
};

export type LiveRendezvousResult =
  | {
      status: "recommended";
      recommendation: LiveRendezvousCandidate;
      alternatives: LiveRendezvousCandidate[];
    }
  | {
      status: "no-feasible-rendezvous";
      reason: string;
    };

export type LiveRendezvousInput = {
  participants: LiveParticipant[];
  nextSetArtist: string;
  nextSetStartsAt: string;
  nextStageId: string;
  anchors: Anchor[];
  walkingEdges: WalkEdge[];
  minBufferMinutes?: number;
  mapUnitsPerWalkingMinute?: number;
};

export const DEMO_RENDEZVOUS_MINUTE = 17 * 60 + 10;
export const MAP_UNITS_PER_WALKING_MINUTE = 9;

export const simulationRoute = [
  { label: "At Twin Peaks", x: 82, y: 30, festivalMinute: 17 * 60 },
  { label: "Heading to Taste of the Bay", x: 68, y: 32, festivalMinute: 17 * 60 + 3 },
  { label: "Almost halfway", x: 61, y: 33, festivalMinute: 17 * 60 + 6 },
  { label: "Direction changed", x: 92, y: 18, festivalMinute: 17 * 60 + 8 },
] as const;

type Graph = Map<string, Array<{ nodeId: string; minutes: number }>>;

function distance(left: Coordinate, right: Coordinate): number {
  return Math.hypot(left.x - right.x, left.y - right.y);
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(Math.max(value, minimum), maximum);
}

function roundUpToFive(minutes: number): number {
  return Math.ceil(minutes / 5) * 5;
}

export function festivalTimeToMinutes(time: string): number {
  const match = /^(\d{1,2}):(\d{2})$/.exec(time);
  if (!match) throw new Error(`Invalid festival time "${time}".`);
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) throw new Error(`Invalid festival time "${time}".`);
  return hours * 60 + minutes;
}

export function minutesToFestivalTime(minutes: number): string {
  const normalized = ((minutes % 1440) + 1440) % 1440;
  return `${String(Math.floor(normalized / 60)).padStart(2, "0")}:${String(normalized % 60).padStart(2, "0")}`;
}

export function analyzeMovement(input: {
  previous: LocationSample | null;
  current: LocationSample;
  destination: Coordinate;
  dueAtMinute: number;
  mapUnitsPerWalkingMinute?: number;
}): MovementAnalysis {
  const speed = input.mapUnitsPerWalkingMinute ?? MAP_UNITS_PER_WALKING_MINUTE;
  if (!Number.isFinite(speed) || speed <= 0) throw new Error("Walking speed must be positive.");
  if (input.current.festivalMinute < 0 || input.current.festivalMinute >= 1440) {
    throw new Error("Festival minute must fall within one day.");
  }

  const currentDistance = distance(input.current, input.destination);
  const previousDistance = input.previous ? distance(input.previous, input.destination) : null;
  const movementNoise = Math.max(1.5, input.current.accuracyMapUnits ?? 0);
  const isMovingAway = previousDistance !== null && currentDistance - previousDistance > movementNoise;
  const etaMinutes = Math.max(0, Math.ceil(currentDistance / speed));
  const minutesUntilDue = input.dueAtMinute - input.current.festivalMinute;
  const isLate = etaMinutes > Math.max(0, minutesUntilDue);
  const arrived = currentDistance <= 3;
  const status: MovementStatus = arrived
    ? "arrived"
    : isMovingAway
      ? "moving_away"
      : isLate
        ? "late"
        : "on_track";
  const promptReason = isMovingAway ? "moving_away" : isLate ? "late" : null;
  const prompt = promptReason === "moving_away"
    ? isLate
      ? "You appear to be moving away from the meetup and may arrive late. What would you like the group to plan for?"
      : "You appear to be moving away from the meetup. Are you still heading there?"
    : promptReason === "late"
      ? "Your current walking ETA is later than the meetup time. What would you like the group to plan for?"
      : null;

  return {
    status,
    distanceToDestination: Number(currentDistance.toFixed(2)),
    previousDistanceToDestination: previousDistance === null ? null : Number(previousDistance.toFixed(2)),
    etaMinutes,
    minutesUntilDue,
    isLate,
    isMovingAway,
    needsIntentPrompt: promptReason !== null,
    promptReason,
    prompt,
  };
}

function buildGraph(edges: WalkEdge[]): Graph {
  const graph: Graph = new Map();
  const add = (from: string, to: string, minutes: number) => {
    const neighbors = graph.get(from) ?? [];
    neighbors.push({ nodeId: to, minutes });
    graph.set(from, neighbors);
  };
  for (const edge of edges) {
    if (!Number.isFinite(edge.minutes) || edge.minutes <= 0) {
      throw new Error(`Walking edge ${edge.from} → ${edge.to} must have a positive duration.`);
    }
    add(edge.from, edge.to, edge.minutes);
    add(edge.to, edge.from, edge.minutes);
  }
  return graph;
}

function shortestWalkingMinutes(graph: Graph, from: string, to: string): number {
  if (from === to) return 0;
  const distances = new Map<string, number>([[from, 0]]);
  const visited = new Set<string>();

  while (true) {
    const next = [...distances.entries()]
      .filter(([nodeId]) => !visited.has(nodeId))
      .sort((left, right) => left[1] - right[1] || left[0].localeCompare(right[0]))[0];
    if (!next) return Number.POSITIVE_INFINITY;
    const [nodeId, currentDistance] = next;
    if (nodeId === to) return currentDistance;
    visited.add(nodeId);
    for (const neighbor of graph.get(nodeId) ?? []) {
      const candidate = currentDistance + neighbor.minutes;
      if (candidate < (distances.get(neighbor.nodeId) ?? Number.POSITIVE_INFINITY)) {
        distances.set(neighbor.nodeId, candidate);
      }
    }
  }
}

export function recommendLiveRendezvous(input: LiveRendezvousInput): LiveRendezvousResult {
  if (input.participants.length === 0) throw new Error("At least one live participant is required.");
  const minBufferMinutes = input.minBufferMinutes ?? 10;
  const speed = input.mapUnitsPerWalkingMinute ?? MAP_UNITS_PER_WALKING_MINUTE;
  if (minBufferMinutes < 0 || speed <= 0) throw new Error("Live rendezvous constraints must be positive.");

  const nextSetMinute = festivalTimeToMinutes(input.nextSetStartsAt);
  const graph = buildGraph(input.walkingEdges);
  const candidates: LiveRendezvousCandidate[] = [];

  for (const anchor of [...input.anchors].sort((left, right) => left.id.localeCompare(right.id))) {
    const walkingMinutesByMember: Record<string, number> = {};
    const arrivals = input.participants.map((participant) => {
      const walkMinutes = Math.max(1, Math.ceil(distance(participant.coordinate, anchor.coordinate) / speed));
      walkingMinutesByMember[participant.memberId] = walkMinutes;
      return participant.availableAtMinute + walkMinutes;
    });
    const walkToNextSetMinutes = shortestWalkingMinutes(graph, anchor.id, input.nextStageId);
    if (!Number.isFinite(walkToNextSetMinutes)) continue;

    const rendezvousMinute = roundUpToFive(Math.max(...arrivals));
    const usableBufferMinutes = nextSetMinute - rendezvousMinute - walkToNextSetMinutes;
    if (usableBufferMinutes < minBufferMinutes) continue;

    const walks = Object.values(walkingMinutesByMember);
    const walkSpread = Math.max(...walks) - Math.min(...walks);
    const score = Number((
      clamp(usableBufferMinutes, 0, 30)
      + clamp(anchor.utilityValue, 0, 1) * 20
      + clamp(anchor.visibility, 0, 1) * 12
      + clamp(12 - walkToNextSetMinutes * 1.5, 0, 12)
      - walkSpread * 2
      - clamp(anchor.crowdLevel, 0, 1) * 8
    ).toFixed(2));

    candidates.push({
      anchorId: anchor.id,
      anchorName: anchor.name,
      rendezvousAt: minutesToFestivalTime(rendezvousMinute),
      walkingMinutesByMember,
      walkToNextSetMinutes,
      usableBufferMinutes,
      score,
    });
  }

  candidates.sort((left, right) => right.score - left.score || left.anchorId.localeCompare(right.anchorId));
  if (candidates.length === 0) {
    return {
      status: "no-feasible-rendezvous",
      reason: `No meetup leaves a ${minBufferMinutes}-minute buffer before ${input.nextSetArtist}.`,
    };
  }
  return { status: "recommended", recommendation: candidates[0], alternatives: candidates.slice(1) };
}

export function gpsToFestivalCoordinate(latitude: number, longitude: number): {
  coordinate: Coordinate;
  accuracyMapUnitsPerMeter: number;
  isInsideFestivalBounds: boolean;
} {
  const bounds = {
    north: 37.775,
    south: 37.758,
    west: -122.51,
    east: -122.455,
  } as const;
  const rawX = ((longitude - bounds.west) / (bounds.east - bounds.west)) * 100;
  const rawY = ((bounds.north - latitude) / (bounds.north - bounds.south)) * 100;
  return {
    coordinate: { x: clamp(rawX, 0, 100), y: clamp(rawY, 0, 100) },
    accuracyMapUnitsPerMeter: 100 / 4800,
    isInsideFestivalBounds: rawX >= 0 && rawX <= 100 && rawY >= 0 && rawY <= 100,
  };
}
