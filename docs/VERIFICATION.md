# Verification — v0.1.0
- 21 automated Node tests passed in the development environment, covering formats, metadata markers, policy, CLI JSON/CSV, hashing and simulated UI behavior.
- Actual macOS Safari desktop rendering and synthetic demo verified: four files, three pass, one fails, two duplicates; changing to a 4:5 ratio produces two passes and two failures. No image upload.
- Live browser drag-and-drop, keyboard traversal, responsive mobile width and export downloads have not all been manually checked; automated tests cover simulated UI flows. No full decoder, authenticity verification, or platform-label prediction.
