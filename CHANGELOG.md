# Changelog

All notable changes to this project are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html). Prototype labels are SemVer pre-release identifiers and do not imply production readiness.

## [Unreleased]

### Planned

- Authentication, membership authorization, and privacy hardening
- Real group onboarding and invite flows
- Controlled OpenAI preference interpretation with evaluations

## [0.1.0-prototype.0] - 2026-08-04

### Added

- Mobile-first Now / Next / Reconnect experience for a three-person Outside Lands demo group
- Must See, Interested, and Skip preference controls
- Stay Together and Split Smartly itinerary comparison
- Deterministic conflict detection, route timing, and rendezvous scoring
- Convex-backed live group, plan, preference, location, and rendezvous state
- Opt-in browser geolocation and deterministic GPS simulation
- Server-only JamBase Outside Lands archive import and normalized cache
- Sites-compatible build, app icon, and social preview
- Repository workflow, validation scripts, contribution guidance, security reporting, and prototype baseline evidence

### Known limitations

- Demo identities and public mutations are not authenticated
- Festival set times, map coordinates, anchors, and routes are curated demo data
- Browser GPS is foreground-only and calibrated only for the demo map bounds
- OpenAI preference interpretation and temporary squad merge/rejoin are not implemented

[Unreleased]: https://github.com/tpatil17/FestExplore/compare/v0.1.0-prototype.0...HEAD
[0.1.0-prototype.0]: https://github.com/tpatil17/FestExplore/releases/tag/v0.1.0-prototype.0
