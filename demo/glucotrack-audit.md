# Audit pack — GT — GlucoTrack (demo, fictional)

Generated 2026-11-21T07:42:00.699Z. Standards: IEC 62304 (traceability), ISO 14971 (risk control).

## Summary

- Requirements: 6, fully traced (task + code + test): 5
- Gaps: 6
- Decisions in force: 5 (of 5 recorded)
- Possible contradictions to review: 2

## Traceability matrix

| Requirement | Risks | Tasks | Code | Tests | Decisions |
|---|---|---|---|---|---|
| GT-1 Record glucose readings from the BLE meter | — | GT-10 | a1b2c3d | GT-30 | — |
| GT-2 Store glucose readings locally on the device for 30 days | GT-20 | GT-11 | b2c3d4e | GT-31 | D-1, D-3 |
| GT-3 Encrypt stored readings at rest | GT-21 | GT-12 | c3d4e5f | GT-32 | — |
| GT-4 Alert the user when glucose is below 70 mg/dL | GT-22 | GT-13 | d4e5f6a | GT-33 | D-4 |
| GT-5 Display readings in mg/dL by default | — | GT-14 | e5f6a7b | GT-34 | D-5 |
| GT-6 Export a PDF report for the clinician | — | GT-15 | — | — | — |

## Gaps

- **requirement-without-test** — GT-6 has no verifying test
- **implementation-without-code** — GT-6: implementing tasks GT-15 have no commits
- **risk-without-control** — GT-23 has no risk-control requirement (ISO 14971)
- **commit-without-issue** — commit f6a7b8c "hotfix chart rendering" references no issue
- **task-without-requirement** — GT-16 implements no requirement
- **task-without-requirement** — GT-17 implements no requirement

## Decision log

| ID | Date | Decision | Rationale | Source | Status |
|---|---|---|---|---|---|
| D-1 | 2026-10-12 | store glucose readings locally on the device, not in the cloud, because readings must be available offline (GT-2). | readings must be available offline (GT-2). | confluence: Architecture / Data storage | in force |
| D-2 | 2026-10-14 | encrypt stored readings with the device keychain because a lost phone must not expose health data. | a lost phone must not expose health data. | jira-comment: GT-3 comment | in force |
| D-3 | 2026-10-20 | keep readings for 30-day retention on the device so that storage stays small (GT-2). | storage stays small (GT-2). | confluence: Architecture / Data storage | in force |
| D-4 | 2026-10-28 | the low-glucose threshold is 70 mg/dL, configurable only by the clinician (GT-4). | — | bitbucket-pr: PR #7 low-glucose alert | in force |
| D-5 | 2026-11-02 | show mg/dL by default because our launch market is the US (GT-5). | our launch market is the US (GT-5). | confluence: Product / Units | in force |

## Possible contradictions (human review required)

- GT-16: against D-1 "store glucose readings locally on the device, not in the cloud, because readings must be available offline (GT-2)." — decision rules out "cloud", issue asks for it
- GT-17: against D-2 "encrypt stored readings with the device keychain because a lost phone must not expose health data." — decision says "encrypt", issue says "plaintext"
