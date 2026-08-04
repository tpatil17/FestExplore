# Module 0 retrospective: Baseline and engineering workflow

**Completed:** 2026-08-04
**Module goal:** Make the hackathon prototype reproducible, reviewable, and safe to extend.

## What changed

- Added one `npm run check` gate for lint, TypeScript, unit tests, and the production build.
- Declared supported Node.js and npm versions and made `npm ci` the documented installation path.
- Added a module issue template, pull-request template, Conventional Commit guidance, and review expectations.
- Added an MIT license, changelog, security-reporting policy, and secrets/location-data boundaries.
- Recorded the engineering workflow decision in ADR 0001.
- Captured mobile and desktop screenshots, test counts, build output, intentional boundaries, and known limitations in the prototype baseline record.
- Accounted for the previously untracked app icon and professionalization roadmap as release assets.

## What was deliberately unchanged

- No user-facing product behavior changed.
- No Convex schema, function, or deployment state changed.
- No API, authentication, GPS, planning, or AI capability was added.
- The Sites hosting configuration and existing package architecture were preserved.

## Friction and resolution

- The package metadata gained runtime engine requirements without changing dependencies. The lockfile's root metadata was synchronized while preserving the existing resolved dependency graph.
- Back-to-back standard and Sites builds exposed duplicate generated Next.js type files on the development machine. Typecheck, build, and the Sites build now remove only the ignored `.next` output before regenerating it, making repeated validation deterministic.
- The isolated clone showed that npm 11 rejected the inherited lockfile because optional WASM peer entries were incomplete. Declaring the two development-only peers regenerated a lockfile that passes `npm ci`; the app does not import them and they do not expand the browser runtime.
- Development-mode screenshots included framework tooling, so the evidence record labels them as prototype captures rather than marketing assets. A future recruiter release can replace them with hosted production captures.
- The full gate takes longer than an individual unit test. Contributors can use focused checks while iterating, but the complete command remains mandatory before review.

## Evidence

- `npm run check`: passed
- ESLint: passed with zero reported errors
- TypeScript: passed with zero reported errors
- Unit tests: 10 passed, 0 failed
- Next.js production build: passed
- `npm run sites:build`: passed and created the Sites bundle
- Mobile baseline: 390 × 844
- Desktop baseline: 1440 × 1383

## What I learned

The value of the module is not the number of documentation files. It creates a contract for change: locked inputs, bounded work, a repeatable gate, review evidence, and a preserved before-state. That contract makes regressions visible and gives future architectural work a defensible history.

## Interview explanation

> I began by turning the hackathon code dump into a reproducible release. I standardized dependency installation, combined static analysis, tests, and the production build into one gate, documented security and privacy boundaries, and tagged a measured baseline. This lets every later module show an explicit before-and-after result instead of relying on a polished final demo alone.

## Follow-up

Module 1 may improve the public project surface and replace baseline captures with a recruiter-focused demo. It should not reopen Module 0 unless the documented workflow proves insufficient in practice.
