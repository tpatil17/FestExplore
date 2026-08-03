"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery } from "convex/react";

import { api } from "../convex/_generated/api";
import type { Id } from "../convex/_generated/dataModel";
import {
  demoSplitPaths,
  outsideLandsAnchors,
  outsideLandsSets,
  outsideLandsStages,
  outsideLandsWalkingEdges,
} from "../lib/festival-seed";
import {
  DEMO_RENDEZVOUS_MINUTE,
  analyzeMovement,
  festivalTimeToMinutes,
  gpsToFestivalCoordinate,
  recommendLiveRendezvous,
  simulationRoute,
} from "../lib/location";
import { formatFestivalTime, recommendRendezvous } from "../lib/planning";
import { isConvexConfigured } from "./ConvexClientProvider";

type Preference = "must" | "interested" | "skip";
type Member = "Alex" | "Sam" | "Chris";
type LocationSource = "simulation" | "browser";
type MovementStatus = "on_track" | "late" | "moving_away" | "arrived";
type MemberIntent = "still_coming" | "need_ten_minutes" | "meet_at_next_set";

type LocationSamplePayload = {
  source: LocationSource;
  x: number;
  y: number;
  festivalMinute: number;
  accuracy?: number;
};

type MemberLocationView = {
  memberName: Member;
  source: LocationSource;
  x: number;
  y: number;
  festivalMinute: number;
  etaMinutes: number;
  status: MovementStatus;
  isLate: boolean;
  isMovingAway: boolean;
};

type IntentPromptView = {
  id: string;
  memberName: Member;
  reason: "late" | "moving_away";
  prompt: string;
  festivalMinute: number;
};

type SetItem = {
  id: string;
  time: string;
  end: string;
  artist: string;
  stage: string;
  genre: string;
  color: string;
};

type LiveState = {
  acceptedPlanType: "together" | "split" | null;
  acceptedByNames: string[];
  lateMemberNames: string[];
  memberStatuses: Record<string, string>;
  rendezvous: {
    anchorName: string;
    nextArtist: string;
    startsAt: string;
    bufferMinutes: number;
    walkingMinutesByMember: Record<string, number>;
    anchorX: number;
    anchorY: number;
    recalculationReason?: string;
  } | null;
  locations: MemberLocationView[];
  pendingIntents: IntentPromptView[];
};

type RendezvousHomeProps = {
  liveState?: LiveState;
  syncedPreferences?: Record<Member, Record<string, Preference>>;
  syncLabel?: string;
  onAcceptPlan?: (planType: "together" | "split", memberName: Member) => void;
  onReportLate?: (memberName: Member) => void;
  onSetPreference?: (memberName: Member, setId: string, preference: Preference) => void;
  onLocationSample?: (memberName: Member, sample: LocationSamplePayload) => Promise<void>;
  onResolveIntent?: (memberName: Member, promptId: string, intent: MemberIntent) => Promise<void>;
  onClearLocation?: (memberName: Member) => Promise<void>;
  onResetLocationDemo?: () => Promise<void>;
};

const members: { name: Member; initials: string; color: string; status: string }[] = [
  { name: "Alex", initials: "AL", color: "amber", status: "Twin Peaks" },
  { name: "Sam", initials: "SA", color: "violet", status: "Lands End" },
  { name: "Chris", initials: "CH", color: "cyan", status: "Lands End" },
];

const sets: SetItem[] = [
  { id: "kaytranada", time: "3:00", end: "3:50", artist: "Kaytranada", stage: "Lands End", genre: "Electronic · groove", color: "coral" },
  { id: "subtronics", time: "4:15", end: "5:00", artist: "Subtronics", stage: "Twin Peaks", genre: "Bass · high energy", color: "violet" },
  { id: "wet-leg", time: "4:20", end: "5:05", artist: "Wet Leg", stage: "Lands End", genre: "Indie · dance", color: "cyan" },
  { id: "food", time: "5:10", end: "5:35", artist: "Taste of the Bay", stage: "Food Court", genre: "Rendezvous · refuel", color: "lime" },
  { id: "charli", time: "5:45", end: "6:50", artist: "Charli xcx", stage: "Lands End", genre: "Pop · main stage", color: "orange" },
  { id: "griz", time: "7:10", end: "8:00", artist: "GRiZ", stage: "Twin Peaks", genre: "Electronic · soul", color: "gold" },
];

const preferenceSeed: Record<Member, Record<string, Preference>> = {
  Alex: { kaytranada: "interested", subtronics: "must", "wet-leg": "skip", charli: "must", griz: "interested" },
  Sam: { kaytranada: "must", subtronics: "skip", "wet-leg": "must", charli: "must", griz: "interested" },
  Chris: { kaytranada: "interested", subtronics: "skip", "wet-leg": "must", charli: "interested", griz: "must" },
};

const preferenceMeta: Record<Preference, { label: string; short: string; icon: string }> = {
  must: { label: "Must see", short: "Must", icon: "✦" },
  interested: { label: "Interested", short: "Maybe", icon: "◎" },
  skip: { label: "Skip", short: "Skip", icon: "–" },
};

const demoRendezvousResult = recommendRendezvous({
  participants: demoSplitPaths,
  nextSharedSetId: "charli",
  sets: outsideLandsSets,
  stages: outsideLandsStages,
  anchors: outsideLandsAnchors,
  walkingEdges: outsideLandsWalkingEdges,
  minBufferMinutes: 10,
});

