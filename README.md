# Dynamic Rendezvous Engine

A mobile-first prototype for a festival coordination product: friends can mark the sets they care about, compare a stay-together plan with a split-smart plan, and see a clear **Now / Next / Reconnect** itinerary.

The current build uses a deterministic local planning engine, Convex for reactive demo group and location state, an opt-in browser geolocation flow, and a server-only JamBase archive importer. It does **not** yet include authentication, OpenAI, or browser-visible API keys.

## Requirements

- Node.js 20.9 or newer
- npm 10 or newer

## Run locally

```bash
npm ci
npx convex dev
```

The first Convex setup creates a development deployment, generates `convex/_generated`, writes `NEXT_PUBLIC_CONVEX_URL` to `.env.local`, and pushes the schema/functions. Keep it running, then start Next.js in a second terminal:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Validate

```bash
npm run check
```

`npm run check` runs lint, TypeScript validation, all unit tests, and the production build in the same order used for pull requests. See [CONTRIBUTING.md](CONTRIBUTING.md) for the complete development workflow.

## Included demo flows

- Three-person home group: Alex, Sam, and Chris
- Preference status controls: **Must See**, **Interested**, and **Skip**
- Stay Together and Split Smartly plan comparison
- Named Taste of the Bay rendezvous with walking ETAs and a time buffer
- Responsive festival map that visualizes each member’s path
- Mobile-first Now / Next / Reconnect home screen
- Deterministic conflict detection and rendezvous scoring backed by seeded festival data
- Convex-backed groups, memberships, preferences, plans, squads, and rendezvous state
- Cross-session updates when a member accepts a plan or reports that they are late
- Seeded GPS simulation for each member, including an approaching route and a direction-change scenario
- Explicit browser geolocation opt-in for Alex, with a visible stop-sharing control
- Late and moving-away detection that asks for intent before changing the plan
- Live rendezvous recalculation from current positions and the seeded walking graph

## Test location-aware replanning

1. Open **Live plan** and find **GPS Lab** beneath the festival map.
2. Pick Alex, Sam, or Chris and press **Start simulation**.
3. Press **Advance route** until the final direction-change sample. The member is flagged at risk and receives a neutral check-in prompt.
4. Choose **Still coming**, **Need 10 min**, or **Meet at next set**. Convex resolves the prompt and updates the rendezvous time, anchor, ETAs, and buffer across browser sessions.
5. Press **Reset** to restore the seeded route and Taste of the Bay rendezvous.

Simulation is the default and requires no browser permissions. **Enable for Alex** is the only action that starts `navigator.geolocation.watchPosition`. Browser samples are accepted only inside the local Outside Lands demo bounds, stored as one replaceable current-location record per member, and removed with **Stop sharing**. No location history is retained.

## Verify real-time updates

1. Run `npx convex dev` and `npm run dev`.
2. Open `http://localhost:3000` in two browser windows.
3. In either window, open **Build plan** and change an artist preference. Both windows update that member’s choice.
4. Approve a plan in either window. Both windows update the accepted-plan badge.
5. Select a member and click **Running late**. Both windows mark the rendezvous at risk and update that member’s status.

The app seeds the Outside Lands demo on first connection. You can also run `npm run convex:seed`; the mutation is idempotent.

The current public mutations are intentionally unauthenticated for the three-person hackathon demo. Add authentication and derive membership from the signed-in identity before using this backend with real users.

## Import the Outside Lands archive from JamBase

The JamBase REST request runs only inside an internal Convex action. Set the API key in the Convex deployment environment—never in `.env.local` and never with a `NEXT_PUBLIC_` name:

```bash
npx convex env set JAMBASE_API_KEY
IMPORT_TOKEN="$(openssl rand -hex 32)"
npx convex env set JAMBASE_IMPORT_TOKEN "$IMPORT_TOKEN"
```

Request the import from the terminal. The token gates the server-side scheduler trigger; it is not the JamBase API key:

```bash
npx convex run jambase:requestOutsideLandsImport \
  "{\"importToken\":\"$IMPORT_TOKEN\",\"force\":false}"
unset IMPORT_TOKEN
```

The importer fetches every paginated edition from `GET /v3/festivals/13969984/events?expandExternalIdentifiers=true`, normalizes the response, and caches it for 24 hours. Repeated requests return the existing cache unless `force` is `true`.

Check the asynchronous import and inspect the cached 2026 lineup:

```bash
npm run convex:jambase:status
npm run convex:jambase:lineup
```

Cached data is split into festival series, editions, artists, and edition-specific performances. Artist records contain normalized names, genres, images, JamBase IDs, Spotify IDs, and MusicBrainz IDs; performance records contain the festival day, billing rank, and headliner flag. The curated demo schedule remains the source for stage assignments, exact set times, map coordinates, and walking routes because JamBase does not provide those operational fields.

## Planning engine

`lib/planning.ts` implements the Section 11 planning rules without external APIs. It rejects infeasible anchors before scoring the remaining candidates on schedule fit, walking fairness, utility, visibility, readiness for the next set, and crowd penalty.

The Outside Lands demo facts live in `lib/festival-seed.ts`: set times, stage coordinates, named anchors, walking edges, member preferences, and split endpoints. Run `npm test` to verify conflict detection, insufficient-buffer handling, and the successful Taste of the Bay recommendation.

## Next phases

1. Add authentication and membership authorization
2. Map cached JamBase performers onto a permitted official set-time/stage source
3. Add production GPS map calibration, background-permission UX, and data-retention controls
4. OpenAI structured preference interpretation and explanation copy

See [the project design document](docs/design.md) for the complete product and technical design.
Use the [professionalization roadmap](docs/professionalization-roadmap.md) to evolve the hackathon prototype module by module into a production-ready portfolio project.

Project governance and history are documented in [CONTRIBUTING.md](CONTRIBUTING.md), [SECURITY.md](SECURITY.md), [CHANGELOG.md](CHANGELOG.md), and [the prototype baseline record](docs/baselines/prototype-v0.1.0.md).
