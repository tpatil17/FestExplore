# Prototype baseline: v0.1.0-prototype.0

**Recorded:** 2026-08-04
**Purpose:** Preserve the verified Outside LLMs hackathon prototype before production-hardening modules begin.

## Reproduce the baseline

Prerequisites are Node.js 20.9 or newer, npm 10 or newer, and a Convex development deployment for reactive demo flows.

```bash
git checkout v0.1.0-prototype.0
npm ci
cp .env.example .env.local
npx convex dev
npm run check
```

Replace the placeholder Convex values in `.env.local` through the normal `npx convex dev` setup. JamBase credentials are optional for the cached demo and belong only in the Convex deployment environment.

## Verified environment

| Item | Baseline value |
|---|---|
| Operating system | macOS |
| Node.js used for verification | 24.9.0 |
| npm used for verification | 11.6.2 |
| Framework | Next.js 16 |
| Validation command | `npm run check` |

The declared support floor remains Node.js 20.9 and npm 10 so contributors are not required to match the recording machine exactly.

## Verification evidence

| Gate | Expected baseline result |
|---|---|
| ESLint | Pass, zero reported errors |
| TypeScript | Pass, zero reported errors |
| Unit tests | 10 passed, 0 failed |
| Production build | Pass; `/`, `/_not-found`, and `/icon.png` generated as static routes |
| Sites build | Pass; static client and Worker-compatible server output generated |

The unit suite covers JamBase normalization, live-location risk analysis, GPS-based rendezvous recalculation, overlapping must-see conflicts, insufficient time buffers, and a successful fair-walk rendezvous recommendation.

## Product evidence

### Mobile live plan

![Mobile live plan showing Now, Next, and Reconnect](../screenshots/prototype-mobile-live-plan.png)

### Desktop planning view

![Desktop view showing preference capture and the split-smart plan](../screenshots/prototype-desktop-plan.png)

The social preview in `public/og.png` and application icon in `app/icon.png` are also part of the preserved release.

## Known limitations

- Demo users and public Convex mutations are intentionally unauthenticated.
- The experience is seeded for one three-person group and one festival day.
- Operational set times, stages, anchors, coordinates, and walking edges are curated demo facts rather than a production map feed.
- Browser geolocation is foreground-only, requires explicit opt-in, and accepts points only inside the demo bounds.
- Location persistence uses one replaceable current record per member; production retention enforcement and authorization remain future work.
- OpenAI preference interpretation is not implemented.
- Temporary squad merge, leave, and home-group rejoin behavior described in the design is not implemented.
- The JamBase importer requires deployment-side credentials and enabled JamBase access; it does not expose the API key to the browser.
- Automated CI, end-to-end browser testing, observability, accessibility auditing, and production incident procedures are not yet present.

## Intentional boundaries

The release is a professionalized prototype, not a production service. Later roadmap modules may change authentication, onboarding, data ingestion, component boundaries, resilience, AI evaluation, squad lifecycle, and operations. They must preserve deterministic festival facts and explicit location consent.

## Interview explanation

This baseline creates a measurable before-state. A contributor should be able to explain why locked dependencies, one validation command, acceptance criteria, a changelog, Architecture Decision Records, and a release tag make later work safer and easier to review.
