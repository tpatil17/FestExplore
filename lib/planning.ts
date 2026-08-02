export type PreferenceLevel = "must" | "interested" | "skip";

export type Coordinate = {
  x: number;
  y: number;
};

export type Stage = {
  id: string;
  name: string;
  coordinate: Coordinate;
};

export type AnchorKind = "food" | "water" | "restroom" | "landmark";

export type Anchor = {
  id: string;
  name: string;
  kind: AnchorKind;
  coordinate: Coordinate;
  utilityValue: number;
  visibility: number;
  crowdLevel: number;
};

export type FestivalSet = {
  id: string;
  artist: string;
  stageId: string;
  startsAt: string;
  endsAt: string;
};

export type WalkEdge = {
  from: string;
  to: string;
  minutes: number;
};

export type MemberPreference = {
  memberId: string;
  setId: string;
  level: PreferenceLevel;
};

export type SplitConflict = {
  setIds: [string, string];
  window: { startsAt: string; endsAt: string };
  paths: Array<{
    setId: string;
    memberIds: string[];
  }>;
};

export type ParticipantPath = {
  memberId: string;
  endSetId: string;
};

export type ScoreBreakdown = {
  scheduleFit: number;
  walkingFairness: number;
  utilityValue: number;
  landmarkVisibility: number;
  nextSetReadiness: number;
  crowdPenalty: number;
  missedSetPenalty: number;
  total: number;
};

export type RendezvousCandidate = {
  anchorId: string;
  anchorName: string;
  anchorKind: AnchorKind;
  coordinate: Coordinate;
  rendezvousAt: string;
  walkingMinutesByMember: Record<string, number>;
  arrivalAtByMember: Record<string, string>;
  walkToNextSetMinutes: number;
  usableBufferMinutes: number;
  score: ScoreBreakdown;
  explanation: string;
};

export type RejectedCandidate = {
  anchorId: string;
  anchorName: string;
  reason: "unreachable" | "insufficient-buffer";
  usableBufferMinutes: number | null;
};

export type RendezvousResult =
  | {
      status: "recommended";
      recommendation: RendezvousCandidate;
      alternatives: RendezvousCandidate[];
      rejectedCandidates: RejectedCandidate[];
    }
  | {
      status: "no-feasible-rendezvous";
      reason: string;
      rejectedCandidates: RejectedCandidate[];
    };

export type RendezvousInput = {
  participants: ParticipantPath[];
  nextSharedSetId: string;
  sets: FestivalSet[];
  stages: Stage[];
  anchors: Anchor[];
  walkingEdges: WalkEdge[];
  minBufferMinutes?: number;
};

type Graph = Map<string, Array<{ nodeId: string; minutes: number }>>;

const SCORE_WEIGHTS = {
  scheduleFit: 30,
  walkingFairness: 20,
  utilityValue: 20,
  landmarkVisibility: 15,
  nextSetReadiness: 20,
  crowdPenalty: 10,
} as const;

function timeToMinutes(time: string): number {
  const match = /^(\d{1,2}):(\d{2})$/.exec(time);
  if (!match) {
    throw new Error(`Invalid time "${time}". Expected HH:MM.`);
  }

  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) {
    throw new Error(`Invalid time "${time}". Expected a valid 24-hour time.`);
  }

  return hours * 60 + minutes;
}

function minutesToTime(minutes: number): string {
  const normalized = ((minutes % 1440) + 1440) % 1440;
  return `${String(Math.floor(normalized / 60)).padStart(2, "0")}:${String(normalized % 60).padStart(2, "0")}`;
}

function roundUpToFiveMinutes(minutes: number): number {
  return Math.ceil(minutes / 5) * 5;
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(Math.max(value, minimum), maximum);
}

function euclideanDistance(a: Coordinate, b: Coordinate): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function overlaps(left: FestivalSet, right: FestivalSet): boolean {
  return timeToMinutes(left.startsAt) < timeToMinutes(right.endsAt)
    && timeToMinutes(right.startsAt) < timeToMinutes(left.endsAt);
}

function buildGraph(edges: WalkEdge[]): Graph {
  const graph: Graph = new Map();

  function addEdge(from: string, to: string, minutes: number) {
    const neighbors = graph.get(from) ?? [];
    neighbors.push({ nodeId: to, minutes });
    neighbors.sort((left, right) => left.nodeId.localeCompare(right.nodeId));
    graph.set(from, neighbors);
  }

  for (const edge of edges) {
    if (!Number.isFinite(edge.minutes) || edge.minutes <= 0) {
      throw new Error(`Walking edge ${edge.from} → ${edge.to} must have a positive duration.`);
    }
    addEdge(edge.from, edge.to, edge.minutes);
    addEdge(edge.to, edge.from, edge.minutes);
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
    const [nodeId, distance] = next;
    if (nodeId === to) return distance;
    visited.add(nodeId);

    for (const neighbor of graph.get(nodeId) ?? []) {
      const candidateDistance = distance + neighbor.minutes;
      if (candidateDistance < (distances.get(neighbor.nodeId) ?? Number.POSITIVE_INFINITY)) {
        distances.set(neighbor.nodeId, candidateDistance);
      }
    }
  }
}

