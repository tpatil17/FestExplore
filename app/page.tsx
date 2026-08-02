"use client";

import { useMemo, useState } from "react";

import {
  demoSplitPaths,
  outsideLandsAnchors,
  outsideLandsSets,
  outsideLandsStages,
  outsideLandsWalkingEdges,
} from "../lib/festival-seed";
import { formatFestivalTime, recommendRendezvous } from "../lib/planning";

type Preference = "must" | "interested" | "skip";
type Member = "Alex" | "Sam" | "Chris";

type SetItem = {
  id: string;
  time: string;
  end: string;
  artist: string;
  stage: string;
  genre: string;
  color: string;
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

function FestivalMap() {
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
      <g className="anchor-node" filter="url(#glow)"><circle cx="333" cy="164" r="11" /><path d="M333 153v22M322 164h22" /></g>
      <text className="map-label" x="333" y="196" textAnchor="middle">Taste of the Bay</text>
      <g className="route-line"><path d="M516 95C451 101 394 132 333 164" /><path d="M127 106c73 10 145 32 206 58" /></g>
      <g className="person-dot alex" transform="translate(435 123)"><circle r="9" /><text y="3.5" textAnchor="middle">A</text></g>
      <g className="person-dot sam" transform="translate(184 117)"><circle r="9" /><text y="3.5" textAnchor="middle">S</text></g>
      <g className="person-dot chris" transform="translate(203 121)"><circle r="9" /><text y="3.5" textAnchor="middle">C</text></g>
      <text className="map-caption" x="24" y="278">Live plan · 4:31 PM</text>
    </svg>
  );
}

export default function Home() {
  const [selectedMember, setSelectedMember] = useState<Member>("Alex");
  const [preferences, setPreferences] = useState(preferenceSeed);
  const [activePlan, setActivePlan] = useState<"split" | "together">("split");
  const [view, setView] = useState<"home" | "plan">("home");
  const currentMember = members.find((member) => member.name === selectedMember)!;
  const selectedPrefs = preferences[selectedMember];
  const mustCount = useMemo(() => Object.values(selectedPrefs).filter((preference) => preference === "must").length, [selectedPrefs]);

  function setPreference(setId: string, preference: Preference) {
    setPreferences((current) => ({ ...current, [selectedMember]: { ...current[selectedMember], [setId]: preference } }));
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <button className="brand" aria-label="Rendezvous home" onClick={() => setView("home")}><span className="brand-mark"><Icon name="spark" size={17} /></span><span>rendezvous</span></button>
        <div className="topbar-right"><span className="festival-pill"><span className="pulse-dot" />Outside Lands · Fri</span><button className="avatar you" aria-label="Open your profile">AT</button></div>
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
            <div className="section-head"><div><p className="eyebrow">RIGHT NOW</p><h2>Going your own way <span className="status-badge">Split approved</span></h2></div><button className="ghost-button">View map <Icon name="arrow" size={15} /></button></div>
            <div className="now-grid">
              <article className="path-card alex-path"><div className="path-top"><span className="path-time">4:15 — 5:00</span><span className="path-status">ON TRACK</span></div><div className="artist-dot violet" /><h3>Subtronics</h3><p>Twin Peaks · Bass set</p><div className="path-member"><Avatar member={members[0]} size="small" />Alex is 2 min away</div></article>
              <article className="path-card group-path"><div className="path-top"><span className="path-time">4:20 — 5:05</span><span className="path-status">ON TRACK</span></div><div className="artist-dot cyan" /><h3>Wet Leg</h3><p>Lands End · Indie dance</p><div className="path-member"><Avatar member={members[1]} size="small" /><Avatar member={members[2]} size="small" />Sam + Chris are there</div></article>
            </div>
            <div className="reconnect-card"><div className="reconnect-icon"><Icon name="pin" size={23} /></div><div className="reconnect-main"><p className="eyebrow">NEXT GROUP MOMENT</p><h3>{demoRendezvousTime} · {demoRendezvous.anchorName}</h3><p>Grab food together before Charli xcx at 5:45.</p><div className="eta-row"><span><b>Alex</b> <i /> {demoRendezvous.walkingMinutesByMember.Alex} min</span><span><b>Sam + Chris</b> <i /> {demoRendezvous.walkingMinutesByMember.Sam} min</span><span><b>Buffer</b> <i /> {demoRendezvous.usableBufferMinutes} min</span></div></div><button className="rendezvous-button">I&apos;m in <Icon name="check" size={16} /></button></div>
          </section>

          <aside className="map-panel panel"><div className="section-head compact"><div><p className="eyebrow">FESTIVAL FLOW</p><h2>Everyone is moving</h2></div><button className="map-control" aria-label="Map options">•••</button></div><FestivalMap /><div className="map-key"><span><i className="key-dot alex" />Alex</span><span><i className="key-dot sam" />Sam</span><span><i className="key-dot chris" />Chris</span><span><i className="key-star" />Meet here</span></div></aside>

          <section className="timeline-panel panel"><div className="section-head"><div><p className="eyebrow">UP NEXT</p><h2>Your shared rhythm</h2></div><button className="ghost-button">Full schedule <Icon name="arrow" size={15} /></button></div><div className="timeline">
            <div className="time-block"><time>{demoRendezvousTime.replace(" PM", "")}</time><div className="timeline-line"><span className="timeline-node lime" /></div><div><h3>Rendezvous + refuel</h3><p>{demoRendezvous.anchorName} · everyone</p></div></div>
            <div className="time-block"><time>5:45</time><div className="timeline-line"><span className="timeline-node orange" /></div><div><h3>Charli xcx <span className="shared">All together</span></h3><p>Lands End · your next shared must-see</p></div></div>
            <div className="time-block muted"><time>7:10</time><div className="timeline-line"><span className="timeline-node gold" /></div><div><h3>GRiZ</h3><p>Twin Peaks · a possible next split</p></div></div>
          </div></section>

          <section className="group-panel panel"><div className="section-head compact"><div><p className="eyebrow">HOME GROUP</p><h2>Golden Hour Crew <span className="member-count">3</span></h2></div><button className="icon-button" aria-label="Invite group member">+</button></div><div className="member-list">{members.map((member) => <div className="member-row" key={member.name}><Avatar member={member} /><div><b>{member.name}</b><span>{member.status}</span></div><span className="online"><i />Live</span></div>)}</div></section>
        </div>
      ) : (
        <section className="plan-builder">
          <div className="builder-heading"><div><p className="eyebrow">BUILD THE PLAN</p><h2>What matters to each person?</h2><p>Mark non-negotiables, then compare the best together and split-friendly routes.</p></div><div className="builder-stat"><b>{mustCount}</b><span>must-sees<br />for {selectedMember}</span></div></div>
          <div className="member-switcher" role="tablist" aria-label="Choose a group member">{members.map((member) => <button role="tab" aria-selected={selectedMember === member.name} className={selectedMember === member.name ? "active" : ""} key={member.name} onClick={() => setSelectedMember(member.name)}><Avatar member={member} /><span>{member.name}</span>{member.name === "Alex" && <small>you</small>}</button>)}</div>
          <div className="builder-layout">
            <div className="preferences-panel panel"><div className="section-head compact"><div><p className="eyebrow">FRIDAY LINEUP</p><h2>{selectedMember}&apos;s choices</h2></div><span className="choice-hint">Tap a status to change it</span></div><div className="schedule-list">{sets.filter((set) => set.id !== "food").map((set) => { const preference = selectedPrefs[set.id] ?? "interested"; return <article className="schedule-row" key={set.id}><time>{set.time}<span>{set.end}</span></time><div className={`schedule-color ${set.color}`} /><div className="set-info"><h3>{set.artist}</h3><p>{set.stage} · {set.genre}</p></div><div className="preference-control" aria-label={`Set preference for ${set.artist}`}>{(["must", "interested", "skip"] as Preference[]).map((option) => <button key={option} title={preferenceMeta[option].label} className={preference === option ? `selected ${option}` : ""} onClick={() => setPreference(set.id, option)}><span>{preferenceMeta[option].icon}</span><em>{preferenceMeta[option].short}</em></button>)}</div></article>; })}</div></div>
            <div className="plan-options"><div className="section-head"><div><p className="eyebrow">YOUR OPTIONS</p><h2>Pick the shape of today</h2></div></div><div className="option-tabs"><button className={activePlan === "together" ? "active" : ""} onClick={() => setActivePlan("together")}>Stay together</button><button className={activePlan === "split" ? "active" : ""} onClick={() => setActivePlan("split")}>Split smartly <span>Recommended</span></button></div>{activePlan === "together" ? <TogetherPlan /> : <SplitPlan />}</div>
          </div>
        </section>
      )}

      <footer><span>Rendezvous Engine · Demo mode</span><span>Outside Lands 2026 · Mock data only</span></footer>
    </main>
  );
}