if (demoRendezvousResult.status !== "recommended") {
  throw new Error(demoRendezvousResult.reason);
}

const demoRendezvous = demoRendezvousResult.recommendation;
const demoRendezvousTime = formatFestivalTime(demoRendezvous.rendezvousAt);

function simulationSampleFor(memberName: Member, step: number): LocationSamplePayload {
  const sample = simulationRoute[step];
  if (memberName === "Alex") return { source: "simulation", ...sample };
  const groupPath = [
    { x: 18, y: memberName === "Sam" ? 35 : 37 },
    { x: 31, y: memberName === "Sam" ? 35 : 37 },
    { x: 43, y: memberName === "Sam" ? 34 : 36 },
    { x: 4, y: memberName === "Sam" ? 72 : 76 },
  ][step];
  return {
    source: "simulation",
    x: groupPath.x,
    y: groupPath.y,
    festivalMinute: sample.festivalMinute,
  };
}

function movementLabel(status: MovementStatus): string {
  if (status === "moving_away") return "Direction changed";
  if (status === "late") return "Running late";
  if (status === "arrived") return "Arrived";
  return "On track";
}

function Avatar({ member, size = "normal" }: { member: (typeof members)[number]; size?: "small" | "normal" }) {
  return <span className={`avatar ${member.color} ${size}`}>{member.initials}</span>;
}

function Icon({ name, size = 18 }: { name: "spark" | "arrow" | "pin" | "clock" | "people" | "map" | "check" | "route" | "chevron"; size?: number }) {
  const common = { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.9, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };
  if (name === "spark") return <svg {...common}><path d="m12 3-1.9 5.1L5 10l5.1 1.9L12 17l1.9-5.1L19 10l-5.1-1.9L12 3Z" /><path d="m19 15-.8 2.2L16 18l2.2.8L19 21l.8-2.2L22 18l-2.2-.8L19 15Z" /></svg>;
  if (name === "arrow") return <svg {...common}><path d="M5 12h14" /><path d="m13 6 6 6-6 6" /></svg>;
  if (name === "pin") return <svg {...common}><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.6" /></svg>;
  if (name === "clock") return <svg {...common}><circle cx="12" cy="12" r="8.5" /><path d="M12 7v5l3 2" /></svg>;
  if (name === "people") return <svg {...common}><path d="M16 20v-1.5a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4V20" /><circle cx="9.5" cy="7" r="3" /><path d="M16 10.2a3 3 0 1 0 0-5.7M21 20v-1.5a4 4 0 0 0-3-3.87" /></svg>;
  if (name === "map") return <svg {...common}><path d="m9 18-6 3V6l6-3 6 3 6-3v15l-6 3-6-3Z" /><path d="M9 3v15M15 6v15" /></svg>;
  if (name === "check") return <svg {...common}><path d="m5 12 4.1 4L19 6.5" /></svg>;
  if (name === "route") return <svg {...common}><circle cx="6" cy="18" r="2" /><circle cx="18" cy="6" r="2" /><path d="M7.7 16.9 16.3 7.1" /></svg>;
  return <svg {...common}><path d="m9 18 6-6-6-6" /></svg>;
}

function FestivalMap({
  locations,
  rendezvousCoordinate,
}: {
  locations: MemberLocationView[];
  rendezvousCoordinate: { x: number; y: number };
}) {
  const defaults: Record<Member, { x: number; y: number }> = {
    Alex: { x: 68, y: 32 },
    Sam: { x: 27, y: 38 },
    Chris: { x: 30, y: 39 },
  };
  const liveByMember = new Map(locations.map((location) => [location.memberName, location]));
  const project = (coordinate: { x: number; y: number }) => ({
    x: 20 + coordinate.x * 6.05,
    y: -10 + coordinate.y * 3.15,
  });
  const meetingPoint = project(rendezvousCoordinate);

  return (
    <svg className="festival-map" viewBox="0 0 690 300" role="img" aria-label="Simplified map of Outside Lands festival grounds">
      <defs>
        <linearGradient id="ground" x1="0" x2="1" y1="0" y2="1"><stop stopColor="#184c42" /><stop offset="1" stopColor="#0d2f2b" /></linearGradient>
        <filter id="glow"><feGaussianBlur stdDeviation="4" result="blur" /><feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
      </defs>
      <rect width="690" height="300" rx="18" fill="url(#ground)" />
      <path d="M36 212c72-29 99-81 170-77 77 5 100 70 179 60 87-10 101-84 226-61" stroke="#396d5f" strokeWidth="46" strokeLinecap="round" opacity=".5" fill="none" />
      <path d="M21 106c60 23 91 38 147 5 52-31 83-12 133 20 63 41 111 19 143-22 38-48 121-50 226-14" stroke="#6ba47a" strokeWidth="5" strokeDasharray="10 12" fill="none" opacity=".8" />
      <path d="M79 245c71-32 118-10 178-36 65-28 126-8 166 24 47 37 124 13 185-22" stroke="#a2b879" strokeWidth="3" strokeDasharray="8 10" fill="none" opacity=".55" />
      <g className="stage-node lands"><circle cx="127" cy="106" r="29" /><circle cx="127" cy="106" r="20" /><text x="127" y="111" textAnchor="middle">Lands</text></g>
      <g className="stage-node twin"><circle cx="516" cy="95" r="29" /><circle cx="516" cy="95" r="20" /><text x="516" y="100" textAnchor="middle">Twin</text></g>
      <g className="stage-node sutro"><circle cx="442" cy="226" r="22" /><circle cx="442" cy="226" r="15" /><text x="442" y="230" textAnchor="middle">Sutro</text></g>
      <g className="anchor-node" filter="url(#glow)" transform={`translate(${meetingPoint.x} ${meetingPoint.y})`}><circle r="11" /><path d="M0-11v22M-11 0h22" /></g>
      <text className="map-label" x={meetingPoint.x} y={meetingPoint.y + 30} textAnchor="middle">Meet here</text>
      <g className="route-line">{members.map((member) => { const point = project(liveByMember.get(member.name) ?? defaults[member.name]); return <path key={member.name} d={`M${point.x} ${point.y} L${meetingPoint.x} ${meetingPoint.y}`} />; })}</g>
      {members.map((member) => {
        const location = liveByMember.get(member.name);
        const point = project(location ?? defaults[member.name]);
        return <g className={`person-dot ${member.name.toLowerCase()} ${location?.status === "moving_away" || location?.status === "late" ? "at-risk" : ""}`} transform={`translate(${point.x} ${point.y})`} key={member.name}><circle r="9" /><text y="3.5" textAnchor="middle">{member.name[0]}</text></g>;
      })}
      <text className="map-caption" x="24" y="278">Live plan · location updates appear here</text>
    </svg>
  );
}

