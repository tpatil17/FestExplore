# Dynamic Rendezvous Engine

## Product design and implementation brief

**One-line pitch:** A real-time festival coordination app that lets friends follow their own taste, then automatically creates and adapts the next reliable moment to reconnect.

**Core promise:** *See what you love. Do not lose your people.*

**Primary user:** A friend group attending the same festival with overlapping but different artist preferences.

## 1. Problem

Festival groups regularly face conflicting set choices. Existing itinerary apps ask the group to compromise or coordinate through noisy group chats. Once people separate, real-world delays, queues, and changed plans make a static meetup unreliable.

The Dynamic Rendezvous Engine treats a group plan as a living coordination contract:

- who is together now;
- who is intentionally split;
- where and when each person should reconnect next; and
- how that commitment changes when people change direction.

## 2. Product principles

1. **Individual agency first.** A non-negotiable set should not disappear just because the group has different taste.
2. **Every split has an exit plan.** Do not recommend a split without a concrete next rendezvous or explicitly state that the split lasts until the end.
3. **The app should make decisions explainable.** People need a named landmark, time, walking ETA, and reason—not an opaque recommendation.
4. **Live GPS informs; people confirm intent.** GPS can show a deviation, but cannot reliably know why someone changed direction.
5. **Groups are fluid.** People can merge with another group, create a temporary squad, leave a squad, and return to their home group without losing their original plan.

## 3. User roles and group model

| Term | Meaning |
|---|---|
| Home group | The user’s persistent friend group and default itinerary. |
| Active squad | The people a user is currently coordinating with; may be a subset of the home group or a temporary merge. |
| Temporary merge | Two or more groups combined for a specific set, a time window, or until manually ended. |
| Rendezvous | A time-bound, named landmark where specified people agree to reconnect. |

Rules:

- Each person has one home group.
- A person has at most one active squad at a time.
- A temporary merge must have an end condition: after a set, at a time, or manually ended.
- Leaving a squad never deletes the home group itinerary.
- Location visibility defaults to active-squad members only and expires when the squad ends.

## 4. End-to-end user workflow

### A. Create or join a group

1. The organizer creates a festival group and selects a festival day.
2. The app generates a shareable link and QR code.
3. Friends join with a display name and consent to event-duration location sharing.
4. Users can set their location-sharing preference to `always during event`, `only while navigating`, or `off`.

### B. Capture preferences and constraints

Every participant sees a schedule and marks each artist/set:

- **Must see (non-negotiable):** I want to attend this even if the group splits.
- **Interested (negotiable):** I prefer this, but will trade it for a good shared option.
- **Skip:** Do not plan around this for me.

Optional inputs:

- Genre and energy preferences
- Meal, hydration, restroom, and rest-break preferences
- Maximum comfortable walking time
- Accessibility and arrival/departure constraints
- “I prefer to stay together” versus “I am happy to split”

### C. Generate and agree on plans

The engine produces two plan types.

1. **Stay-together plan:** the best shared schedule that maximizes group enjoyment while honoring non-negotiables where possible.
2. **Split-friendly plan:** alternate paths that preserve conflicting must-sees and include a rendezvous after each meaningful split.

For each proposed split, show:

- the members and sets on each path;
- start/end times and routes;
- rendezvous time and landmark;
- each member’s walking ETA;
- time buffer before the next group commitment; and
- a plain-English explanation.

The group votes or accepts one plan. The accepted plan becomes the current itinerary.

### D. Live concert mode

The mobile-first home screen answers three questions immediately:

```text
NOW: Who am I with and where am I going?
NEXT: What is my next set or action?
RECONNECT: When and where do I next meet the group?
```

GPS updates each member’s approximate position and ETA. The system tracks whether people are on the expected path, at a stage, at an anchor, late, or deviating.

### E. Detect and resolve a change

When a user is materially off-route or their ETA makes a rendezvous unlikely, prompt rather than assume:

> You are heading away from Twin Peaks. Are you changing sets, taking a break, or meeting the group?

The user selects a new set/landmark, `running late`, `I am here`, or `stay on plan`.

The engine evaluates the new positions and intent, then does one of the following:

| Situation | Action |
|---|---|
| Original meetup remains feasible | Keep the rendezvous and update ETAs. |
| Members are converging on the same set | Ask whether they want to combine into one active squad. |
| Members have different next destinations | Confirm the intentional split and propose the next feasible rendezvous. |
| Current meetup is impossible | Cancel it, explain why, and propose the best next anchor/time. |
| No useful later reunion exists | Confirm “split until end of festival.” |

