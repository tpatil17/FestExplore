export const DEMO_FESTIVAL_SLUG = "outside-lands-2026-friday";
export const DEMO_GROUP_SLUG = "golden-hour-crew";

export const stages = [
  { externalKey: "lands-end", name: "Lands End", x: 18, y: 35 },
  { externalKey: "twin-peaks", name: "Twin Peaks", x: 82, y: 30 },
  { externalKey: "sutro", name: "Sutro", x: 64, y: 75 },
] as const;

export const festivalSets = [
  { externalKey: "kaytranada", artist: "Kaytranada", stageKey: "lands-end", startsAt: "15:00", endsAt: "15:50", genres: ["electronic", "groove"] },
  { externalKey: "subtronics", artist: "Subtronics", stageKey: "twin-peaks", startsAt: "16:15", endsAt: "17:00", genres: ["bass", "electronic"] },
  { externalKey: "wet-leg", artist: "Wet Leg", stageKey: "lands-end", startsAt: "16:20", endsAt: "17:05", genres: ["indie", "dance"] },
  { externalKey: "charli", artist: "Charli xcx", stageKey: "lands-end", startsAt: "17:45", endsAt: "18:50", genres: ["pop"] },
  { externalKey: "griz", artist: "GRiZ", stageKey: "twin-peaks", startsAt: "19:10", endsAt: "20:00", genres: ["electronic", "soul"] },
] as const;

export const anchors = [
  { externalKey: "taste-food-court", name: "Taste of the Bay Food Court", kind: "food" as const, x: 52, y: 34, utilityValue: 1, visibility: 0.95, crowdLevel: 0.35 },
  { externalKey: "polo-water", name: "Polo Field Water Station", kind: "water" as const, x: 58, y: 58, utilityValue: 0.78, visibility: 0.8, crowdLevel: 0.2 },
  { externalKey: "windmill", name: "Dutch Windmill", kind: "landmark" as const, x: 38, y: 60, utilityValue: 0.45, visibility: 1, crowdLevel: 0.28 },
  { externalKey: "lands-water", name: "Lands End Water Station", kind: "water" as const, x: 26, y: 40, utilityValue: 0.72, visibility: 0.82, crowdLevel: 0.25 },
] as const;

export const walkingEdges = [
  { fromNodeKey: "twin-peaks", toNodeKey: "taste-food-court", minutes: 3 },
  { fromNodeKey: "lands-end", toNodeKey: "taste-food-court", minutes: 4 },
  { fromNodeKey: "taste-food-court", toNodeKey: "polo-water", minutes: 4 },
  { fromNodeKey: "taste-food-court", toNodeKey: "windmill", minutes: 7 },
  { fromNodeKey: "taste-food-court", toNodeKey: "lands-water", minutes: 6 },
  { fromNodeKey: "polo-water", toNodeKey: "twin-peaks", minutes: 7 },
  { fromNodeKey: "polo-water", toNodeKey: "lands-end", minutes: 9 },
  { fromNodeKey: "windmill", toNodeKey: "lands-end", minutes: 7 },
  { fromNodeKey: "windmill", toNodeKey: "twin-peaks", minutes: 11 },
  { fromNodeKey: "lands-water", toNodeKey: "lands-end", minutes: 2 },
  { fromNodeKey: "lands-water", toNodeKey: "twin-peaks", minutes: 13 },
] as const;

export const members = [
  { memberKey: "alex", name: "Alex", initials: "AL", color: "amber" as const, status: "Twin Peaks" },
  { memberKey: "sam", name: "Sam", initials: "SA", color: "violet" as const, status: "Lands End" },
  { memberKey: "chris", name: "Chris", initials: "CH", color: "cyan" as const, status: "Lands End" },
] as const;

export const preferences = [
  { memberKey: "alex", setKey: "kaytranada", level: "interested" as const },
  { memberKey: "alex", setKey: "subtronics", level: "must" as const },
  { memberKey: "alex", setKey: "wet-leg", level: "skip" as const },
  { memberKey: "alex", setKey: "charli", level: "must" as const },
  { memberKey: "alex", setKey: "griz", level: "interested" as const },
  { memberKey: "sam", setKey: "kaytranada", level: "must" as const },
  { memberKey: "sam", setKey: "subtronics", level: "skip" as const },
  { memberKey: "sam", setKey: "wet-leg", level: "must" as const },
  { memberKey: "sam", setKey: "charli", level: "must" as const },
  { memberKey: "sam", setKey: "griz", level: "interested" as const },
  { memberKey: "chris", setKey: "kaytranada", level: "interested" as const },
  { memberKey: "chris", setKey: "subtronics", level: "skip" as const },
  { memberKey: "chris", setKey: "wet-leg", level: "must" as const },
  { memberKey: "chris", setKey: "charli", level: "interested" as const },
  { memberKey: "chris", setKey: "griz", level: "must" as const },
] as const;
