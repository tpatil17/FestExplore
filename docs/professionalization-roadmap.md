# Dynamic Rendezvous Engine professionalization roadmap

## Objective

Turn the current hackathon prototype into a professional portfolio project while using each module to practice the engineering habits expected in an entry-level software role.

The finished project should demonstrate that its author can:

- define and communicate a real product problem;
- design a maintainable TypeScript application;
- secure and test a multi-user backend;
- integrate external data and AI without surrendering correctness;
- operate, measure, and release a production service; and
- explain technical decisions, trade-offs, failures, and improvements clearly.

This is not a feature checklist. Each module follows the same learning loop:

1. **Learn:** identify the concepts and risks before coding.
2. **Design:** write the data flow, invariants, and acceptance criteria.
3. **Build:** implement only the module's declared scope.
4. **Prove:** test the happy path, edge cases, and failure behavior.
5. **Explain:** create a recruiter-facing artifact and practice describing the work.

## Current baseline

The prototype already has a strong foundation:

- polished mobile-first Next.js and TypeScript interface;
- deterministic conflict detection and rendezvous scoring;
- Convex-backed reactive preferences, plans, locations, and rendezvous state;
- seeded GPS simulation and explicit browser-geolocation opt-in;
- intent confirmation before live replanning;
- server-only JamBase archive import and normalization;
- unit tests for planning, location analysis, and JamBase normalization; and
- a Sites-compatible build and submission surface.

The largest gaps between the prototype and a professional project are authentication, authorization, real onboarding, modular frontend architecture, automated delivery, integration and end-to-end tests, operational visibility, and a public recruiter-friendly release.

## Dependency map

```mermaid
flowchart TD
    M0["M0: Baseline and engineering workflow"] --> M1["M1: Public project surface"]
    M0 --> M2["M2: Frontend modularization"]
    M2 --> M3["M3: Quality automation and CI"]
    M3 --> M4["M4: Authentication and authorization"]
    M4 --> M5["M5: Real group onboarding"]
    M3 --> M6["M6: Festival data productization"]
    M3 --> M7["M7: Planner hardening and measurement"]
    M4 --> M8["M8: Production location and live resilience"]
    M6 --> M9["M9: Controlled OpenAI integration"]
    M7 --> M9
    M5 --> M10["M10: Squad merge, leave, and rejoin"]
    M8 --> M10
    M9 --> M11["M11: Production readiness"]
    M10 --> M11
    M1 --> M12["M12: Recruiter release package"]
    M11 --> M12
    M1 --> M13["M13: Collaboration and interview readiness"]
    M12 --> M13
```

## Working agreement for every module

Complete modules one at a time. Do not begin the next module until the current exit gate passes.

- Create one GitHub issue containing the module goal and acceptance criteria.
- Work on a focused branch and use descriptive commits.
- Record important choices in a short Architecture Decision Record under `docs/adr/`.
- Preserve deterministic schedule, routing, ETA, and rendezvous calculations.
- Keep OpenAI and JamBase credentials server-side.
- Keep location sharing explicit, visible, scoped, and revocable.
- Run lint, typecheck, relevant tests, and the production build.
- Open a pull request, even when working alone, and write a real description.
- Add a short module retrospective: what changed, what failed, and what was learned.

The reusable Codex prompt for each module is:

```text
Read AGENTS.md, docs/design.md, and Module <number> in
docs/professionalization-roadmap.md. Work only on that module.
Before editing, restate its scope, invariants, risks, and verification plan.
Do not start later modules. Preserve existing behavior unless the module
explicitly changes it. Finish with the module exit gate and a short explanation
of what I should understand well enough to discuss in an interview.
```

---

## Stage A: Establish professional engineering foundations

### Module 0 — Baseline and engineering workflow

**Goal:** Create a clean, reproducible starting point and a professional development workflow.

**Estimated effort:** 1–2 focused days

**Implementation scope**

- Commit or intentionally remove every untracked project asset.
- Replace vague future commit messages with a documented commit convention.
- Add `typecheck`, `check`, and other missing validation scripts to `package.json`.
- Create a module issue and pull-request template.
- Add a license, contribution guide, security-reporting note, and changelog.
- Tag the current hackathon state as a preserved prototype release.
- Record the current test count, build result, known limitations, and screenshots.

**Learning objectives**