function participantMidpoint(paths: ParticipantPath[], setsById: Map<string, FestivalSet>, stagesById: Map<string, Stage>): Coordinate {
  const coordinates = paths.map((path) => {
    const set = setsById.get(path.endSetId);
    if (!set) throw new Error(`Unknown endpoint set "${path.endSetId}" for ${path.memberId}.`);
    const stage = stagesById.get(set.stageId);
    if (!stage) throw new Error(`Unknown stage "${set.stageId}" for set "${set.id}".`);
    return stage.coordinate;
  });

  return {
    x: coordinates.reduce((sum, coordinate) => sum + coordinate.x, 0) / coordinates.length,
    y: coordinates.reduce((sum, coordinate) => sum + coordinate.y, 0) / coordinates.length,
  };
}

export function detectConflicts(sets: FestivalSet[], preferences: MemberPreference[]): SplitConflict[] {
  const mustSeeBySet = new Map<string, string[]>();
  for (const preference of preferences) {
    if (preference.level !== "must") continue;
    const members = mustSeeBySet.get(preference.setId) ?? [];
    if (!members.includes(preference.memberId)) members.push(preference.memberId);
    members.sort();
    mustSeeBySet.set(preference.setId, members);
  }

  const sortedSets = [...sets].sort(
    (left, right) => timeToMinutes(left.startsAt) - timeToMinutes(right.startsAt) || left.id.localeCompare(right.id),
  );
  const conflicts: SplitConflict[] = [];

  for (let leftIndex = 0; leftIndex < sortedSets.length; leftIndex += 1) {
    for (let rightIndex = leftIndex + 1; rightIndex < sortedSets.length; rightIndex += 1) {
      const left = sortedSets[leftIndex];
      const right = sortedSets[rightIndex];
      if (!overlaps(left, right)) continue;

      const leftMembers = mustSeeBySet.get(left.id) ?? [];
      const rightMembers = mustSeeBySet.get(right.id) ?? [];
      const leftOnly = leftMembers.filter((memberId) => !rightMembers.includes(memberId));
      const rightOnly = rightMembers.filter((memberId) => !leftMembers.includes(memberId));
      if (leftOnly.length === 0 || rightOnly.length === 0) continue;

      conflicts.push({
        setIds: [left.id, right.id],
        window: {
          startsAt: minutesToTime(Math.max(timeToMinutes(left.startsAt), timeToMinutes(right.startsAt))),
          endsAt: minutesToTime(Math.min(timeToMinutes(left.endsAt), timeToMinutes(right.endsAt))),
        },
        paths: [
          { setId: left.id, memberIds: leftOnly },
          { setId: right.id, memberIds: rightOnly },
        ],
      });
    }
  }

  return conflicts;
}