function TogetherPlan() {
  return <article className="plan-card together-card"><div className="plan-card-head"><div><span className="plan-icon"><Icon name="people" /></span><p className="eyebrow">TOGETHER PATH</p><h3>Keep the crew in one orbit</h3></div><span className="score-chip">87% group fit</span></div><p className="plan-summary">A relaxed, shared run that preserves the big collective moments—at the cost of Alex&apos;s Subtronics set.</p><div className="plan-run"><div><time>4:20</time><span className="run-dot cyan" /><p><b>Wet Leg</b><small>Lands End · all 3</small></p></div><div><time>5:10</time><span className="run-dot lime" /><p><b>Food court reset</b><small>Taste of the Bay · all 3</small></p></div><div><time>5:45</time><span className="run-dot orange" /><p><b>Charli xcx</b><small>Lands End · all 3</small></p></div></div><button className="plan-accept">Choose this route <Icon name="arrow" size={16} /></button></article>;
}

function SplitPlan() {
  return <article className="plan-card split-card"><div className="plan-card-head"><div><span className="plan-icon split"><Icon name="route" /></span><p className="eyebrow">SPLIT-SMART PATH</p><h3>Everything you love, planned back together</h3></div><span className="score-chip best">Best fit</span></div><p className="plan-summary">Everyone catches their non-negotiable set, with a named meetup and {demoRendezvous.usableBufferMinutes}-minute buffer before the headliner.</p><div className="split-lanes"><div className="split-lane"><div className="lane-avatar"><Avatar member={members[0]} size="small" /></div><div><p className="lane-label">ALEX&apos;S PATH</p><b>Subtronics</b><span>Twin Peaks · 4:15—5:00</span></div><strong>must-see</strong></div><div className="split-lane"><div className="lane-avatars"><Avatar member={members[1]} size="small" /><Avatar member={members[2]} size="small" /></div><div><p className="lane-label">SAM + CHRIS</p><b>Wet Leg</b><span>Lands End · 4:20—5:05</span></div><strong>must-see</strong></div></div><div className="mini-rendezvous"><span><Icon name="pin" size={17} /></span><div><p>{demoRendezvousTime} · {demoRendezvous.anchorName}</p><small>Alex {demoRendezvous.walkingMinutesByMember.Alex} min · Sam + Chris {demoRendezvous.walkingMinutesByMember.Sam} min · {demoRendezvous.anchorKind} + regroup</small></div></div><button className="plan-accept accent">Approve split plan <Icon name="check" size={16} /></button></article>;
}