- Git branches, commits, pull requests, tags, and semantic versioning
- Reproducible builds and dependency-lockfile discipline
- Scoping work with acceptance criteria

**Expected result:** Anyone can clone the exact baseline, run it, validate it, and understand which limitations are intentional.

**Exit gate**

- Clean working tree
- Fresh clone succeeds using documented commands
- `npm run check` runs lint, typecheck, tests, and build
- Prototype release tag exists

**Recruiter proof:** A professional repository history and a baseline release instead of an unexplained final code dump.

### Module 1 — Public project surface

**Goal:** Make the value of the project understandable within two minutes.

**Estimated effort:** 1–2 days

**Implementation scope**

- Publish a stable Sites deployment.
- Redesign the top of the README around the product pitch, live link, demo video, and screenshot.
- Add a compact architecture diagram and a deterministic-versus-AI responsibility diagram.
- Add feature, privacy, testing, and known-limitations sections.
- Add repository description, website, and relevant GitHub topics.
- Create a one-page case-study outline: problem, constraints, decisions, result, and next steps.

**Learning objectives**

- Technical communication for mixed technical and nontechnical audiences
- Deployment and environment separation
- Honest communication of prototype boundaries

**Expected result:** A recruiter can understand the problem, open the app, watch the core flow, and find the important engineering decisions without running the code.

**Exit gate**

- Live URL works in a signed-out browser
- README contains a visible demo above the setup instructions
- No secrets or private deployment identifiers are committed
- Demo and README claims match implemented behavior

**Recruiter proof:** Live product link, one-minute demo, architecture overview, and transparent limitations.

### Module 2 — Frontend modularization

**Goal:** Turn the single-page prototype into a maintainable feature-oriented frontend without changing behavior.

**Estimated effort:** 3–5 days

**Implementation scope**

- Split `app/page.tsx` into feature components for preferences, plan comparison, live coordination, location, map, rendezvous, and group state.
- Extract focused hooks such as `useDemoGroup`, `useLocationTracking`, and `useRendezvousState`.
- Separate pure view models from Convex mutations and browser APIs.
- Introduce shared types and component-level error, empty, loading, and offline states.
- Preserve the existing visual design and mobile behavior.

**Learning objectives**

- React component boundaries and custom hooks
- Presentational versus stateful components
- Dependency direction and state ownership
- Refactoring with behavior-preserving tests

**Expected result:** A new engineer can locate and change one feature without reading a 700-line page or affecting unrelated flows.

**Exit gate**

- No product behavior or major visual regressions
- Page component acts as composition rather than implementation
- Feature hooks and pure logic have focused tests
- Build and existing tests remain green

**Recruiter proof:** A reviewable frontend architecture and an ADR explaining the chosen boundaries.

### Module 3 — Quality automation and CI

**Goal:** Make correctness repeatable and visible on every change.

**Estimated effort:** 3–5 days

**Implementation scope**

- Add GitHub Actions for install, lint, typecheck, unit tests, and production build.
- Add Convex integration tests with isolated test data.
- Add browser end-to-end tests for preferences, plan approval, route deviation, intent confirmation, and rendezvous recalculation.
- Test error and empty states, not only successful demos.
- Add coverage reporting with meaningful targets for deterministic domain logic.
- Protect the main branch with required checks.

**Learning objectives**

- Testing pyramid and test isolation
- Continuous integration and branch protection
- Unit, integration, and end-to-end test trade-offs
- Reliable test fixtures and deterministic clocks

**Expected result:** Pull requests cannot silently break the core user journey or planner invariants.

**Exit gate**

- CI passes from a clean checkout
- Core demo has one automated end-to-end flow
- Backend negative cases are tested
- Planner and location logic have strong branch coverage

**Recruiter proof:** Public CI checks, test reports, and a concise testing-strategy document.

---

## Stage B: Build a production-capable multi-user core

### Module 4 — Authentication, authorization, and privacy foundation

**Goal:** Replace demo identity assumptions with verifiable user identity and least-privilege access.

**Estimated effort:** 4–7 days

**Implementation scope**

- Add authentication and a signed-in user model.
- Derive user and membership identity from the authenticated session, never client arguments.
- Centralize group, squad, plan, and location authorization helpers.
- Restrict every query and mutation to appropriate members and roles.
- Add negative tests proving cross-group reads, impersonation, and unauthorized writes fail.
- Document location visibility, retention, deletion, and consent rules.