export default function Home() {
  return isConvexConfigured ? <SyncedHome /> : <RendezvousHome syncLabel="Local demo" />;
}

function SyncedHome() {
  const state = useQuery(api.demo.getDemoState, { groupSlug: "golden-hour-crew" });
  const locationState = useQuery(
    api.location.getGroupLocationState,
    state ? { groupId: state.group._id } : "skip",
  );
  const seedDemo = useMutation(api.demo.seedDemo);
  const acceptPlan = useMutation(api.demo.acceptPlan);
  const reportLate = useMutation(api.demo.reportLate);
  const setPreference = useMutation(api.demo.setPreference);
  const updateMemberLocation = useMutation(api.location.updateMemberLocation);
  const respondToIntent = useMutation(api.location.respondToIntent);
  const clearMemberLocation = useMutation(api.location.clearMemberLocation);
  const resetLocationDemo = useMutation(api.location.resetLocationDemo);
  const seedRequested = useRef(false);

  useEffect(() => {
    if (state !== null || seedRequested.current) return;
    seedRequested.current = true;
    void seedDemo({}).catch(() => {
      seedRequested.current = false;
    });
  }, [seedDemo, state]);

  if (!state) {
    return <RendezvousHome syncLabel={state === undefined ? "Connecting…" : "Seeding demo…"} />;
  }

  const memberNameById = new Map(state.members.map((member) => [member._id, member.name]));
  const liveState: LiveState = {
    acceptedPlanType: state.currentPlan?.status === "accepted" ? state.currentPlan.type : null,
    acceptedByNames: state.currentPlan?.acceptedByMemberIds
      .map((memberId) => memberNameById.get(memberId))
      .filter((name): name is string => Boolean(name)) ?? [],
    lateMemberNames: state.rendezvous?.lateMemberIds
      .map((memberId) => memberNameById.get(memberId))
      .filter((name): name is string => Boolean(name)) ?? [],
    memberStatuses: Object.fromEntries(state.members.map((member) => [member.name, member.status])),
    rendezvous: state.rendezvous
      ? {
          anchorName: state.rendezvous.anchorName,
          nextArtist: state.rendezvous.nextArtist,
          startsAt: state.rendezvous.startsAt,
          bufferMinutes: state.rendezvous.bufferMinutes,
          anchorX: state.rendezvous.anchorX,
          anchorY: state.rendezvous.anchorY,
          ...(state.rendezvous.recalculationReason
            ? { recalculationReason: state.rendezvous.recalculationReason }
            : {}),
          walkingMinutesByMember: Object.fromEntries(
            state.rendezvous.walkingMinutes.map((walkingEta) => [
              memberNameById.get(walkingEta.memberId) ?? walkingEta.memberId,
              walkingEta.minutes,
            ]),
          ),
        }
      : null,
    locations: locationState?.locations.flatMap((location) => {
      const memberName = memberNameById.get(location.memberId);
      if (memberName !== "Alex" && memberName !== "Sam" && memberName !== "Chris") return [];
      return [{
        memberName,
        source: location.source,
        x: location.x,
        y: location.y,
        festivalMinute: location.festivalMinute,
        etaMinutes: location.etaMinutes,
        status: location.status,
        isLate: location.isLate,
        isMovingAway: location.isMovingAway,
      }];
    }) ?? [],
    pendingIntents: locationState?.pendingPrompts.flatMap((prompt) => {
      const memberName = memberNameById.get(prompt.memberId);
      if (memberName !== "Alex" && memberName !== "Sam" && memberName !== "Chris") return [];
      return [{
        id: prompt._id,
        memberName,
        reason: prompt.reason,
        prompt: prompt.prompt,
        festivalMinute: prompt.festivalMinute,
      }];
    }) ?? [],
  };
  const syncedPreferences: Record<Member, Record<string, Preference>> = {
    Alex: {},
    Sam: {},
    Chris: {},
  };
  for (const preference of state.preferences) {
    const memberName = memberNameById.get(preference.memberId);
    if (memberName === "Alex" || memberName === "Sam" || memberName === "Chris") {
      syncedPreferences[memberName][preference.setExternalKey] = preference.level;
    }
  }

  const handleAcceptPlan = (planType: "together" | "split", memberName: Member) => {
    const plan = state.plans.find((candidate) => candidate.type === planType);
    const member = state.members.find((candidate) => candidate.name === memberName);
    if (!plan || !member) return;
    void acceptPlan({ groupId: state.group._id, planId: plan._id, memberId: member._id });
  };

  const handleReportLate = (memberName: Member) => {
    const member = state.members.find((candidate) => candidate.name === memberName);
    if (!member) return;
    void reportLate({ groupId: state.group._id, memberId: member._id });
  };

  const handleSetPreference = (memberName: Member, setId: string, preference: Preference) => {
    const member = state.members.find((candidate) => candidate.name === memberName);
    if (!member) return;
    void setPreference({
      groupId: state.group._id,
      memberId: member._id,
      setExternalKey: setId,
      level: preference,
    });
  };

  const handleLocationSample = async (memberName: Member, sample: LocationSamplePayload) => {
    const member = state.members.find((candidate) => candidate.name === memberName);
    if (!member) throw new Error("Demo member not found.");
    await updateMemberLocation({
      groupId: state.group._id,
      memberId: member._id,
      source: sample.source,
      x: sample.x,
      y: sample.y,
      festivalMinute: sample.festivalMinute,
      ...(sample.accuracy === undefined ? {} : { accuracy: sample.accuracy }),
    });
  };

  const handleResolveIntent = async (memberName: Member, promptId: string, intent: MemberIntent) => {
    const member = state.members.find((candidate) => candidate.name === memberName);
    if (!member) throw new Error("Demo member not found.");
    await respondToIntent({
      groupId: state.group._id,
      memberId: member._id,
      promptId: promptId as Id<"locationIntentPrompts">,
      intent,
    });
  };

  const handleClearLocation = async (memberName: Member) => {
    const member = state.members.find((candidate) => candidate.name === memberName);
    if (!member) throw new Error("Demo member not found.");
    await clearMemberLocation({ groupId: state.group._id, memberId: member._id });
  };

  return (
    <RendezvousHome
      liveState={liveState}
      syncedPreferences={syncedPreferences}
      syncLabel="Convex live"
      onAcceptPlan={handleAcceptPlan}
      onReportLate={handleReportLate}
      onSetPreference={handleSetPreference}
      onLocationSample={handleLocationSample}
      onResolveIntent={handleResolveIntent}
      onClearLocation={handleClearLocation}
      onResetLocationDemo={async () => {
        await resetLocationDemo({ groupId: state.group._id });
      }}
    />
  );
}

