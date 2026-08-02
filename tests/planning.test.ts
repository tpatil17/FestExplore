import assert from "node:assert/strict";
import test from "node:test";

import {
  demoPreferences,
  demoSplitPaths,
  outsideLandsAnchors,
  outsideLandsSets,
  outsideLandsStages,
  outsideLandsWalkingEdges,
} from "../lib/festival-seed.ts";
import { detectConflicts, recommendRendezvous } from "../lib/planning.ts";

test("detects the overlapping non-negotiable split conflict", () => {
  const conflicts = detectConflicts(outsideLandsSets, demoPreferences);

  assert.equal(conflicts.length, 1);
  assert.deepEqual(conflicts[0], {
    setIds: ["subtronics", "wet-leg"],
    window: { startsAt: "16:20", endsAt: "17:00" },
    paths: [
      { setId: "subtronics", memberIds: ["Alex"] },
      { setId: "wet-leg", memberIds: ["Chris", "Sam"] },
    ],
  });
});

test("rejects every anchor when the next set leaves too little buffer", () => {
  const compressedSchedule = outsideLandsSets.map((set) =>
    set.id === "charli" ? { ...set, startsAt: "17:15" } : set,
  );

  const result = recommendRendezvous({
    participants: demoSplitPaths,
    nextSharedSetId: "charli",
    sets: compressedSchedule,
    stages: outsideLandsStages,
    anchors: outsideLandsAnchors,
    walkingEdges: outsideLandsWalkingEdges,
    minBufferMinutes: 10,
  });

  assert.equal(result.status, "no-feasible-rendezvous");
  assert.match(result.reason, /10-minute safety buffer/);
  assert.equal(result.rejectedCandidates.length, outsideLandsAnchors.length);
  assert.ok(result.rejectedCandidates.every((candidate) => candidate.reason === "insufficient-buffer"));
});

test("recommends Taste of the Bay with fair walks and a useful buffer", () => {
  const result = recommendRendezvous({
    participants: demoSplitPaths,
    nextSharedSetId: "charli",
    sets: outsideLandsSets,
    stages: outsideLandsStages,
    anchors: outsideLandsAnchors,
    walkingEdges: outsideLandsWalkingEdges,
    minBufferMinutes: 10,
  });

  assert.equal(result.status, "recommended");
  assert.equal(result.recommendation.anchorId, "taste-food-court");
  assert.equal(result.recommendation.rendezvousAt, "17:10");
  assert.deepEqual(result.recommendation.walkingMinutesByMember, {
    Alex: 3,
    Sam: 4,
    Chris: 4,
  });
  assert.equal(result.recommendation.walkToNextSetMinutes, 4);
  assert.equal(result.recommendation.usableBufferMinutes, 31);
  assert.match(result.recommendation.explanation, /Taste of the Bay/);
  assert.ok(result.recommendation.score.total > result.alternatives[0].score.total);
});
