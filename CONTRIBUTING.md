# Contributing to Dynamic Rendezvous Engine

Thank you for helping improve the project. This repository is developed in small, reviewable modules so that product behavior, technical decisions, and validation remain easy to understand.

## Prerequisites

- Node.js 20.9 or newer
- npm 10 or newer
- A Convex development deployment for live application work

Install the exact dependency graph recorded in `package-lock.json`:

```bash
npm ci
```

Do not edit the lockfile by hand. Commit it whenever an intentional dependency change updates it.

## Development workflow

1. Create or select a GitHub issue with a goal, bounded scope, acceptance criteria, and verification plan.
2. Create a focused branch from the current default branch. Use `codex/<topic>` for Codex-assisted work or `<type>/<topic>` for manual work.
3. Make the smallest coherent change that satisfies the issue. Keep unrelated cleanup separate.
4. Add or update tests for behavior changes.
5. Run the full local gate:

   ```bash
   npm run check
   ```

6. Open a pull request using the repository template. Explain the user outcome, implementation decisions, risks, and evidence.
7. Use squash merge for a single logical change or preserve commits when they tell a useful engineering story.

## Commit convention

Use Conventional Commit-style messages:

```text
<type>(optional-scope): <imperative summary>
```

Accepted types:

- `feat`: user-visible capability
- `fix`: defect correction
- `refactor`: internal structure without behavior change
- `test`: test-only change
- `docs`: documentation-only change
- `build`: dependencies or build tooling
- `ci`: automated validation or delivery
- `chore`: repository maintenance

Examples:

```text
feat(planning): explain rejected rendezvous anchors
test(location): cover stale GPS samples
docs: record the prototype baseline
```

Keep the subject concise and describe the outcome. Use the commit body for motivation, trade-offs, migrations, or follow-up work. Add `BREAKING CHANGE:` in the footer when consumers must change how they use the project.

## Engineering boundaries

- Treat `docs/design.md` as the product source of truth.
- Keep schedule, routing, ETA, and rendezvous calculations deterministic.
- Do not let an LLM invent set times, venue facts, routes, or meeting anchors.
- Keep JamBase and OpenAI credentials in server-side deployment environments.
- Make location sharing opt-in, visible, revocable, and limited to its stated audience and lifetime.
- Read `convex/_generated/ai/guidelines.md` before changing anything under `convex/`.

## Pull-request expectations

A reviewable pull request includes:

- the issue or module it closes;
- an explicit list of behavior that is in and out of scope;
- screenshots for user-interface changes;
- tests for new or changed behavior;
- privacy and security impact notes;
- the result of `npm run check`; and
- an Architecture Decision Record in `docs/adr/` when a choice affects future modules.

## Security

Never commit `.env.local`, deployment credentials, API keys, import tokens, private location data, or production exports. Follow [SECURITY.md](SECURITY.md) to report a vulnerability privately.
