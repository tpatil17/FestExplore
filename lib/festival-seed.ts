import type {
  Anchor,
  FestivalSet,
  MemberPreference,
  ParticipantPath,
  Stage,
  WalkEdge,
} from "./planning";

export const outsideLandsStages: Stage[] = [
  { id: "lands-end", name: "Lands End", coordinate: { x: 18, y: 35 } },
  { id: "twin-peaks", name: "Twin Peaks", coordinate: { x: 82, y: 30 } },
  { id: "sutro", name: "Sutro", coordinate: { x: 64, y: 75 } },
];

export const outsideLandsSets: FestivalSet[] = [
  { id: "kaytranada", artist: "Kaytranada", stageId: "lands-end", startsAt: "15:00", endsAt: "15:50" },
  { id: "subtronics", artist: "Subtronics", stageId: "twin-peaks", startsAt: "16:15", endsAt: "17:00" },
  { id: "wet-leg", artist: "Wet Leg", stageId: "lands-end", startsAt: "16:20", endsAt: "17:05" },
  { id: "charli", artist: "Charli xcx", stageId: "lands-end", startsAt: "17:45", endsAt: "18:50" },
  { id: "griz", artist: "GRiZ", stageId: "twin-peaks", startsAt: "19:10", endsAt: "20:00" },
];

export const outsideLandsAnchors: Anchor[] = [
  {
    id: "taste-food-court",
    name: "Taste of the Bay Food Court",
    kind: "food",
    coordinate: { x: 52, y: 34 },
    utilityValue: 1,
    visibility: 0.95,
    crowdLevel: 0.35,
  },
  {
    id: "polo-water",
    name: "Polo Field Water Station",
    kind: "water",
    coordinate: { x: 58, y: 58 },
    utilityValue: 0.78,
    visibility: 0.8,
    crowdLevel: 0.2,
  },
  {
    id: "windmill",
    name: "Dutch Windmill",
    kind: "landmark",
    coordinate: { x: 38, y: 60 },
    utilityValue: 0.45,
    visibility: 1,
    crowdLevel: 0.28,
  },
  {
    id: "lands-water",
    name: "Lands End Water Station",
    kind: "water",
    coordinate: { x: 26, y: 40 },
    utilityValue: 0.72,
    visibility: 0.82,
    crowdLevel: 0.25,
  },
];

export const outsideLandsWalkingEdges: WalkEdge[] = [
  { from: "twin-peaks", to: "taste-food-court", minutes: 3 },
  { from: "lands-end", to: "taste-food-court", minutes: 4 },
  { from: "taste-food-court", to: "polo-water", minutes: 4 },
  { from: "taste-food-court", to: "windmill", minutes: 7 },
  { from: "taste-food-court", to: "lands-water", minutes: 6 },
  { from: "polo-water", to: "twin-peaks", minutes: 7 },
  { from: "polo-water", to: "lands-end", minutes: 9 },
  { from: "windmill", to: "lands-end", minutes: 7 },
  { from: "windmill", to: "twin-peaks", minutes: 11 },
  { from: "lands-water", to: "lands-end", minutes: 2 },
  { from: "lands-water", to: "twin-peaks", minutes: 13 },
];

export const demoPreferences: MemberPreference[] = [
  { memberId: "Alex", setId: "subtronics", level: "must" },
  { memberId: "Alex", setId: "wet-leg", level: "skip" },
  { memberId: "Alex", setId: "charli", level: "must" },
  { memberId: "Sam", setId: "subtronics", level: "skip" },
  { memberId: "Sam", setId: "wet-leg", level: "must" },
  { memberId: "Sam", setId: "charli", level: "must" },
  { memberId: "Chris", setId: "subtronics", level: "skip" },
  { memberId: "Chris", setId: "wet-leg", level: "must" },
  { memberId: "Chris", setId: "charli", level: "interested" },
];

export const demoSplitPaths: ParticipantPath[] = [
  { memberId: "Alex", endSetId: "subtronics" },
  { memberId: "Sam", endSetId: "wet-leg" },
  { memberId: "Chris", endSetId: "wet-leg" },
];
