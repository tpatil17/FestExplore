import assert from "node:assert/strict";
import test from "node:test";

import {
  DEMO_RENDEZVOUS_MINUTE,
  analyzeMovement,
  recommendLiveRendezvous,
} from "../lib/location.ts";
import {
  outsideLandsAnchors,
  outsideLandsWalkingEdges,
} from "../lib/festival-seed.ts";

const destination = { x: 52, y: 34 };

test("keeps an approaching member on track", () => {
  const result = analyzeMovement({
    previous: { x: 82, y: 30, festivalMinute: 17 * 60 },
    current: { x: 68, y: 32, festivalMinute: 17 * 60 + 3 },
    destination,
    dueAtMinute: DEMO_RENDEZVOUS_MINUTE,
  });

  assert.equal(result.status, "on_track");
  assert.equal(result.isMovingAway, false);
  assert.equal(result.isLate, false);
  assert.equal(result.needsIntentPrompt, false);
});

test("detects a member moving away and becoming late", () => {
  const result = analyzeMovement({
    previous: { x: 61, y: 33, festivalMinute: 17 * 60 + 6 },
    current: { x: 92, y: 18, festivalMinute: 17 * 60 + 8 },
    destination,
    dueAtMinute: DEMO_RENDEZVOUS_MINUTE,
  });

  assert.equal(result.status, "moving_away");
  assert.equal(result.isMovingAway, true);
  assert.equal(result.isLate, true);
  assert.equal(result.promptReason, "moving_away");
  assert.match(result.prompt ?? "", /What would you like/);
});

test("detects an insufficient time buffer as late without guessing intent", () => {
  const result = analyzeMovement({
    previous: { x: 64, y: 33, festivalMinute: 17 * 60 + 7 },
    current: { x: 63, y: 33, festivalMinute: 17 * 60 + 9 },
    destination,
    dueAtMinute: DEMO_RENDEZVOUS_MINUTE,
  });

  assert.equal(result.status, "late");
  assert.equal(result.isMovingAway, false);
  assert.equal(result.isLate, true);
  assert.equal(result.promptReason, "late");
});

test("recalculates a feasible rendezvous from live member coordinates", () => {
  const result = recommendLiveRendezvous({
    participants: [
      { memberId: "Alex", coordinate: { x: 92, y: 18 }, availableAtMinute: 17 * 60 + 18 },
      { memberId: "Sam", coordinate: { x: 18, y: 35 }, availableAtMinute: 17 * 60 + 8 },
      { memberId: "Chris", coordinate: { x: 18, y: 35 }, availableAtMinute: 17 * 60 + 8 },
    ],
    nextSetArtist: "Charli xcx",
    nextSetStartsAt: "17:45",
    nextStageId: "lands-end",
    anchors: outsideLandsAnchors,
    walkingEdges: outsideLandsWalkingEdges,
    minBufferMinutes: 10,
  });

  assert.equal(result.status, "recommended");
  assert.equal(result.recommendation.anchorId, "taste-food-court");
  assert.equal(result.recommendation.rendezvousAt, "17:25");
  assert.ok(result.recommendation.usableBufferMinutes >= 10);
});
