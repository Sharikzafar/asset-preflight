# Contributing

Asset Preflight is a narrow delivery QA layer, not a substitute for ExifTool, ImageMagick, C2PA verification or media moderation. Keep changes focused on reproducible local checks for creators and CI pipelines.

1. Start with a real bug or use case, especially format variance, delivery-rule validation, accessibility or report interoperability.
2. Reproduce locally, using a synthetic or publicly redistributable fixture. Never attach client assets, private metadata, personal identifiers, credentials, signed third-party manifests without rights, or confidential screenshots.
3. Run `npm test`, then `npm run build`. Try the self-contained HTML from file:// and validate your change with a real sample, including a failure case.
4. Keep Node 18+ compatibility, zero runtime dependencies (unless a carefully scoped decision changes this), no telemetry, no network calls, and no changes to source image files. Document the limitations of new markers rather than claiming origin/authenticity detection.
5. Submit a small, reviewable contribution with tests, behavior description, and compatible authorship/license information under the MIT license.

No issue review SLA is promised; genuine feedback is welcome.