**Learning objectives**

- Authentication versus authorization
- Multi-tenant data isolation
- Threat modeling and privacy-by-design
- Secure server-function design

**Expected result:** Real users can safely use the backend without trusting display names or browser-supplied member IDs.

**Exit gate**

- No public mutation accepts identity as authority
- Cross-group and cross-user access tests fail safely
- Location data is readable only by allowed active-squad members
- Security and privacy documentation is current

**Recruiter proof:** Threat model, authorization matrix, and automated negative-security tests.

### Module 5 — Real group onboarding and membership

**Goal:** Replace the fixed three-person demo with a complete group lifecycle while retaining the demo seed.

**Estimated effort:** 3–5 days

**Implementation scope**

- Create a festival group and choose a festival day.
- Generate expiring invite links and QR codes.
- Join through an authenticated identity and select location-sharing preferences.
- Add member roles, invite revocation, leave-group behavior, and empty states.
- Keep a one-click seeded demo mode for recruiters.

**Learning objectives**

- Transactional workflows and idempotency
- Invite-token security and expiration
- Product onboarding and form validation
- Multi-user state modeling

**Expected result:** A recruiter can create a group in one browser, join from another, and see real membership updates without database seeding.

**Exit gate**

- Create, invite, join, revoke, and leave flows are tested
- Duplicate joins are idempotent
- Invalid and expired invites fail clearly
- Demo mode remains available

**Recruiter proof:** Two-session onboarding video and an invite-security ADR.

### Module 6 — Festival data productization

**Goal:** Turn the JamBase import from backend infrastructure into a reliable, visible product data pipeline.

**Estimated effort:** 3–5 days

**Implementation scope**

- Display normalized JamBase artists, images, genres, days, and billing metadata in the selection experience.
- Keep curated stage times, anchors, and walking edges clearly separated from JamBase discovery fields.
- Add import status, freshness, retry, partial-failure, and stale-cache behavior.
- Make normalization idempotent and preserve stable external IDs.
- Document data provenance and licensing constraints.

**Learning objectives**

- External API contracts and normalization
- Caching, pagination, retries, and idempotency
- Data provenance and graceful degradation
- Server-only secret management

**Expected result:** The UI uses real imported discovery data while operational festival facts remain traceable to curated sources.

**Exit gate**

- Import can be repeated without duplication
- Stale or failed imports do not break the current schedule
- UI displays source and freshness information where useful
- Secrets remain absent from client bundles and logs

**Recruiter proof:** Data-flow diagram, measured import totals, and tests for retries and malformed payloads.

### Module 7 — Planner hardening and measurement

**Goal:** Evolve the seeded demonstration algorithm into a reusable, explainable planning engine.

**Estimated effort:** 4–7 days

**Implementation scope**

- Remove remaining assumptions tied to exactly three members or one known split.
- Generate and rank multiple stay-together and split-friendly options.
- Add constraints for maximum walking time, accessibility, arrival, departure, and break needs.
- Return explicit rejection reasons when no rendezvous is feasible.
- Add randomized/property tests for planner invariants.
- Benchmark realistic group, set, anchor, and route-graph sizes.

**Learning objectives**

- Graph algorithms and constraint satisfaction
- Scoring systems and explainability
- Property-based testing and benchmarking
- Complexity analysis and performance trade-offs

**Expected result:** The planner works for variable group sizes and produces explainable results or explicit failure states without hidden special cases.

**Exit gate**

- Planner accepts generic typed inputs
- Invariants hold across generated test cases
- Benchmarks and complexity notes are published
- Every recommendation lists facts, score factors, and rejected constraints

**Recruiter proof:** Planner technical deep dive, benchmark table, and tests that demonstrate algorithmic reasoning.

### Module 8 — Production location and resilient live mode

**Goal:** Make live coordination safe and useful under imperfect device and network conditions.

**Estimated effort:** 4–7 days

**Implementation scope**

- Support opt-in browser location for the authenticated current user rather than a fixed demo member.
- Add accuracy handling, throttling, stationary backoff, stale-location indicators, and permission recovery.
- Enforce replaceable current-location storage and deletion/expiry policies.
- Handle offline mode, reconnects, duplicate samples, and out-of-order timestamps.
- Keep GPS as evidence while requiring confirmation before intent changes.