### F. Merge, leave, and rejoin groups

When two groups are nearby or share an upcoming set, suggest a temporary merge:

> Your squad and Jordan’s group are both heading to Lands End. Combine for this set?

Users can merge for one set, until a time, or until manually ended. The product preserves their home-group plan and shows its next reunion. A one-tap **Return to home group** restores home-group routing and rendezvous participation.

## 5. Main product outputs

The app must output clear, actionable cards—not just a calendar.

```text
SPLIT APPROVED · 4:15–5:05 PM
Alex → Twin Peaks: Artist A
Sam + Chris → Lands End: Artist B

NEXT RENDEZVOUS · 5:10 PM
Taste of the Bay Food Court
Alex: 3 min walk · Sam + Chris: 4 min walk
25 minutes before the 5:45 PM group headliner
```

Every result should include the status (`proposed`, `accepted`, `at risk`, `updated`, `completed`, or `cancelled`) and an explicit group membership list.

## 6. MVP scope

Build a polished one-festival, one-day experience first.

### Include

- 3 group members
- 3 stages, 12–20 sets, and 8–12 named landmarks
- preference capture with non-negotiable/negotiable choices
- stay-together and split-friendly plan generation
- plan approval and live shared state
- GPS-driven ETA/deviation simulation or real device locations
- manual feedback controls: `Running late`, `Change plans`, `I’m here`
- rendezvous recalculation
- temporary squad merging and returning to home group

### Defer

- universal coverage of every festival
- true crowd-density predictions
- indoor navigation
- background GPS optimization across every mobile operating system
- payments, ticketing, social feeds, and chat

## 7. Data requirements

Use a hybrid source model.

### External discovery data

Use the OutsideLLMs JamBase festival-series archive as the primary source for Outside Lands artist and lineup data. This supplies strong sponsor alignment and lets the product start with a real 2026 bill.

**Standalone app integration (use this, not MCP):**

```bash
# Discover the festival-series id if needed
GET https://api.data.jambase.com/v3/festivals?name=Outside+Lands

# Fetch the full Outside Lands archive once (2008–2026)
GET https://api.data.jambase.com/v3/festivals/13969984/events?expandExternalIdentifiers=true
Authorization: Bearer $JAMBASE_API_KEY
```

The current 2026 edition is `jambase:15738826` (August 7–9). The archive response is paginated and contains a festival-series record plus edition `events`. Each edition includes its name, date range, venue/location, and `performer` records. Performers include a stable JamBase identifier, name, image, genres, performance day, billing rank, headliner flag, and optional Spotify/MusicBrainz identifiers.

Fetch the archive during a server-side import/action, cache the normalized result in Convex, and build the app from the cached data. Do not call JamBase from the browser or refetch the whole archive for every user interaction. The event gives registered OutsideLLMs builders historical archive access after their account email is enabled by the JamBase mentors; the upcoming 2026 edition is available on standard access.

**MCP boundary:** the `getFestivalSeriesArchive` MCP tool is useful when chatting with an AI assistant. The JamBase page explicitly directs standalone apps to the REST endpoint instead, so the production app should use REST while ChatGPT/Codex can use MCP for research and prototyping.

### Curated festival-day seed data

Create a source-controlled JSON file for the demo. It is more reliable than depending on an incomplete live festival schedule or map.

```json
{
  "stages": [{ "id": "lands-end", "name": "Lands End", "x": 18, "y": 35 }],
  "sets": [{ "id": "set-a", "artist": "Artist A", "stageId": "lands-end", "start": "2026-08-07T16:15:00-07:00", "end": "2026-08-07T17:00:00-07:00", "genres": ["indie"] }],
  "anchors": [{ "id": "food-court", "name": "Taste of the Bay Food Court", "kind": "food", "x": 52, "y": 34, "visibility": 0.95, "crowdLevel": 2 }],
  "walkEdges": [{ "from": "lands-end", "to": "food-court", "minutes": 4 }]
}
```

Required fields:

- `stages`: coordinate, name, capacity/crowd estimate
- `sets`: artist, stage, start/end, genres, optional popularity score
- `anchors`: food, water, restroom, exit, landmark; coordinate, utility, visibility, crowd estimate
- `walkEdges`: curated walking minutes between important nodes
- `groupPreferences`: participant + set + preference level

The JamBase Outside Lands archive supplies performers, day and billing metadata—not stage assignments, exact set start/end times, festival-ground coordinates, food/water/restroom anchors, or walking routes. Add those fields through a permitted official schedule/map source or a clearly labelled demo seed file. Never allow the LLM to invent set times, locations, or walking times.

