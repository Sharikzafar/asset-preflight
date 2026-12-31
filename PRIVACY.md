# Privacy and data handling

This candidate has no runtime dependencies, accounts, telemetry, analytics, remote APIs, remote assets or tracking pixels. The HTML includes a network-denying Content Security Policy. The browser reads only files the user selects or drops and computes dimensions, markers and SHA-256 in local memory. CLI reads the supplied paths and writes results to stdout. Neither modifies images.

Reports contain filenames, encoded dimensions, size, SHA-256 and metadata presence flags, rule outcomes, warnings and marker descriptions. They do not contain full EXIF payloads, GPS coordinates or full XMP text. Report content can still be sensitive because filenames, hashes, and metadata evidence may identify a work asset. Choose where to save or share reports; no automatic sharing. Closing/reloading the browser clears the in-memory batch. No persistent browser storage is used.

This is technical QA, not a safety or authenticity scanner. Do not upload sensitive sample files in future public bug reports; use synthetic reproductions.