export function recommendRendezvous(input: RendezvousInput): RendezvousResult {
  const minBufferMinutes = input.minBufferMinutes ?? 10;
  if (input.participants.length === 0) throw new Error("At least one participant path is required.");
  if (minBufferMinutes < 0) throw new Error("Minimum buffer cannot be negative.");

  const setsById = new Map(input.sets.map((set) => [set.id, set]));
  const stagesById = new Map(input.stages.map((stage) => [stage.id, stage]));
  const nextSet = setsById.get(input.nextSharedSetId);
  if (!nextSet) throw new Error(`Unknown next shared set "${input.nextSharedSetId}".`);
  const nextStage = stagesById.get(nextSet.stageId);
  if (!nextStage) throw new Error(`Unknown stage "${nextSet.stageId}" for next shared set.`);

  const graph = buildGraph(input.walkingEdges);
  const midpoint = participantMidpoint(input.participants, setsById, stagesById);
  const rejectedCandidates: RejectedCandidate[] = [];
  const viableCandidates: RendezvousCandidate[] = [];

  for (const anchor of [...input.anchors].sort((left, right) => left.id.localeCompare(right.id))) {
    const walkingMinutesByMember: Record<string, number> = {};
    const arrivalAtByMember: Record<string, string> = {};
    const arrivalMinutes: number[] = [];

    for (const participant of input.participants) {
      const endpointSet = setsById.get(participant.endSetId);
      if (!endpointSet) throw new Error(`Unknown endpoint set "${participant.endSetId}" for ${participant.memberId}.`);
      const walkMinutes = shortestWalkingMinutes(graph, endpointSet.stageId, anchor.id);
      walkingMinutesByMember[participant.memberId] = walkMinutes;
      const arrival = timeToMinutes(endpointSet.endsAt) + walkMinutes;
      arrivalMinutes.push(arrival);
      arrivalAtByMember[participant.memberId] = minutesToTime(arrival);
    }

    const walkToNextSetMinutes = shortestWalkingMinutes(graph, anchor.id, nextStage.id);
    if (
      arrivalMinutes.some((arrival) => !Number.isFinite(arrival))
      || !Number.isFinite(walkToNextSetMinutes)
    ) {
      rejectedCandidates.push({
        anchorId: anchor.id,
        anchorName: anchor.name,
        reason: "unreachable",
        usableBufferMinutes: null,
      });
      continue;
    }

    const rendezvousMinutes = roundUpToFiveMinutes(Math.max(...arrivalMinutes));
    const usableBufferMinutes = timeToMinutes(nextSet.startsAt) - rendezvousMinutes - walkToNextSetMinutes;
    if (usableBufferMinutes < minBufferMinutes) {
      rejectedCandidates.push({
        anchorId: anchor.id,
        anchorName: anchor.name,
        reason: "insufficient-buffer",
        usableBufferMinutes,
      });
      continue;
    }

    const walkingTimes = Object.values(walkingMinutesByMember);
    const walkSpread = Math.max(...walkingTimes) - Math.min(...walkingTimes);
    const midpointDistance = euclideanDistance(midpoint, anchor.coordinate);
    const score: ScoreBreakdown = {
      scheduleFit: clamp((usableBufferMinutes / 25) * SCORE_WEIGHTS.scheduleFit, 0, SCORE_WEIGHTS.scheduleFit),
      walkingFairness: clamp(SCORE_WEIGHTS.walkingFairness - walkSpread * 3 - midpointDistance * 0.1, 0, SCORE_WEIGHTS.walkingFairness),
      utilityValue: clamp(anchor.utilityValue, 0, 1) * SCORE_WEIGHTS.utilityValue,
      landmarkVisibility: clamp(anchor.visibility, 0, 1) * SCORE_WEIGHTS.landmarkVisibility,
      nextSetReadiness: clamp(SCORE_WEIGHTS.nextSetReadiness - walkToNextSetMinutes * 1.5, 0, SCORE_WEIGHTS.nextSetReadiness),
      crowdPenalty: clamp(anchor.crowdLevel, 0, 1) * SCORE_WEIGHTS.crowdPenalty,
      missedSetPenalty: 0,
      total: 0,
    };
    score.total = Number((
      score.scheduleFit
      + score.walkingFairness
      + score.utilityValue
      + score.landmarkVisibility
      + score.nextSetReadiness
      - score.crowdPenalty
      - score.missedSetPenalty
    ).toFixed(2));

    const slowestWalk = Math.max(...walkingTimes);
    const fastestWalk = Math.min(...walkingTimes);
    viableCandidates.push({
      anchorId: anchor.id,
      anchorName: anchor.name,
      anchorKind: anchor.kind,
      coordinate: anchor.coordinate,
      rendezvousAt: minutesToTime(rendezvousMinutes),
      walkingMinutesByMember,
      arrivalAtByMember,
      walkToNextSetMinutes,
      usableBufferMinutes,
      score,
      explanation: `${anchor.name} keeps walks between ${fastestWalk} and ${slowestWalk} minutes, leaves ${usableBufferMinutes} minutes before ${nextSet.artist}, and adds a useful ${anchor.kind} stop.`,
    });
  }

  viableCandidates.sort(
    (left, right) => right.score.total - left.score.total || left.anchorId.localeCompare(right.anchorId),
  );

  if (viableCandidates.length === 0) {
    return {
      status: "no-feasible-rendezvous",
      reason: `No anchor leaves the required ${minBufferMinutes}-minute safety buffer before ${nextSet.artist}.`,
      rejectedCandidates,
    };
  }

  return {
    status: "recommended",
    recommendation: viableCandidates[0],
    alternatives: viableCandidates.slice(1),
    rejectedCandidates,
  };
}

export function formatFestivalTime(time: string): string {
  const minutes = timeToMinutes(time);
  const hours = Math.floor(minutes / 60);
  const displayHour = hours % 12 || 12;
  return `${displayHour}:${String(minutes % 60).padStart(2, "0")} ${hours >= 12 ? "PM" : "AM"}`;
}
