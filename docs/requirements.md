# Recruitment workbench · Understand and Plan

## Decision to support

At a weekly review, a study lead asks, “Can each of our three hospitals enroll ten participants by the deadline? Where should we intervene first?” A coordinator needs to know which records to review and which evidence is missing. A data steward needs to identify changes in local clinical codes before they distort site comparisons.

Use one fictional type 2 diabetes mellitus (T2DM) study with a target of ten enrollments per site. A count of potential matches measures the available evidence at a point in time. The target counts actual enrollment events. Even ten matches leave uncertainty about enrollment, since patients may decline, fail screening or remain in review. A site can meet its target while another falls short. Keep the three targets visible independently.

## Evidence and assumptions

- Staff at ten university hospitals identified screening as a particularly labor-intensive recruitment task. Give reviewers the evidence for each criterion alongside their work queue. [JMIR interview study](https://medinform.jmir.org/2022/4/e28696/)
- ENACT investigators described a lab code change that caused a test count to drop to zero. Recreate that mechanism with synthetic renal results and measure the change after mapping repair. [ENACT data quality study](https://academic.oup.com/jamiaopen/article/9/2/ooag038/8586318)
- Recruitment depends on data quality and an authorized way to approach candidates. Use explicit verification states and keep patient-level review within the site workflow. [CTTI recommendations](https://ctti-clinicaltrials.org/about/ctti-projects/real-world-data/ctti-recommendations-use-of-real-world-data-to-plan-eligibility-criteria-and-enhance-recruitment/) · [UCSF recruitment workflow](https://recruit.ucsf.edu/ehr-recruitment-letter-service)
- Existing systems support feasibility queries, pre-screening and study management handoffs. The hypothesis to test is whether linking a site’s shortfall to a specific evidence gap or workflow delay makes the next action easier to identify. [TriNetX](https://trinetx.com/solutions/trinetx-live/) · [Inato and eClinPro](https://www.inato.com/blogs/inato-integrates-with-eclinpro-to-streamline-patient-screening-and-enrollment)

These sources informed the design. The demo has no measured clinical accuracy or recruitment benefit. A future usability study could ask coordinators to identify the bottleneck and its owner from a spreadsheet and from the workbench, then compare time and errors.

## Workflow and data ownership

1. **Define the study.** Translate a supported plain-language request into reviewable criteria. Keep the enrollment goal separate from condition, recorded sex, pregnancy evidence, and renal measurement rules. A reviewer checks the interpretation before applying changes. Mark unsupported clauses or ambiguous measurements for clarification. The phrase “renal output” alone cannot specify eGFR, units, threshold or recency.
2. **Align site evidence.** EHR and lab records supply diagnoses, observations, collection dates and local codes. Use a small curated vocabulary with reviewed local mappings. A code mapping answers what a result represents. The protocol determines whether the method, units, value and recency are acceptable. Preserve the original evidence. [OHDSI vocabulary guidance](https://ohdsi.github.io/CommonDataModel/vocabulary)
3. **Evaluate each criterion.** Distinguish a supported match, a definite rule failure and unresolved evidence. A failed required rule blocks a match even if another criterion is unknown. Without a failure, any unknown requires review. A missing pregnancy record cannot establish a negative result. A serum creatinine measurement alone cannot stand in for an eGFR result. Show source, date and reason where available.
4. **Investigate a shortfall.** One site has an unmapped lab code, one has a review backlog, and another has repeated screening failures. A data steward previews the effect of a mapping repair, a coordinator works the backlog, and the study lead reviews aggregate failure reasons. Keep protocol changes distinct from data corrections.
5. **Track outcomes.** The coordinator reviews the chart and follows the site's approved outreach and consent process before applicable trial procedures. Record screening outcomes, including failures. Keep a history for declined and completed cases. Link trial events to the same study, site and participant. EDC can supply screening and enrollment events. IRT can report randomization separately. Count each enrollment once according to the study's defined source. [Oracle EDC and IRT integration](https://docs.oracle.com/en/industries/life-sciences/clinical-one/digitalgateway-guide/edc-systems.html)
6. **Recheck progress.** A cohort rerun updates the evidence snapshot. Preserve previous actions, enrollment history and the distinction between people awaiting review and people already enrolled. Report the observed gap to target. A forecast would require explicit assumptions about time and conversion rates.

## Acceptance scenarios

| Scenario | Expected observation |
| --- | --- |
| Open the seeded study | Three site totals show independent progress toward ten enrollments each. Sponsor reporting uses aggregate data. |
| Inspect each site's delay | The reviewer can distinguish missing lab coverage, a chart-review backlog and screening failures, and identify who should investigate each. |
| Preview and approve the local code correction | Preview leaves current counts intact. Approval changes only affected evaluations. The protocol and source records stay fixed. Repeating the correction produces no additional matches. |
| Check a record with incomplete evidence | Stale, absent or unmapped evidence is explained. A record with unresolved pregnancy evidence remains in verification after its renal mapping is repaired. |
| Check numeric and temporal boundaries | Test values at and just outside the stated limits, including the last acceptable observation date. Reject future results and incompatible units. Use the study's evaluation date for reproducibility. |
| Work a candidate through screening | Verify that the site queue and study totals agree. Chart review and screen pass alone do not increment enrollment. A screen failure retains its reason. |
| Replay or mismatch an event | A duplicate enrollment leaves the total unchanged. An unknown participant or mismatched site cannot update another record. A conflicting event requires resolution. |
| Re-evaluate after enrollment | A later change in evidence does not erase the original enrollment or create a new outreach task for that participant. |

## Delivery plan

| Stage | Evidence to capture |
| --- | --- |
| Understand | Research findings, intended users and the three distinct bottlenecks described above. |
| Plan | Agree on a fixed synthetic dataset, event ownership, mapping change and expected outcomes before testing. |
| Build | Implement the study overview, site queue, criterion evidence, mapping preview and simulated trial events. |
| Test | Run repeatable boundary, unknown-evidence and replay cases. Check the main journey from a clean demo state. |
| Review | Have a separate reviewer challenge site isolation, misleading labels, unsupported rule interpretation and state consistency. Record findings and fixes. |
| Document | Provide setup, reset instructions, a demonstration script and an evidence log with the actual model and effort where known. |
| Ship | Verify a runnable release from a clean checkout. Record the version and availability of any hosted deployment. |
| Automate | Run the checks on changes and block release on failure. Record which gates ran locally and which ran on a hosted service. |

## Boundaries

The prototype uses fictional records, simulated source systems and role-specific views. It demonstrates one bounded study and one site's mapping repair. It does not establish production access controls, cross-hospital identity resolution, independent clinical eligibility, regulatory compliance or live vendor connectivity. Keep genuine patient data, credentials, outreach, consent collection and treatment allocation outside the demo. Treat site-level totals as site counts because one person could appear at multiple hospitals in a real network.
