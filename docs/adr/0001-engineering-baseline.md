# ADR 0001: Establish a reproducible engineering baseline

- **Status:** Accepted
- **Date:** 2026-08-04
- **Decision owners:** Project maintainer
- **Roadmap module:** Module 0 — Baseline and engineering workflow

## Context

The hackathon prototype demonstrates the product idea, but its repository did not provide one validation command, contribution rules, release history, security-reporting guidance, or a preserved baseline. That makes the project harder to reproduce and makes future changes difficult to review against a known state.

## Decision

The project will:

1. use `npm ci` and the committed `package-lock.json` for reproducible dependency installation;
2. declare the optional `@emnapi/core` and `@emnapi/runtime` WASM peers as development dependencies so npm 11 can validate the cross-platform Tailwind/Next.js dependency graph during a clean install;
3. support Node.js 20.9+ and npm 10+ through declared package engines;
4. use `npm run check` as the local release gate, running lint, TypeScript validation, unit tests, and the production build from clean generated Next.js output;
5. scope work with a module issue and pull-request template;
6. use Conventional Commit-style messages and SemVer-compatible release tags;
7. record notable changes in `CHANGELOG.md` and architectural decisions under `docs/adr/`; and
8. preserve the verified hackathon state as `v0.1.0-prototype.0` with a dated evidence record.

## Consequences

### Benefits

- Contributors and reviewers have one documented path from clone to validation.
- Regressions are easier to identify because every module begins from a tagged baseline.
- Repository history communicates engineering intent to recruiters and collaborators.
- Security, privacy, and secrets expectations are visible before contributions begin.

### Costs and trade-offs

- The full check runs a production build and is slower than running an individual test during development.
- Typecheck and build remove the ignored `.next` directory first, so generated output cannot be treated as durable local state.
- Two WASM support packages are explicit development dependencies even though application code does not import them; this keeps npm's platform-optional peer graph reproducible and they are not included as browser runtime dependencies.
- Conventional commits and decision records add lightweight process overhead.
- Supporting a Node/npm range is convenient for contributors but is less exact than a containerized toolchain; CI will become the canonical runtime in Module 3.

## Alternatives considered

- **Document separate commands only:** faster to add, but contributors can skip a gate and CI cannot invoke a single canonical check.
- **Adopt a full release automation tool now:** useful later, but premature before CI and a stable release cadence exist.
- **Containerize the development environment:** improves parity, but adds complexity that is not justified for the current prototype.

## Verification

- A clean dependency install uses `npm ci`.
- `npm run check` completes successfully.
- The baseline record contains test/build evidence, limitations, and screenshots.
- The verified commit is tagged `v0.1.0-prototype.0`.