function RendezvousHome({
  liveState,
  syncedPreferences,
  syncLabel = "Local demo",
  onAcceptPlan,
  onReportLate,
  onSetPreference,
  onLocationSample,
  onResolveIntent,
  onClearLocation,
  onResetLocationDemo,
}: RendezvousHomeProps) {
  const [selectedMember, setSelectedMember] = useState<Member>("Alex");
  const [trackedMember, setTrackedMember] = useState<Member>("Alex");
  const [preferences, setPreferences] = useState(preferenceSeed);
  const [activePlan, setActivePlan] = useState<"split" | "together">("split");
  const [view, setView] = useState<"home" | "plan">("home");
  const [simulationStep, setSimulationStep] = useState(-1);
  const [localLocations, setLocalLocations] = useState<Partial<Record<Member, MemberLocationView>>>({});
  const [localPrompt, setLocalPrompt] = useState<IntentPromptView | null>(null);
  const [localRendezvous, setLocalRendezvous] = useState<NonNullable<LiveState["rendezvous"]> | null>(null);
  const [browserEnabled, setBrowserEnabled] = useState(false);
  const [browserStatus, setBrowserStatus] = useState("Off until you opt in");
  const [locationError, setLocationError] = useState<string | null>(null);
  const lastBrowserPublishRef = useRef(0);
  const sampleHandlerRef = useRef<(memberName: Member, sample: LocationSamplePayload) => Promise<void>>(async () => {});
  const selectedPrefs = syncedPreferences?.[selectedMember] ?? preferences[selectedMember];
  const mustCount = useMemo(() => Object.values(selectedPrefs).filter((preference) => preference === "must").length, [selectedPrefs]);
  const activeRendezvous = liveState?.rendezvous ?? localRendezvous;
  const rendezvousTime = activeRendezvous ? formatFestivalTime(activeRendezvous.startsAt) : demoRendezvousTime;
  const rendezvousAnchorName = activeRendezvous?.anchorName ?? demoRendezvous.anchorName;
  const nextSharedArtist = activeRendezvous?.nextArtist ?? "Charli xcx";
  const alexWalkingMinutes = activeRendezvous?.walkingMinutesByMember.Alex ?? demoRendezvous.walkingMinutesByMember.Alex;
  const samWalkingMinutes = activeRendezvous?.walkingMinutesByMember.Sam ?? demoRendezvous.walkingMinutesByMember.Sam;
  const rendezvousBufferMinutes = activeRendezvous?.bufferMinutes ?? demoRendezvous.usableBufferMinutes;
  const effectiveLocations = liveState?.locations ?? Object.values(localLocations);
  const activePrompt = liveState?.pendingIntents[0] ?? localPrompt;
  const trackedLocation = effectiveLocations.find((location) => location.memberName === trackedMember);
  const rendezvousCoordinate = {
    x: activeRendezvous?.anchorX ?? demoRendezvous.coordinate.x,
    y: activeRendezvous?.anchorY ?? demoRendezvous.coordinate.y,
  };
  const lateLabel = liveState?.lateMemberNames.length
    ? `At risk · ${liveState.lateMemberNames.join(" + ")} late`
    : liveState?.acceptedPlanType === "split"
      ? `Split accepted · ${liveState.acceptedByNames.length}/3`
      : liveState?.acceptedPlanType === "together"
        ? `Together accepted · ${liveState.acceptedByNames.length}/3`
        : "Split proposed";
  const selectedHasAccepted = liveState?.acceptedByNames.includes(selectedMember) ?? false;
  const alexLocation = effectiveLocations.find((location) => location.memberName === "Alex");
  const samLocation = effectiveLocations.find((location) => location.memberName === "Sam");
  const chrisLocation = effectiveLocations.find((location) => location.memberName === "Chris");
  const simulationComplete = simulationStep === simulationRoute.length - 1;

  function setPreference(setId: string, preference: Preference) {
    setPreferences((current) => ({ ...current, [selectedMember]: { ...current[selectedMember], [setId]: preference } }));
    onSetPreference?.(selectedMember, setId, preference);
  }

  async function submitLocation(memberName: Member, sample: LocationSamplePayload) {
    setLocationError(null);
    try {
      if (onLocationSample) {
        await onLocationSample(memberName, sample);
        return;
      }
      const previous = localLocations[memberName];
      const analysis = analyzeMovement({
        previous: previous
          ? { x: previous.x, y: previous.y, festivalMinute: previous.festivalMinute }
          : null,
        current: { x: sample.x, y: sample.y, festivalMinute: sample.festivalMinute },
        destination: rendezvousCoordinate,
        dueAtMinute: activeRendezvous
          ? festivalTimeToMinutes(activeRendezvous.startsAt)
          : DEMO_RENDEZVOUS_MINUTE,
      });
      setLocalLocations((current) => ({
        ...current,
        [memberName]: {
          memberName,
          source: sample.source,
          x: sample.x,
          y: sample.y,
          festivalMinute: sample.festivalMinute,
          etaMinutes: analysis.etaMinutes,
          status: analysis.status,
          isLate: analysis.isLate,
          isMovingAway: analysis.isMovingAway,
        },
      }));
      if (analysis.needsIntentPrompt && analysis.promptReason && analysis.prompt) {
        setLocalPrompt({
          id: `local-${memberName}`,
          memberName,
          reason: analysis.promptReason,
          prompt: analysis.prompt,
          festivalMinute: sample.festivalMinute,
        });
      }
    } catch (error) {
      setLocationError(error instanceof Error ? error.message : "Could not update location.");
      throw error;
    }
  }

  async function resolveIntent(memberName: Member, promptId: string, intent: MemberIntent) {
    setLocationError(null);
    try {
      if (onResolveIntent) {
        await onResolveIntent(memberName, promptId, intent);
        return;
      }
      if (!localPrompt) return;
      const defaultCoordinates: Record<Member, { x: number; y: number }> = {
        Alex: { x: 82, y: 30 },
        Sam: { x: 18, y: 35 },
        Chris: { x: 18, y: 35 },
      };
      const participants = members
        .filter((candidate) => !(intent === "meet_at_next_set" && candidate.name === memberName))
        .map((candidate) => {
          const location = localLocations[candidate.name];
          return {
            memberId: candidate.name,
            coordinate: location ? { x: location.x, y: location.y } : defaultCoordinates[candidate.name],
            availableAtMinute: localPrompt.festivalMinute
              + (intent === "need_ten_minutes" && candidate.name === memberName ? 10 : 0),
          };
        });
      const result = recommendLiveRendezvous({
        participants,
        nextSetArtist: "Charli xcx",
        nextSetStartsAt: "17:45",
        nextStageId: "lands-end",
        anchors: outsideLandsAnchors,
        walkingEdges: outsideLandsWalkingEdges,
        minBufferMinutes: 10,
      });
      if (result.status === "recommended") {
        const anchor = outsideLandsAnchors.find((candidate) => candidate.id === result.recommendation.anchorId);
        if (anchor) {
          setLocalRendezvous({
            anchorName: anchor.name,
            nextArtist: "Charli xcx",
            startsAt: result.recommendation.rendezvousAt,
            bufferMinutes: result.recommendation.usableBufferMinutes,
            walkingMinutesByMember: result.recommendation.walkingMinutesByMember,
            anchorX: anchor.coordinate.x,
            anchorY: anchor.coordinate.y,
            recalculationReason: intent === "still_coming"
              ? `${memberName} confirmed they are still coming`
              : intent === "need_ten_minutes"
                ? `${memberName} asked for 10 more minutes`
                : `${memberName} will meet the group at Charli xcx`,
          });
        }
      } else {
        setLocationError(result.reason);
      }
      setLocalPrompt(null);
    } catch (error) {
      setLocationError(error instanceof Error ? error.message : "Could not recalculate the rendezvous.");
    }
  }

  async function advanceSimulation() {
    const nextStep = Math.min(simulationStep + 1, simulationRoute.length - 1);
    await submitLocation(trackedMember, simulationSampleFor(trackedMember, nextStep));
    setSimulationStep(nextStep);
  }

  async function resetSimulation() {
    setLocationError(null);
    setSimulationStep(-1);
    setLocalLocations({});
    setLocalPrompt(null);
    setLocalRendezvous(null);
    if (onResetLocationDemo) await onResetLocationDemo();
  }

  async function stopBrowserLocation() {
    setBrowserEnabled(false);
    setBrowserStatus("Sharing stopped");
    if (onClearLocation) await onClearLocation("Alex");
    else setLocalLocations((current) => {
      const next = { ...current };
      delete next.Alex;
      return next;
    });
  }

  function enableBrowserLocation() {
    if (!("geolocation" in navigator)) {
      setBrowserStatus("Geolocation is unavailable in this browser");
      return;
    }
    setBrowserStatus("Waiting for browser permission…");
    setBrowserEnabled(true);
  }

  useEffect(() => {
    sampleHandlerRef.current = submitLocation;
  });

  useEffect(() => {
    if (!browserEnabled) return;
    if (!("geolocation" in navigator)) return;
    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        const mapped = gpsToFestivalCoordinate(position.coords.latitude, position.coords.longitude);
        if (!mapped.isInsideFestivalBounds) {
          setBrowserStatus("Location received outside the demo festival map");
          return;
        }
        const now = Date.now();
        if (now - lastBrowserPublishRef.current < 5000) return;
        lastBrowserPublishRef.current = now;
        setBrowserStatus(`Sharing · accuracy ${Math.round(position.coords.accuracy)} m`);
        void sampleHandlerRef.current("Alex", {
          source: "browser",
          x: mapped.coordinate.x,
          y: mapped.coordinate.y,
          festivalMinute: 17 * 60 + 8,
          accuracy: position.coords.accuracy,
        }).catch(() => {});
      },
      (error) => {
        setBrowserStatus(error.code === error.PERMISSION_DENIED ? "Permission denied — simulation still works" : "Could not read browser location");
        setBrowserEnabled(false);
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 },
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, [browserEnabled]);

  return (
    <main className="app-shell">
      <header className="topbar">
        <button className="brand" aria-label="Rendezvous home" onClick={() => setView("home")}><span className="brand-mark"><Icon name="spark" size={17} /></span><span>rendezvous</span></button>
        <div className="topbar-right"><span className="festival-pill"><span className="pulse-dot" />{syncLabel}</span><span className="festival-pill">Outside Lands · Fri</span><button className="avatar you" aria-label="Open your profile">AT</button></div>
      </header>

      <section className="hero">
        <div className="hero-copy"><p className="eyebrow">GOOD AFTERNOON, TANISHQ <span>✦</span></p><h1>See what you love.<br /><em>Find your people.</em></h1><p className="hero-sub">Your group has one perfect split and a guaranteed way back together.</p></div>
        <div className="hero-status"><span className="live-pill"><span className="pulse-dot" />LIVE PLAN</span><strong>4:31 PM</strong><span>Golden Gate Park</span></div>
      </section>

      <nav className="primary-nav" aria-label="App sections">
        <button className={view === "home" ? "active" : ""} onClick={() => setView("home")}><span>01</span> Live plan</button>
        <button className={view === "plan" ? "active" : ""} onClick={() => setView("plan")}><span>02</span> Build plan</button>
      </nav>

      {view === "home" ? (
        <div className="content-grid">
          <section className="live-panel panel">
            <div className="section-head"><div><p className="eyebrow">RIGHT NOW</p><h2>Going your own way <span className="status-badge">{lateLabel}</span></h2></div><button className="ghost-button">View map <Icon name="arrow" size={15} /></button></div>
            <div className="now-grid">
              <article className="path-card alex-path"><div className="path-top"><span className="path-time">4:15 — 5:00</span><span className={`path-status ${alexLocation?.isLate || alexLocation?.isMovingAway ? "risk" : ""}`}>{alexLocation ? movementLabel(alexLocation.status) : "ON TRACK"}</span></div><div className="artist-dot violet" /><h3>Subtronics</h3><p>Twin Peaks · Bass set</p><div className="path-member"><Avatar member={members[0]} size="small" />{alexLocation ? `Alex · ${alexLocation.etaMinutes} min to meetup` : "Alex is 2 min away"}</div></article>
              <article className="path-card group-path"><div className="path-top"><span className="path-time">4:20 — 5:05</span><span className={`path-status ${samLocation?.isLate || chrisLocation?.isLate ? "risk" : ""}`}>{samLocation || chrisLocation ? movementLabel((samLocation ?? chrisLocation)?.status ?? "on_track") : "ON TRACK"}</span></div><div className="artist-dot cyan" /><h3>Wet Leg</h3><p>Lands End · Indie dance</p><div className="path-member"><Avatar member={members[1]} size="small" /><Avatar member={members[2]} size="small" />Sam + Chris · Lands End path</div></article>
            </div>
            {activePrompt && <article className="intent-prompt" role="alert"><div className="intent-symbol">?</div><div className="intent-copy"><p className="eyebrow">CHECK IN, {activePrompt.memberName.toUpperCase()}</p><h3>We noticed the route changed.</h3><p>{activePrompt.prompt}</p><div className="intent-actions"><button onClick={() => void resolveIntent(activePrompt.memberName, activePrompt.id, "still_coming")}>Still coming</button><button onClick={() => void resolveIntent(activePrompt.memberName, activePrompt.id, "need_ten_minutes")}>Need 10 min</button><button onClick={() => void resolveIntent(activePrompt.memberName, activePrompt.id, "meet_at_next_set")}>Meet at next set</button></div></div></article>}
            <div className="reconnect-card"><div className="reconnect-icon"><Icon name="pin" size={23} /></div><div className="reconnect-main"><p className="eyebrow">NEXT GROUP MOMENT</p><h3>{rendezvousTime} · {rendezvousAnchorName}</h3><p>{activeRendezvous?.recalculationReason ? `Recalculated: ${activeRendezvous.recalculationReason}.` : liveState?.lateMemberNames.length ? `${liveState.lateMemberNames.join(" and ")} reported a delay. The group sees this update live.` : `Grab food together before ${nextSharedArtist} at 5:45.`}</p><div className="eta-row"><span><b>Alex</b> <i /> {alexWalkingMinutes} min</span><span><b>Sam + Chris</b> <i /> {samWalkingMinutes} min</span><span><b>Buffer</b> <i /> {rendezvousBufferMinutes} min</span></div></div><div className="reconnect-actions"><button className="rendezvous-button" onClick={() => onAcceptPlan?.("split", selectedMember)}>{selectedHasAccepted ? "Accepted" : "I’m in"} <Icon name="check" size={16} /></button><button className="late-button" onClick={() => onReportLate?.(selectedMember)}>Running late</button></div></div>
          </section>

          <aside className="map-panel panel"><div className="section-head compact"><div><p className="eyebrow">FESTIVAL FLOW</p><h2>Everyone is moving</h2></div><span className="privacy-chip">Current location only</span></div><FestivalMap locations={effectiveLocations} rendezvousCoordinate={rendezvousCoordinate} /><div className="map-key"><span><i className="key-dot alex" />Alex</span><span><i className="key-dot sam" />Sam</span><span><i className="key-dot chris" />Chris</span><span><i className="key-star" />Meet here</span></div><div className="location-console"><div className="location-console-head"><div><p className="eyebrow">GPS LAB</p><h3>{trackedLocation ? `${trackedMember} · ${movementLabel(trackedLocation.status)}` : "Try the route simulation"}</h3><p>{trackedLocation ? `${trackedLocation.etaMinutes} min walking ETA · ${trackedLocation.source}` : "No sensor access needed. Advance a seeded route one point at a time."}</p></div><span className={`signal-light ${trackedLocation?.isLate || trackedLocation?.isMovingAway ? "risk" : ""}`} /></div><div className="tracking-members">{members.map((member) => <button className={trackedMember === member.name ? "active" : ""} key={member.name} onClick={() => { setTrackedMember(member.name); setSimulationStep(-1); }}>{member.name}</button>)}</div><div className="gps-actions"><button className="simulate-button" disabled={simulationComplete} onClick={() => void advanceSimulation()}>{simulationStep < 0 ? "Start simulation" : simulationComplete ? "Route changed" : "Advance route"}<Icon name="route" size={15} /></button><button className="reset-button" onClick={() => void resetSimulation()}>Reset</button></div><div className="browser-optin"><div><b>Browser location</b><span>{browserStatus}</span></div>{browserEnabled ? <button onClick={() => void stopBrowserLocation()}>Stop sharing</button> : <button onClick={enableBrowserLocation}>Enable for Alex</button>}</div>{locationError && <p className="location-error">{locationError}</p>}</div></aside>

          <section className="timeline-panel panel"><div className="section-head"><div><p className="eyebrow">UP NEXT</p><h2>Your shared rhythm</h2></div><button className="ghost-button">Full schedule <Icon name="arrow" size={15} /></button></div><div className="timeline">
            <div className="time-block"><time>{rendezvousTime.replace(" PM", "")}</time><div className="timeline-line"><span className="timeline-node lime" /></div><div><h3>Rendezvous + refuel</h3><p>{rendezvousAnchorName} · everyone</p></div></div>
            <div className="time-block"><time>5:45</time><div className="timeline-line"><span className="timeline-node orange" /></div><div><h3>{nextSharedArtist} <span className="shared">All together</span></h3><p>Lands End · your next shared must-see</p></div></div>
            <div className="time-block muted"><time>7:10</time><div className="timeline-line"><span className="timeline-node gold" /></div><div><h3>GRiZ</h3><p>Twin Peaks · a possible next split</p></div></div>
          </div></section>

          <section className="group-panel panel"><div className="section-head compact"><div><p className="eyebrow">HOME GROUP</p><h2>Golden Hour Crew <span className="member-count">3</span></h2></div><button className="icon-button" aria-label="Invite group member">+</button></div><div className="member-list">{members.map((member) => <div className="member-row" key={member.name}><Avatar member={member} /><div><b>{member.name}</b><span>{liveState?.memberStatuses[member.name] ?? member.status}</span></div><span className="online"><i />Live</span></div>)}</div></section>
        </div>
      ) : (
        <section className="plan-builder">
          <div className="builder-heading"><div><p className="eyebrow">BUILD THE PLAN</p><h2>What matters to each person?</h2><p>Mark non-negotiables, then compare the best together and split-friendly routes.</p></div><div className="builder-stat"><b>{mustCount}</b><span>must-sees<br />for {selectedMember}</span></div></div>
          <div className="member-switcher" role="tablist" aria-label="Choose a group member">{members.map((member) => <button role="tab" aria-selected={selectedMember === member.name} className={selectedMember === member.name ? "active" : ""} key={member.name} onClick={() => setSelectedMember(member.name)}><Avatar member={member} /><span>{member.name}</span>{member.name === "Alex" && <small>you</small>}</button>)}</div>
          <div className="builder-layout">
            <div className="preferences-panel panel"><div className="section-head compact"><div><p className="eyebrow">FRIDAY LINEUP</p><h2>{selectedMember}&apos;s choices</h2></div><span className="choice-hint">Tap a status to change it</span></div><div className="schedule-list">{sets.filter((set) => set.id !== "food").map((set) => { const preference = selectedPrefs[set.id] ?? "interested"; return <article className="schedule-row" key={set.id}><time>{set.time}<span>{set.end}</span></time><div className={`schedule-color ${set.color}`} /><div className="set-info"><h3>{set.artist}</h3><p>{set.stage} · {set.genre}</p></div><div className="preference-control" aria-label={`Set preference for ${set.artist}`}>{(["must", "interested", "skip"] as Preference[]).map((option) => <button key={option} title={preferenceMeta[option].label} className={preference === option ? `selected ${option}` : ""} onClick={() => setPreference(set.id, option)}><span>{preferenceMeta[option].icon}</span><em>{preferenceMeta[option].short}</em></button>)}</div></article>; })}</div></div>
            <div className="plan-options"><div className="section-head"><div><p className="eyebrow">YOUR OPTIONS</p><h2>Pick the shape of today</h2></div></div><div className="option-tabs"><button className={activePlan === "together" ? "active" : ""} onClick={() => setActivePlan("together")}>Stay together</button><button className={activePlan === "split" ? "active" : ""} onClick={() => setActivePlan("split")}>Split smartly <span>Recommended</span></button></div>{activePlan === "together" ? <TogetherPlan accepted={liveState?.acceptedPlanType === "together" && selectedHasAccepted} onAccept={() => onAcceptPlan?.("together", selectedMember)} /> : <SplitPlan accepted={liveState?.acceptedPlanType === "split" && selectedHasAccepted} onAccept={() => onAcceptPlan?.("split", selectedMember)} />}</div>
          </div>
        </section>
      )}

      <footer><span>Rendezvous Engine · {syncLabel}</span><span>Outside Lands 2026 · Seeded demo data</span></footer>
    </main>
  );
}

