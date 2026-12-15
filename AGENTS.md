# Cohort Desk

Use synthetic data only. Never commit credentials, raw clinical records, or local browser state.
Preserve offline operation with classic scripts and relative assets in dist/. No external requests.
Keep matching evidence separate from recruitment stage. Unknown evidence must remain visible.
Review local-to-standard mappings before applying them. Retain original codes and event history.
Every rule change needs boundary tests. Test event replay, invalid batches and eligibility regressions.
Run npm test and npm run release before tagging. Check the extracted release in a browser.
Record decisions, reviews, limitations and model usage in docs/evidence.md. Never infer model settings.
Review staged files for private data before public distribution.
