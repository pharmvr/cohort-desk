<p align="center">
  <a href="https://pharmvr.github.io/cohort-desk/"><img src="docs/assets/cohort-desk-cover.png" alt="Cohort Desk. Explainable recruitment across hospitals. In the Chennai demo, a lab code mapping changes potential matches from 8 to 19."></a>
</p>

# Cohort Desk

**Find potential trial participants and see why recruitment stalls.** Compare three hospitals, trace a shortfall to the underlying evidence, and follow candidates through screening. The demo runs on 110 synthetic patient records.

<p>
  <a href="https://pharmvr.github.io/cohort-desk/"><strong>Open the live demo</strong></a>
  &nbsp;·&nbsp; <a href="https://github.com/pharmvr/cohort-desk/releases">Download an offline release</a>
  &nbsp;·&nbsp; <a href="docs/evidence.md">Read the Codex evidence</a>
</p>

| What to try | What you’ll see |
| --- | --- |
| **Start guided demo** | Drag the lab-code comparison to reveal 11 additional potential matches at Chennai. |
| **Quick guide** | Open candidate search, chart review, or enrollment progress directly. |
| **Protocol** | Follow a local lab code through the demo vocabulary to the rule used in screening. |

## Run the demo

Open the [live GitHub Pages demo](https://pharmvr.github.io/cohort-desk/) and select **Start guided demo**. Follow the on-screen steps to preview a lab code fix, inspect the evidence, open a candidate record, and compare enrollment with the study target.

The header’s theme switch follows the system preference until you choose a theme. The footer includes the motion control and demo reset.

Extract `cohort-desk.zip` and open `index.html` in a modern browser. Keep all files together. From a source checkout, open [dist/index.html](dist/index.html) directly. The dashboard runs locally without an API key, package installation or external service.

Use only the supplied synthetic records and fictional events. The workspace simulates multiple roles in one browser. Anyone with the files can inspect the full dataset. It has no production permissions, clinical validation, live hospital connections or cross-hospital identity matching.

## Walk through a weekly recruitment review

Start from a fresh demo. The initial **Overview** shows 12 enrollments against a combined target of 30. Each hospital has its own deadline of 31 December 2026.

| Hospital | Potential matches | Enrolled | What to investigate |
| --- | ---: | ---: | --- |
| A · Chennai Central | 8 | 3 | Eleven records use a local lab code that needs review. |
| B · Bengaluru East | 29 | 4 | Sixteen matching charts await assignment. |
| C · Hyderabad South | 23 | 5 | Eight screens failed, six for the same renal criterion. |

1. **Check the mapping at Chennai.** Preview the correction from local code `RENAL_24` to the demo's shared `EGFR` concept. Approve it. The count goes from 8 to 19 while enrollments stay at 3. The eleven affected records are A-001 through A-011. Source observations and protocol thresholds stay fixed.
2. **Open Candidates.** Find B-001 and assign a reviewer. The unassigned backlog falls from 16 to 15. Open a screening failure at Hyderabad to inspect its recorded reason. Historical screening outcomes can differ from a match against the earlier EHR evidence.
3. **Reconcile a study event.** In **Data feeds**, use the EDC sample to enroll A-016, which has already passed screening. Chennai reaches 4 enrollments. Replay the same file and check that the total stays at 4. The IRT sample records randomization separately for A-017.
4. **Trace the change.** Open **Activity** to inspect the site, action and affected record. Try an alternative threshold in **Protocol** and review the resulting cohort. A rule change creates a new version and retains recruitment history.

### Plain-language examples

Use these queries individually. The local parser accepts a bounded vocabulary and rejects unsupported clauses. A partial rule request inherits the other current study criteria.

- `Show verification at Chennai`
- `Show review backlog at site B`
- `Show screening failures at Hyderabad`
- `Find women with T2DM aged 30 to 65, eGFR at least 50 within 60 days, negative pregnancy test`

## How decisions work

The [query parser](dist/query.js) translates supported phrases into a site filter or a draft rule set. The [domain engine](dist/engine.js) evaluates a snapshot against approved rules. The site queue and overview read the same state. A mapping change corrects how a site code is interpreted. A protocol change adjusts the study criteria across sites.

The demo uses a small, ontology-inspired vocabulary and a single local mapping. The mapping connects the synthetic hospital code `RENAL_24` to the demo’s shared eGFR concept. See the [OHDSI vocabulary guide](https://ohdsi.github.io/CommonDataModel/vocabulary) for the standards-based approach that informed the design. The demo models a subset of diagnosis codes, a recorded sex field, pregnancy evidence, and dated renal results. The starting fictional rules use ages 18–75 inclusive, recorded female sex, T2DM, a negative pregnancy result and eGFR at least 45 mL/min/1.73 m² within 90 days. Pregnancy is a simplified status without a collection date. Real protocols require study-specific interpretation and independent review.

- A definite failed criterion yields **Failed**. Otherwise, missing, stale or unmapped evidence yields **Verify**. All supported checks must pass for **Match**.
- Matches include people at later recruitment stages. Avoid adding matches and enrollments together. Backlog counts unassigned matches still at the identification stage.
- Screening, enrollment and randomization are separate events. Screen failures retain their reasons. Later rule changes preserve completed recruitment actions.
- The demo captures workflow states only. No person is contacted, consented or assigned a treatment by the app.

See [requirements and acceptance scenarios](docs/requirements.md) for the research, assumptions and limitations.

## Simulated data feeds

Each example is a separate unquoted CSV batch with an exact header. Use unique event IDs per source. Identical replays are ignored, conflicting replays are rejected, and a bad row rejects the entire batch. Use the supplied synthetic IDs only.

**EHR** updates an existing record with a newer lab result. A-023 has a stale result in the initial data.

```csv
event,id,code,egfr,unit,date
lab01,A-023,EGFR,69,mL/min/1.73m2,2026-12-12
```

**CTMS** updates the site plan.

```csv
event,site,target,deadline
plan01,B,12,2026-12-31
```

**EDC** advances the screening or enrollment stage. A failure requires a reason.

```csv
event,id,stage,reason
screen01,A-016,Enrolled,
```

**IRT** records a randomization for an enrolled participant.

```csv
event,id,randomized
rand01,A-017,true
```

## Test, package and publish

Development checks require Node.js 22 or newer with npm. Packaging also uses the system `zip` and `unzip` executables.

```sh
npm test
npm run release
```

The release command reruns the tests, packages the static assets, checks archive integrity and writes `release/cohort-desk.zip` plus its SHA-256 checksum. Extract the archive into an empty folder, open its entry point and repeat the walkthrough before tagging.

The [GitHub Actions workflow](.github/workflows/verify.yml) verifies pull requests, branch pushes, version tags and manual runs. It uploads the verified archive and checksum as the `offline-release` artifact. Pushing a `v*` tag triggers the publication job after verification. That job creates the corresponding GitHub release or replaces the assets on an existing release for the same tag. Use a new tag for each new version.

See [AGENTS.md](AGENTS.md) for the engineering conventions.

Browser changes persist in local storage when available. Use **Reset demo** to restore the original study.

## Built with Codex

<a href="https://openai.com/codex/">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="dist/brand/openai-blossom-dark.png">
    <img src="dist/brand/openai-blossom-light.png" width="30" alt="OpenAI">
  </picture>
</a>

Cohort Desk is an independent Build with Codex Challenge project. The [Codex evidence](docs/evidence.md) documents the eight lifecycle stages, review findings, and test results. The Blossom is an OpenAI trademark, reproduced from the [official brand assets](https://openai.com/brand/) for development attribution.
