# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.1] - 2026-12-24

### Security

- Runtime dependency `ws` updated to 8.23.4 (GHSA-37g9-w4hg-h9qr: memory exhaustion through unbounded automatic pong replies).

### Fixed

- A Monzo server that never answers no longer blocks the integration for up to five minutes: every request now gives up after 15 seconds.

## [1.1.0] - 2026-12-10

### Added

- First version of the Monzo integration, created from the Gladys JavaScript template: OAuth2 connection to Monzo (UK, cloud), one device per open account (balance, balance including pots, spent today) and per savings pot, polled at the user's interval.
- Scene trigger `balance_changed`, scene actions `refresh_balances` and `get_balance`, dashboard widget `monzo_balances`.
- Descriptions and texts in English, French, German and Spanish.

### Changed

- The SDK `@gladysassistant/integration-sdk` is already at its latest version (0.16.1): no upgrade needed.

### Removed

- The template's demo devices, Open-Meteo weather driver and sample scene entries.

[Unreleased]: https://github.com/gboulvin/gladys-monzo/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/gboulvin/gladys-monzo/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/gboulvin/gladys-monzo/releases/tag/v1.1.0
