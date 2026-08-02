# Dynamic Rendezvous Engine — Phase 1

A mobile-first prototype for a festival coordination product: friends can mark the sets they care about, compare a stay-together plan with a split-smart plan, and see a clear **Now / Next / Reconnect** itinerary.

This phase is intentionally local only. It uses mock Outside Lands data and does **not** include authentication, GPS, Convex, JamBase, OpenAI, or API keys.

## Requirements

- Node.js 20.9 or newer
- npm 10 or newer

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Validate

```bash
npm run lint
npm test
npm run build
```

## Included demo flows

- Three-person home group: Alex, Sam, and Chris
- Preference status controls: **Must See**, **Interested**, and **Skip**
- Stay Together and Split Smartly plan comparison
- Named Taste of the Bay rendezvous with walking ETAs and a time buffer
- Responsive festival map that visualizes each member’s path
- Mobile-first Now / Next / Reconnect home screen
- Deterministic conflict detection and rendezvous scoring backed by seeded festival data

## Planning engine

`lib/planning.ts` implements the Section 11 planning rules without external APIs. It rejects infeasible anchors before scoring the remaining candidates on schedule fit, walking fairness, utility, visibility, readiness for the next set, and crowd penalty.

The Outside Lands demo facts live in `lib/festival-seed.ts`: set times, stage coordinates, named anchors, walking edges, member preferences, and split endpoints. Run `npm test` to verify conflict detection, insufficient-buffer handling, and the successful Taste of the Bay recommendation.

## Next phases

1. Deterministic rendezvous scorer and tests
2. Convex real-time group state
3. Server-side JamBase archive import and caching
4. GPS opt-in, ETA/deviation detection, and re-planning
5. OpenAI structured preference interpretation and explanation copy

See [the project design document](docs/design.md) for the complete product and technical design.