**Learning objectives**

- Browser permissions and geolocation uncertainty
- Eventual consistency and time-based data
- Privacy-preserving data minimization
- Resilient UX and failure recovery

**Expected result:** Live mode behaves predictably when permission is denied, location is inaccurate, updates are stale, or connectivity changes.

**Exit gate**

- Stop sharing removes the current location immediately
- No location history is retained unintentionally
- Stale and inaccurate data cannot silently trigger plan changes
- Simulation and real-location paths share tested domain logic

**Recruiter proof:** Privacy/data-lifecycle diagram and a failure-mode demonstration.

---

## Stage C: Add differentiated intelligence and group behavior

### Module 9 — Controlled OpenAI integration and evals

**Goal:** Add useful AI interpretation while keeping all operational festival facts deterministic.

**Estimated effort:** 3–6 days

**Implementation scope**

- Convert free-text music, break, walking, accessibility, and split-comfort preferences into a validated structured schema.
- Generate plain-language explanations from deterministic planner results.
- Validate artist IDs and all structured fields against server-provided allowlists.
- Add timeouts, retries, cost limits, logging, and a deterministic manual fallback.
- Build an evaluation dataset covering ambiguity, unknown artists, prompt injection, and conflicting preferences.

**Learning objectives**

- Structured model outputs and schema validation
- Prompt design, evaluation, and failure handling
- AI cost, latency, and observability
- Safe separation of probabilistic interpretation from deterministic decisions

**Expected result:** Users can describe preferences naturally, but the model cannot invent a set, stage, time, route, or rendezvous anchor.

**Exit gate**

- Server-side API key only
- Evaluation suite meets declared accuracy and invalid-output targets
- Manual preference controls work when OpenAI is unavailable
- Explanations are traceable to planner output

**Recruiter proof:** Evaluation report and an ADR titled “Why the LLM does not plan the itinerary.”

### Module 10 — Squad merge, leave, and rejoin

**Goal:** Complete the product's most differentiated feature: fluid groups without losing the home-group plan.

**Estimated effort:** 5–8 days

**Implementation scope**

- Model one home group and at most one active squad per user.
- Create temporary merges that end after a set, at a time, or manually.
- Implement merge proposals, acceptance, leave-squad, and return-to-home-group actions.
- Preserve home-group itinerary and next reunion throughout the temporary squad.
- Scope location visibility to the active squad and revoke it when the squad ends.
- Resolve concurrent merge/leave actions safely.

**Learning objectives**

- State machines and lifecycle invariants
- Concurrent multi-user transactions
- Versioned plans and conflict resolution
- Privacy rules that follow changing membership

**Expected result:** Two groups can combine for a set, separate, and return to their original plans without losing context or leaking location data.

**Exit gate**

- State-machine transitions and invalid transitions are tested
- A user never has more than one active squad
- Home-group plan remains intact
- Location access changes immediately with squad membership

**Recruiter proof:** Multi-session demo and a documented squad state machine.

---

## Stage D: Operate, release, and present the system

### Module 11 — Production readiness

**Goal:** Demonstrate that the application can be operated, debugged, and maintained after launch.

**Estimated effort:** 4–7 days

**Implementation scope**

- Add structured logs, actionable error reporting, and operational dashboards.
- Define service-level indicators for planner latency, mutation failures, import freshness, and AI fallback rate.
- Add rate limits and abuse controls to sensitive mutations and external actions.
- Add data backup/recovery and environment-separation documentation.
- Run accessibility, keyboard, mobile, performance, and security reviews.
- Add user-friendly error boundaries and recovery actions.

**Learning objectives**

- Observability and incident diagnosis
- Rate limiting, abuse prevention, and operational security
- Accessibility and performance engineering
- Deployment, rollback, backup, and recovery practices

**Expected result:** Failures are visible and recoverable, and the team can explain how it would diagnose and roll back a bad release.

**Exit gate**

- Alerts or dashboards expose declared operational signals
- Rate-limit and failure behavior is tested
- Accessibility and performance findings are documented and addressed
- Release and rollback runbooks are usable

**Recruiter proof:** Production-readiness report, dashboard screenshots, and an incident-response exercise.

### Module 12 — Recruiter release package

**Goal:** Convert the engineering work into a concise, credible hiring signal.