## 8. Technical architecture

```text
Next.js / TypeScript client
  ├─ Festival map and live itinerary UI
  ├─ Browser GPS + user feedback controls
  └─ Convex reactive queries

Convex backend
  ├─ User/group/squad/rendezvous data
  ├─ Real-time subscriptions
  ├─ Plan and rendezvous calculation functions
  ├─ Secure actions for JamBase and OpenAI calls
  └─ Scheduled checks for overdue rendezvous

External services
  ├─ JamBase API: discovery data
  └─ OpenAI API: preference extraction, clustering, explanation copy
```

Suggested stack:

- Next.js + TypeScript + Tailwind CSS
- Convex for database, functions, presence, and real-time updates
- OpenAI Responses API with Structured Outputs/function calling
- JamBase Concert Data API
- SVG venue map for MVP; add a mapping/routing provider only if time remains
- Vercel (or equivalent) deployment

Keep API keys exclusively in server-side/Convex environment variables. Do not ship JamBase or OpenAI secrets to the browser.

## 9. Convex data model

```text
users(id, name, locationSharingMode, lastLocation, lastLocationAt)
groups(id, festivalId, name, ownerId, inviteCode)
groupMembers(id, groupId, userId, role, homeGroupId)
squads(id, homeGroupId, type, status, endsAt, currentPlanId)
squadMembers(id, squadId, userId, joinedAt)
festivals(id, name, timezone)
stages(id, festivalId, name, x, y)
sets(id, festivalId, artistId, stageId, startsAt, endsAt, genres)
anchors(id, festivalId, name, kind, x, y, visibility, crowdLevel)
preferences(id, userId, setId, level)
plans(id, groupId, type, status, version, acceptedAt)
planItems(id, planId, squadId, setId, startsAt, endsAt)
rendezvousPlans(id, planId, squadId, anchorId, startsAt, expiresAt, status)
rsvpResponses(id, rendezvousId, userId, status, updatedAt)
locationPings(id, userId, lat, lng, accuracyMeters, recordedAt)
```

For the hackathon, retain only recent location pings and clearly expose an end-location-sharing control.

## 10. Core backend functions

```text
createGroup(festivalId, name)
joinGroup(inviteCode, displayName)
setPreference(setId, level)
generatePlanOptions(groupId)
acceptPlan(planId)
recordLocation(lat, lng, accuracyMeters)
updateIntent(type, destinationId?)
detectPlanRisk(planId)
calculateRendezvous(squadIds, nextSharedCommitment)
acceptRendezvous(rendezvousId)
reportRunningLate(rendezvousId)
createTemporaryMerge(squadIds, endsAt)
leaveSquad(squadId)
returnToHomeGroup()
```

## 11. Rendezvous calculation

The algorithm must be deterministic and testable.

1. Determine the active squad paths and expected endpoint/time for each path.
2. Identify the earliest valid time window after those paths and before the next shared commitment.
3. For each candidate anchor, calculate walking ETA for every attendee using the route graph or GPS position.
4. Reject candidates that do not leave a minimum safety buffer (default: 10 minutes).
5. Score viable candidates:

```text
score = scheduleFit
      + walkingFairness
      + utilityValue
      + landmarkVisibility
      + nextSetReadiness
      - crowdPenalty
      - missedSetPenalty
```

6. Return the highest-scoring named landmark with arrival times and a human-readable explanation.

Use live GPS to replace planned end coordinates when someone has deviated. GPS alone must not silently rewrite their chosen destination; request confirmation of intent.

## 12. GPS and privacy behavior

- Get explicit opt-in before location sharing.
- Update while active at a practical interval (for example, 15–30 seconds); reduce updates when stationary.
- Use geofences around stages and approved rendezvous anchors to identify likely arrival.
- Mark a plan `at risk` when ETA exceeds rendezvous time plus the defined grace period, or when movement is materially away from the route.
- Ask a lightweight intent question after a deviation.
- Make `Stop sharing` immediate and obvious.
- Explain that shared location is visible only to the current active squad and expires at event end or when the squad ends.

## 13. OpenAI responsibilities

OpenAI should interpret preferences and explain recommendations. It should not be the source of operational festival facts.

Inputs to model:

- individual free-text preferences
- a safe, compact list of artists and their known tags
- current plan options and deterministic schedule results

Structured outputs:

