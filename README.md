# Asset Preflight
**Local image QA for creative teams and developers.** Early v0.1.0 preview.

Drag in exported assets, choose custom technical delivery requirements, and find files that need re-export before handoff. JSON and CSV reports support creative handoffs; a zero-dependency Node CLI supports automated developer checks. No account, servers, telemetry, API keys, or file modifications.

## Quick start — v0.1.0 preview
[Download Asset Preflight v0.1.0 ZIP](https://github.com/Sharikzafar/asset-preflight/releases/download/v0.1.0/Asset-Preflight-v0.1.0.zip) · [Release notes and checksum](https://github.com/Sharikzafar/asset-preflight/releases/tag/v0.1.0).

Extract the ZIP and open `dist/Asset-Preflight.html` in a current desktop browser. No account or installation. Choose a folder of exports, enter your team's delivery requirements, and read the results. The HTML is standalone, so it can be carried offline.

**Try the synthetic creative-handoff example:** [four sample PNGs and a step-by-step guide](docs/CREATIVE-HANDOFF.md). This checks a fictional 4:5 campaign brief (1080 × 1350 minimum, 15 MiB maximum, 1% ratio tolerance). Two images pass, including an exact duplicate; two fail because of size or aspect ratio. Duplicate count is advisory. Run `node cli.js --policy policy.example.json --json examples/creative-handoff > report.json` for the actual machine-readable result (exit 1 is expected). Node 18+ is only needed for the CLI. No packages need installing.

## Start offline
Open `index.html` in a current desktop browser from the extracted folder (keep `core.js` and `ui.js` beside it). Or double-click `Asset-Preflight.html` in the build output; it is self-contained. Browse files, select a folder or drag multiple regular files. Adjust width/height, ratio tolerance, maximum MiB and allowed image formats. Reassessment happens locally after scanning. Report exports include names and hashes; treat them as private when sharing.

## CLI and CI
Node.js 18 or later, no npm install required.

```sh
node cli.js --help
node cli.js --policy policy.example.json ./exported-assets
node cli.js --policy policy.example.json --json ./exported-assets > report.json
node cli.js --csv ./exported-assets > report.csv
npm test
npm run build
```

The CLI reads a named file or recursively traverses directories for PNG/JPG/JPEG/WebP names, skips dotfiles and symlinks, and never writes to the assets. Output is stdout; exit 0 = no delivery-rule failures; 1 = failed assets (also reviews with `--fail-review`); 2 = input/argument error. Report JSON carries `schemaVersion: 1`, tool version, actual policy and individual results.

## What it checks
- Byte signature, encoded dimensions and reduced width:height, file size, filename/format match.
- Configurable minimum width/height, maximum MiB, exact or tolerance-based target ratio, format allowlist.
- Byte-identical files grouped by SHA-256 — not perceptual similarity.
- Explicit EXIF, XMP, IPTC and possible C2PA **container markers** where supported. Metadata presence is informational; it is not a pass/fail criterion.
- Malformed/truncated header structures fail; extra trailing bytes or ambiguous metadata evidence are shown as review. A 100 MiB limit per file protects the browser from large accidental inputs.

## Honest boundaries
- This is a header/container inspector, NOT a complete decoder or integrity checker. It does not verify PNG CRCs, every JPEG scan, WebP image payloads, or decode the image pixels. Valid-looking headers can still accompany damaged data. It reports encoded dimensions, not orientation-corrected JPEG display dimensions.
- JPEG metadata is read before the first Start of Scan; later/multi-image entries are not scanned. PNG XMP/IPTC text keywords and WebP explicit chunks are container evidence only. Compressed text payloads are not decompressed. JPEG APP11 evidence does not independently prove a valid C2PA manifest.
- NO AI-origin verdict, detector, watermark removal, policy evasion, or prediction of automated platform labels. Absence of markers means only that supported explicit indicators were not observed. It does not verify signatures, C2PA claims, provenance, metadata accuracy, or image authenticity. For cryptographic Content Credentials validation, use an authorized dedicated verifier.
- Delivery presets are intentionally custom rather than platform-rule promises. Exact current platform requirements should be checked with official documentation.
- Read-only and offline by design, but the report includes filenames, hashes and evidence flags; it may reveal confidential work identifiers if shared.

## Source notes
- [C2PA technical specification: format embedding](https://spec.c2pa.org/specifications/specifications/2.5/specs/C2PA_Specification)
- [Google WebP container specification](https://developers.google.com/speed/webp/docs/riff_container)
- [PNG specification](https://www.w3.org/TR/png-3/)
- [Adobe Photoshop file formats: image resources](https://www.adobe.com/devnet-apps/photoshop/fileformatashtml/)

## Project structure
- `core.js`: pure parser, policy evaluator, JSON/CSV helpers (browser and Node)
- `ui.js`, `index.html`, `styles.css`: local browser UI
- `cli.js`: CLI
- `build.js`: builds a self-contained offline HTML from editable sources
- `test/`: synthetic fixtures, parser and CLI tests
- `policy.example.json`: optional rule example

**License:** [MIT](LICENSE). This is early-stage software; no production guarantees are claimed.


Developed with AI assistance under the direction of Sharik Zafar. Feedback and reproducible issues are welcome.
