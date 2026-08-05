# Security policy

## Supported versions

Dynamic Rendezvous Engine is currently a portfolio prototype. The latest tagged version receives security fixes on a best-effort basis; older prototype tags are preserved for demonstration and are not maintained.

| Version | Supported |
|---|---|
| Latest tagged version | Best effort |
| Older versions | No |

## Reporting a vulnerability

Do not open a public issue containing vulnerability details, credentials, personal data, or a working exploit.

Use GitHub's private vulnerability reporting option from the repository's **Security** tab when it is available. If private reporting is unavailable, contact the repository owner through their GitHub profile first and request a private channel without including exploit details in the initial message.

Include:

- the affected version or commit;
- the vulnerable behavior and likely impact;
- minimal reproduction steps;
- whether secrets, authorization, or location data are involved; and
- any safe mitigation you have identified.

The project owner will acknowledge a report, validate it, and coordinate disclosure after a fix is available. No response-time or bounty commitment is offered for this prototype.

## Sensitive-data boundaries

- JamBase, OpenAI, Convex deployment, and import credentials must remain in server-side deployment environments.
- Browser-exposed variables must never contain secrets.
- Location sharing must be explicit, visible, revocable, audience-scoped, and short-lived.
- Real user location exports and production database snapshots must not be added to issues, pull requests, screenshots, fixtures, or source control.
