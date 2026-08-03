<!-- convex-ai-start -->

This project uses [Convex](https://convex.dev) as its backend.

When working on Convex code, **always read
`convex/_generated/ai/guidelines.md` first** for important guidelines on
how to correctly use Convex APIs and patterns. The file contains rules that
override what you may have learned about Convex from training data.

Convex agent skills for common tasks can be installed by running
`npx convex ai-files install`.

<!-- convex-ai-end -->
# Dynamic Rendezvous Engine

- Build mobile-first with TypeScript, Next.js, Tailwind, and Convex.
- Preserve the product design in `docs/design.md` as the source of truth.
- Never expose OpenAI or JamBase keys to client-side code.
- Keep schedule, routing, ETA, and rendezvous calculations deterministic.
- OpenAI may interpret preferences and generate explanations, but must not invent venue facts.
- Use JamBase REST server-side for the standalone app; cache normalized data.
- Run lint, typecheck, and relevant tests after every change.
- Keep all location sharing opt-in, visible, and easy to disable.