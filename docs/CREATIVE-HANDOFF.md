# Creative handoff check — real example, synthetic artwork
Asset Preflight v0.1.0 preview is a dependency-free local technical asset checker.

## Run from a clean download
1. Download the [verified v0.1.0 release archive](https://github.com/Sharikzafar/asset-preflight/releases/download/v0.1.0/Asset-Preflight-v0.1.0.zip) (44,600 bytes).
2. Extract it. Double-click `dist/Asset-Preflight.html` in an up-to-date desktop browser. No install/account needed. Inspect source and verify the release hash if desired:
   `e6a95e78f812c612d15aadd99585bc4a88f4c9f19dec9e19cce6a4bb31078752`.
3. Use the synthetic `examples/creative-handoff` folder from the current repository; if you use the original v0.1.0 release ZIP, copy the example folder into the extracted folder first. You can also choose the sample files directly via the UI. Set minimum width 1080, height 1350, ratio 4:5, tolerance 1%, maximum 15 MiB, allow PNG/JPEG/WebP. These are a fictional delivery brief, not a social-media platform rule.
4. Optional Node.js 18+ CLI from the extracted folder, no dependency install:
   `node cli.js --policy policy.example.json --json examples/creative-handoff > report.json`
   The exit code is intentionally 1 with the two incorrect assets. Use a CSV export to pass the issues to a designer:
   `node cli.js --policy policy.example.json --csv examples/creative-handoff > report.csv`.

| Synthetic file | Actual dimensions | Outcome | Why |
| --- | ---: | --- | --- |
| campaign-portrait.png | 1080 × 1350 | PASS | Correct size and aspect |
| campaign-copy.png | 1080 × 1350 | PASS | Same SHA-256 as portrait; duplicate count 2 |
| campaign-small.png | 540 × 675 | FAIL | Too narrow and too short |
| campaign-square.png | 1080 × 1080 | FAIL | Wrong ratio and too short |

Byte-identical duplicates remain policy PASS; the duplicate count is advisory. The four fixtures were generated for this guide from simple shapes and colors (no client work or real people). Actual CLI report exported JSON and CSV with intended exit 1. Review reports before sharing: filenames and hashes may expose private identifiers.

## Deliver with CI
Before committing image assets, run the CLI with your project's checked-in policy. Exit 0 means no rule failures, 1 flags failed delivery checks, 2 means bad input or arguments. Use `--fail-review` if warnings should make the gate fail too. Keep review reports local or redact confidential inputs.

The tool checks supported headers and containers, not pixels or complete integrity, and it reports encoded dimensions (not orientation-corrected JPEG display dimensions). Metadata flags show explicit observed fields or possible C2PA container evidence only; they are not AI detection or authenticity/provenance validation. It does not edit files. For cryptographic Content Credentials verification use a dedicated authorized verifier.