**Estimated effort:** 2–4 days

**Implementation scope**

- Publish a stable `v1.0.0` release and production demo.
- Produce a 60-second product demo and a 3–5 minute technical walkthrough.
- Finish the case study with architecture, trade-offs, metrics, failures, and lessons.
- Add measured resume bullets and a portfolio project page.
- Pin the repository and link the live demo from the GitHub profile.
- Prepare a concise technical presentation and architecture whiteboard.

**Learning objectives**

- Communicating impact rather than listing technologies
- Presenting systems at recruiter and engineering depth
- Translating implementation work into measurable resume evidence
- Defending trade-offs under interview questioning

**Expected result:** A recruiter can evaluate the product quickly, while an engineer can inspect progressively deeper evidence of design and correctness.

**Exit gate**

- Live demo, repository, video, case study, and resume agree
- Every metric is measured and reproducible
- No claim depends on an unimplemented feature
- Technical walkthrough can be delivered without reading notes

**Recruiter proof:** The complete public portfolio package.

### Module 13 — Collaboration and interview readiness

**Goal:** Show that the project developed transferable engineering judgment, not only a finished artifact.

**Estimated effort:** Ongoing alongside and after the roadmap

**Implementation scope**

- Ask engineers to review selected pull requests and respond to feedback publicly.
- Create contributor-friendly issues and accept a small external contribution.
- Make at least one related contribution to an external open-source project.
- Practice debugging, extending, and explaining the code without AI assistance.
- Prepare system-design, behavioral, and code-walkthrough answers from real project events.
- Maintain a learning log of mistakes, corrections, and decisions.

**Learning objectives**

- Code review, collaboration, and written engineering communication
- Receiving and applying feedback
- Technical interviewing and system design
- Responsible, explainable use of AI development tools

**Expected result:** The project provides specific stories for collaboration, ambiguity, debugging, security, performance, failure, and learning questions.

**Exit gate**

- At least two external reviews or contributions are documented
- Candidate can diagram the system and planner from memory
- Candidate can implement a small change and diagnose a failure live
- STAR stories are prepared from actual roadmap modules

**Recruiter proof:** Public review history, contribution activity, and strong project-based interview stories.

## Suggested part-time sequence

This is a guide, not a deadline. Assume roughly 8–12 focused hours per week.

| Weeks | Modules | Milestone |
|---|---|---|
| 1 | 0–1 | Professional baseline and public demo |
| 2–3 | 2–3 | Maintainable frontend and automated quality |
| 4–5 | 4–5 | Secure real-user group lifecycle |
| 6 | 6–7 | Product data and reusable planner |
| 7 | 8 | Privacy-conscious resilient live mode |
| 8 | 9 | Controlled AI feature with evals |
| 9–10 | 10 | Temporary squad lifecycle |
| 11 | 11 | Operational readiness |
| 12 | 12–13 | Recruiter release and interview preparation |

If time is limited, complete Modules 0–4, 7, 9, and 12. That path provides the strongest hiring signal: professional presentation, maintainable code, CI, security, algorithmic depth, disciplined AI work, and a credible release.

## Module completion scorecard

Score each completed module from 0–2 in every category:

| Category | 0 | 1 | 2 |
|---|---|---|---|
| Product | Unclear | Works | User value and trade-offs are clear |
| Design | Implicit | Documented | Alternatives and invariants explained |
| Code | Prototype | Maintainable | Simple boundaries and strong types |
| Tests | Happy path only | Main risks tested | Negative and failure cases tested |
| Operations | Invisible | Errors visible | Measured, recoverable, and documented |
| Communication | No artifact | Basic notes | Recruiter and engineer explanations |
| Understanding | Cannot explain | Can describe | Can defend and modify independently |

A module is complete only when no category is `0` and the total is at least `11/14`.

## Final definition of done

The project is professional when:

- a real user can create and safely use a group without seeded identities;
- permissions prevent cross-user and cross-group access;
- imported data and curated operational facts have clear provenance;
- the planner works generically, is benchmarked, and explains failure;
- location and AI features fail safely and preserve manual alternatives;
- core flows are protected by CI, integration tests, and end-to-end tests;
- production failures can be detected, diagnosed, and rolled back;
- the public repository is easy to understand and run; and
- the author can explain and modify every important part of the system.