function TogetherPlan({ accepted, onAccept }: { accepted?: boolean; onAccept?: () => void }) {
  return <article className="plan-card together-card"><div className="plan-card-head"><div><span className="plan-icon"><Icon name="people" /></span><p className="eyebrow">TOGETHER PATH</p><h3>Keep the crew in one orbit</h3></div><span className="score-chip">87% group fit</span></div><p className="plan-summary">A relaxed, shared run that preserves the big collective moments—at the cost of Alex&apos;s Subtronics set.</p><div className="plan-run"><div><time>4:20</time><span className="run-dot cyan" /><p><b>Wet Leg</b><small>Lands End · all 3</small></p></div><div><time>5:10</time><span className="run-dot lime" /><p><b>Food court reset</b><small>Taste of the Bay · all 3</small></p></div><div><time>5:45</time><span className="run-dot orange" /><p><b>Charli xcx</b><small>Lands End · all 3</small></p></div></div><button className="plan-accept" onClick={onAccept}>{accepted ? "Accepted" : "Choose this route"} <Icon name={accepted ? "check" : "arrow"} size={16} /></button></article>;
}

function SplitPlan({ accepted, onAccept }: { accepted?: boolean; onAccept?: () => void }) {
  return <article className="plan-card split-card"><div className="plan-card-head"><div><span className="plan-icon split"><Icon name="route" /></span><p className="eyebrow">SPLIT-SMART PATH</p><h3>Everything you love, planned back together</h3></div><span className="score-chip best">Best fit</span></div><p className="plan-summary">Everyone catches their non-negotiable set, with a named meetup and {demoRendezvous.usableBufferMinutes}-minute buffer before the headliner.</p><div className="split-lanes"><div className="split-lane"><div className="lane-avatar"><Avatar member={members[0]} size="small" /></div><div><p className="lane-label">ALEX&apos;S PATH</p><b>Subtronics</b><span>Twin Peaks · 4:15—5:00</span></div><strong>must-see</strong></div><div className="split-lane"><div className="lane-avatars"><Avatar member={members[1]} size="small" /><Avatar member={members[2]} size="small" /></div><div><p className="lane-label">SAM + CHRIS</p><b>Wet Leg</b><span>Lands End · 4:20—5:05</span></div><strong>must-see</strong></div></div><div className="mini-rendezvous"><span><Icon name="pin" size={17} /></span><div><p>{demoRendezvousTime} · {demoRendezvous.anchorName}</p><small>Alex {demoRendezvous.walkingMinutesByMember.Alex} min · Sam + Chris {demoRendezvous.walkingMinutesByMember.Sam} min · {demoRendezvous.anchorKind} + regroup</small></div></div><button className="plan-accept accent" onClick={onAccept}>{accepted ? "Plan accepted" : "Approve split plan"} <Icon name="check" size={16} /></button></article>;
}