```json
{
  "genres": ["electronic", "indie"],
  "energyLevel": "high",
  "breakPreferences": ["food"],
  "mustSeeArtistIds": ["artist-a"],
  "splitComfort": "open"
}
```

Use the model to phrase messages such as: “This split preserves Alex’s must-see without making Sam and Chris miss theirs; you can all reunite with a 25-minute buffer.” Validate all structured output before writing it to the database.

## 14. UX screens

1. **Festival selection / group creation** — create group, invite link, QR code.
2. **Preference capture** — swipeable schedule with Must See / Interested / Skip.
3. **Plan comparison** — Stay Together versus Split Smartly, with a clear trade-off summary.
4. **Plan approval** — group vote / accepted state.
5. **Live home** — Now, Next, Reconnect; map, countdown, active squad, group ETA status.
6. **Change-plan sheet** — choose next set, break, meet group, or remain on plan.
7. **Rendezvous update card** — accept, report late, decline, or select alternate plan.
8. **Squad management** — merge, leave, return to home group, visibility controls.

## 15. Hackathon demo script

1. Create a three-person group and show conflicting preferences.
2. Mark Alex’s EDM set and Sam/Chris’s indie set as non-negotiable.
3. Generate the Stay Together and Split Smartly options.
4. Accept the split-friendly plan; show instant updates across two browser windows/phones.
5. Simulate Alex moving toward Twin Peaks and Sam/Chris toward Lands End.
6. Change Sam’s destination or mark Sam as late.
7. Show the old rendezvous becoming at risk and the engine suggesting an updated meeting point.
8. Demonstrate a temporary merge with another group for the shared headliner.
9. Return Alex to the original home group and show the preserved next home-group meetup.

## 16. Codex build prompts

Use these incrementally; do not ask Codex to build every feature at once.

### Prompt 1: scaffold

> Create a mobile-first Next.js TypeScript app named Dynamic Rendezvous Engine. Use Tailwind and Convex. Implement mock festival seed data, a responsive festival map, and a simple schedule screen. Do not add external API calls yet. Add a README with local setup instructions.

### Prompt 2: data and planning

> Add a Convex schema for users, groups, group members, festivals, stages, sets, anchors, preferences, plans, plan items, squads, squad members, and rendezvous plans. Implement preference capture with Must See, Interested, and Skip. Seed a single demo festival day and implement deterministic Stay Together and Split Smartly plan generation.

### Prompt 3: rendezvous logic

> Implement a deterministic rendezvous scorer using known set end times, route-edge walking minutes, anchor utility/visibility/crowd scores, and a 10-minute minimum buffer. Return the top three proposed rendezvous anchors with member ETAs and reasons. Add unit tests for conflict, insufficient-buffer, and fair-walk-time cases.

### Prompt 4: live coordination

> Add live group state using Convex subscriptions. Build a Now / Next / Reconnect home screen. Support location simulation, Running Late, I’m Here, and Change Plans actions. When plan feasibility changes, calculate a revised rendezvous and update all connected clients.

### Prompt 5: groups

> Add home groups and temporary squads. A user may temporarily merge with another squad for one set or until a specified time, leave an active squad, and return to their home group. Preserve the home-group itinerary and scope location visibility to active-squad members.

### Prompt 6: AI integration

> Add an OpenAI server-side integration using Structured Outputs to convert free-text music and break preferences into validated preference fields. Keep scheduling, routes, times, and anchor selection deterministic; use the model only for preference interpretation and explanation copy. Store API keys in server-side environment variables.

## 17. SITES submission content

Confirm the event’s exact SITES requirements, then create a compact project page containing:

- **Title:** Dynamic Rendezvous Engine
- **Tagline:** See what you love. Do not lose your people.
- **Problem:** Groups sacrifice favorite sets or lose coordination after splitting.
- **Solution:** Personalized paths plus real-time, adaptive rendezvous planning.
- **Demo:** live app link and a 60–90 second screen recording.
- **Sponsor use:** JamBase for discovery data, Convex for reactive group state, OpenAI for preference interpretation and clear plan explanations.
- **Technical summary:** Next.js, TypeScript, Convex, OpenAI, JamBase, GPS.
- **Repository:** public GitHub link and clear setup steps.
- **Privacy note:** opt-in, event-limited live location sharing.

## 18. Success criteria

The prototype succeeds if a judge can:

1. Join a group in under a minute.
2. Mark conflicting artist preferences.
3. Understand why a split is recommended.
4. See a named, feasible meeting plan with ETAs.
5. Change one person’s plans and watch all clients receive a sensible recalculation.
6. Merge and return to a home group without losing context.
