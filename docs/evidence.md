# Codex evidence pack · Cohort Desk

December 15, 2026. The challenge brief and project concept came from the participant. The workspace began with an empty Git repository. Codex implemented the fictional study with delegated AI specialists.

| Stage | Work and reproducible evidence |
| --- | --- |
| Understand | The clinical workflow agent synthesized research on missing mappings, screening workload and feasibility. See [requirements](requirements.md). |
| Plan | The same agent specified users, data owners and acceptance scenarios. The team agreed on the domain API before building the interface. First local commit fc16201 records the plan. |
| Build | The engine agent implemented synthetic records, matching and atomic imports. The clinical agent implemented the bounded query parser and coordinator queue. The lead integrated the dashboard, protocol approval and event history. |
| Test | The testing agent wrote engine and offline regression tests. The parser author added query tests. Run npm test to reproduce the 23 passing tests recorded at release. |
| Review | Independent testing found incompatible lab imports and loss of cumulative screening counts after a later decline. The engine agent corrected both. The lead checked the integrated browser dashboard and its mapping preview from 8 to 19 matches. A further independent review agent hit its usage limit before delivering its report. |
| Document | README.md includes the setup, demo walkthrough, seed counts, rule boundaries and feed examples. AGENTS.md defines maintenance and release checks. |
| Ship | npm run release produced a six-file offline archive with SHA-256 checksum and ZIP integrity verification. The browser loaded the dashboard with 110 records and 12 enrollments. |
| Automate | GitHub Actions builds and checks the archive on pushes and pull requests. A version tag publishes the verified artifact when GitHub grants the workflow release permissions. Hosted CI execution requires the repository to be pushed. |

## Models and effort

The coding session identified GPT-6.3-Astra during implementation and GPT-6.2-Astra during release completion. Specialist agents inherited the session model. No per-agent override or numerical reasoning effort was requested. Per-call effort telemetry was unavailable. Codex was used during development. The released application uses deterministic browser-side rules and requires no model account or API key.

## Reproduce the verification

Run npm run release, then open the extracted index.html. Open Review mapping at Chennai and compare the candidate IDs against the expected eleven. Repeat the EDC import twice to verify the dashboard counts enrollment once. Reset demo restores the initial synthetic dataset. For machine-readable validation run node --test --test-reporter=tap tests/*.test.mjs.

## Scope

Synthetic, browser-local demonstration. Site filters model operational views. Runtime authentication, live clinical integrations and clinical validity require separate implementation and evaluation.

## Motion update

The comparison now follows the slider continuously. At intermediate positions, the interface displays the two actual totals and reveals the projected tiles without changing study data. Background gradients and sections move as visitors navigate and scroll. The motion control and the operating system’s reduced-motion preference govern these effects.

The offline suite checks intermediate positions and both endpoints. All 24 tests passed, and the release command verified the packaged ZIP. The Codex session identified GPT-6.2-Sol for this update. Reasoning-effort telemetry was unavailable.

## Competition release v1.1.0

The Quick guide links each recruitment task to the appropriate tool. The guided walkthrough also gives first-time users a one-click path to an example record. The 24-test suite passed. In headless Chrome, the extracted ZIP completed the Quick guide and guided demo, including the 19-match preview, sample candidate history, enrollment view, and demo completion.

The separate upload pack uses versioned Codex session records for timestamps, model and effort metadata, and reported token counts. It omits raw tool outputs and redacts private details. Earlier entries above reflect the evidence available when those milestones were recorded.

## Branding and vocabulary follow-up

Cohort Desk now has its own mark and separately credits Codex as a development tool. The theme switch follows the operating-system preference until the visitor chooses light or dark. Protocol now shows the local lab code, shared demo concept, and study rule together. The OHDSI vocabulary reference provides standards context for the synthetic mapping.
