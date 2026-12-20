![ReleaseGuard AI release-readiness overview](preview.jpg)

## Summary

ReleaseGuard AI is a Jira Forge project-page app that analyses a project's Jira issues to show release risk, a readiness score, dependencies, recommendations and supporting evidence. It helps a team answer: **is this project ready to release, and why?**

The name contains “AI”, but this version is deterministic and uses rule-based heuristics only; machine learning is future work.

## Links

- **Live app (Jira):** [KAN project](https://siddharthchitrala4.atlassian.net/jira/software/projects/KAN/apps/7128d96b-0452-4b9f-b61b-754ba7783ffb/a252197d-29e3-4d48-9961-d2cbc28f1b75?atlOrigin=eyJpIjoiZWRlMDQ5ZGVlYjUyNDdkMmIwZDFmMmNlZThlMGZmMjkiLCJwIjoiaiJ9) · [SAM1 project](https://siddharthchitrala4.atlassian.net/jira/software/projects/SAM1/apps/7128d96b-0452-4b9f-b61b-754ba7783ffb/a252197d-29e3-4d48-9961-d2cbc28f1b75?atlOrigin=eyJpIjoiYmVlZTZmNDZhMmMyNDlmNjg1OWQ2ZThiZDc3NDI2ZTMiLCJwIjoiaiJ9) — these open ReleaseGuard AI in the corresponding Jira projects. Users must be signed in to the Jira site and have access to each project.
- **Demo video:** {{https://www.youtube.com/watch?v=5hgKiYoDhIc}}

## Why this project exists

Release decisions can end up being made from gut feel and long ticket lists, which makes it hard to see the evidence behind a decision. ReleaseGuard AI is intended for release managers, team leads and stakeholders who need a concise view of unresolved work, risk and blocking dependencies. A data-driven, explainable approach makes the inputs and rule-based calculations visible, so a person can review the evidence rather than rely on an unexplained score.

## What it does

| Feature | Implementation |
|---|---|
| Per-issue risk score and reasons | [`riskEngine.js`](src/resolvers/engines/riskEngine.js), using [`issueState.js`](src/resolvers/utils/issueState.js) to decide whether work is resolved |
| Project readiness score from 0 to 100 and status | [`readinessEngine.js`](src/resolvers/engines/readinessEngine.js) |
| Jira “Blocks” dependency analysis | [`dependencyEngine.js`](src/resolvers/engines/dependencyEngine.js) |
| Prioritised recommendations | [`recommendationEngine.js`](src/resolvers/engines/recommendationEngine.js) |
| Human-readable explanation and evidence | [`explanationEngine.js`](src/resolvers/engines/explanationEngine.js) and [`explanationService.js`](src/resolvers/services/explanationService.js) |
| Manually saved project snapshots and readiness trend | [`historicalAnalyticsEngine.js`](src/resolvers/engines/historicalAnalyticsEngine.js) and [`historicalReleaseService.js`](src/resolvers/services/historicalReleaseService.js) |
| PDF and copyable text report | [`reportService.js`](src/resolvers/services/reportService.js) and [`releaseReportBuilder.js`](src/resolvers/reports/releaseReportBuilder.js) |

## How it works

The active analysis starts with Jira issues fetched by the resolver. Risk, readiness and recommendations are calculated in the analysis service; dependency analysis is also run over the project issues. The resolver can then add history and explanations for the dashboard. Report generation runs a fresh analysis and builds the PDF and text output separately.

```mermaid
flowchart TD
    J[Jira project issues] --> R[Risk engine]
    R --> S[Readiness engine]
    S --> A[Recommendations]
    J --> D[Dependency engine]
    A --> P[Project analysis]
    D --> P
    P --> H[History lookup and explanation for dashboard]
    P --> B[Report builder]
    B --> O[PDF and copyable text]
    H <--> K[Forge KVS snapshots]
```

### Risk weights

The active [`riskEngine.js`](src/resolvers/engines/riskEngine.js) adds the following points to an unresolved issue. Applicable reasons add together; the final per-issue score is capped at 100.

| Condition | Points |
|---|---:|
| Unresolved work | 5 |
| Unresolved Bug with highest priority | 30 |
| Unresolved Bug with high priority | 20 |
| Blocked by an unresolved dependency | 20 |
| Past due date while unresolved | 15 |

The priority-specific bug weight is in addition to the unresolved-work weight. Risk bands are **Critical** at 70 or above, **High** at 40–69, **Moderate** at 20–39 and **Low** below 20. Resolved issues do not receive the unresolved-work, bug, blocked or overdue points.

### Readiness formula and status bands

For a project with at least one issue, the active [`readinessEngine.js`](src/resolvers/engines/readinessEngine.js) computes:

```text
averageRisk       = sum(issue.riskScore) / totalIssues
unresolvedRate    = unresolvedIssues / totalIssues
criticalRate      = criticalRiskIssues / totalIssues
highRate          = highRiskIssues / totalIssues
riskPenalty       = averageRisk * 0.4
unfinishedPenalty = unresolvedRate * 30
criticalPenalty   = criticalRate * 30
highPenalty       = highRate * 15
readiness         = clamp(round(100 - riskPenalty - unfinishedPenalty
                                - criticalPenalty - highPenalty), 0, 100)
```

| Readiness score | Status | Release decision |
|---:|---|---|
| 90–100 | Ready | Ready for review |
| 75–89 | Mostly Ready | Review outstanding work |
| 50–74 | At Risk | Release requires risk review |
| 0–49 | Not Ready | Release not recommended |

If there are no issues, the score is `null` and the status is **Insufficient Data** rather than a numeric score.

### Worked example

Consider one unresolved issue: a highest-priority Bug that is overdue and has an unresolved blocker. Its risk is `5 + 30 + 15 + 20 = 70`, so it is **Critical**. With this as the only issue, average risk, unresolved rate and critical rate are all 70, 1 and 1 respectively; high rate is 0. The readiness penalty is `70 × 0.4 + 1 × 30 + 1 × 30 + 0 × 15 = 88`, giving readiness `100 − 88 = 12/100` (**Not Ready**; “Release not recommended”).

### How blocking is decided

Jira represents a “Blocks” relationship on both issues. The risk engine treats an issue as blocked when it has the inward `is blocked by` link to a blocker that is unresolved. It adds the blocked penalty to the blocked issue only; the blocker is not penalised merely for blocking another issue. A resolved blocker does not cause the blocked penalty.

## Architecture and project layout

This is a Forge app: Jira hosts the project-page extension and Forge runs its function, so this repository does not require a separately managed application server. `pdf-lib` is used for report generation because it is pure JavaScript and can create the PDF in a bundled Forge function without reading a font file from disk at runtime. The report font is embedded as source data.

```text
manifest.yml                              Forge module, resource, function and scopes
src/
  releaseguard-ai-project-page.js         Active Forge function entry point
  frontend/
    project-dashboard/                    Jira project-page UI and dashboard state
      components/                         Dashboard display components
  resolvers/
    releaseguard-ai-project-page.js       Resolver definitions and project-context checks
    assets/                               Embedded report font data
    engines/                              Risk, readiness, dependency, recommendation,
                                          explanation and snapshot analytics calculations
    reports/                              Structured release-report builder
    services/                             Jira access, orchestration, history and reporting
    utils/                                Shared issue-state and project-context rules
tests/                                    Jest tests for engines, services and resolvers
  fixtures/                               Shared project issue test data
```

Two unreferenced duplicate engine files, `readinessEngine (2).js` and `riskEngine (2).js`, are present in `src/resolvers/engines/`. The active pipeline imports `readinessEngine.js` and `riskEngine.js` without the `(2)` suffix.

The active UI resource is `src/frontend/project-dashboard/releaseguard-ai-project-page.jsx`, as declared in `manifest.yml`; it renders `App.jsx`. The active resolver is `src/resolvers/releaseguard-ai-project-page.js`, referenced by the manifest's function handler.

## Security and privacy model

- The manifest declares only `read:jira-work` and `storage:app` scopes.
- Jira requests use `api.asUser()`, so Jira applies the viewing user's permissions.
- Each resolver obtains the project key from Forge's `request.context.extension.project.key`. It does not trust a project key in the browser payload.
- The project key is checked against `^[A-Z][A-Z0-9_]*$` before it is used in JQL or storage keys.
- Snapshot saving recomputes the analysis on the server; the browser cannot submit replacement scores or issue counts.
- Jira access and snapshot storage use Atlassian APIs (Jira and Forge KVS). The app has no configured external service or remote for sending project data elsewhere. Stored snapshots contain aggregate project metrics rather than issue descriptions or assignees.

## Data science perspective

The current approach is expert-weighted, deterministic heuristics. The risk weights and readiness penalties are not yet validated against observed release outcomes, so the scores are estimates and should not be interpreted as calibrated probabilities.

### Future work

A possible research path is to build a labelled dataset from public Jira data, train logistic regression and gradient-boosting models against the rule-based baseline, evaluate with a time-based split using PR-AUC and calibration, add SHAP explanations, and forecast readiness trends. None of this modelling is implemented in the current version.

## Limitations

- Heuristic scores are estimates, not guarantees of release success or a substitute for a human release decision.
- Results depend on the quality and completeness of Jira fields, particularly priority, due dates, resolution/status and issue links.
- A trend compares only the latest two valid snapshots; one snapshot is not enough to calculate a change.
- Up to 50 snapshots are retained per project. The dashboard displays up to the most recent 10.
- Issue search requests up to 100 issues per page and stops after 100 pages (a maximum of 10,000 fetched issues).
- The dependency analysis recognises Jira blocking relationships; other issue-link types are not treated as blockers.
- The embedded PDF font supports Latin, extended Latin, Greek, Cyrillic and selected symbols. Unsupported characters are replaced with `?` in the PDF; the copyable text retains the original characters.
- The PDF is exposed through a `data:` link. If a browser blocks that link, use the copyable text report shown on the page.

## Getting started

### Prerequisites

- Node.js, using a version supported by the current Forge CLI.
- The Forge CLI.
- An Atlassian developer site with Jira access.

### Install and run

Run these commands from the repository root (the directory containing `manifest.yml`):

```bash
npm ci
forge login
```

This repository already declares a Forge app identity in `manifest.yml`; this README intentionally does not publish its ID. Confirm that the identity is the app you intend to deploy. If this is a copied project that needs its own Forge app identity, use the Forge CLI's `forge register` flow. Registration creates a new app identity and updates `manifest.yml`; do not re-register an app that is already deployed or has data, storage or environment configuration you need to keep, because a new identity is disconnected from those existing resources.

Deploy to the development environment and install it on a Jira site:

```bash
forge deploy
forge install
```

The CLI prompts for the target site and product. Use a Jira site such as `https://<your-site>.atlassian.net`. If the app is already installed and a later manifest change requires an installation upgrade, use the CLI's `forge install --upgrade` flow and review the requested consent.

For local development, run `forge tunnel` from the project root after deployment and installation. To open the app in Jira, open a project, then use the project sidebar's **Apps** section and select **ReleaseGuard AI**.

## Testing and quality

The following commands were run against this repository:

| Command | Result |
|---|---|
| `npm test` | Passed: 13 test suites, 81 tests |
| `npm run test:coverage` | Passed: 13 test suites, 81 tests. Coverage: 82.90% statements, 71.03% branches, 81.35% functions and 83.27% lines. |
| `npm run lint` | Passed with no ESLint issues. |
| `forge lint` | Passed: no issues found. |

The configured global coverage thresholds are 80% for statements, lines and functions, and 70% for branches. Coverage collection includes all `src/resolvers/**/*.js` files except `src/resolvers/assets/**`; the two unreferenced duplicate files `readinessEngine (2).js` and `riskEngine (2).js` are therefore included in the report with 0% coverage. The active resolver imports the files without the `(2)` suffix.

## Screenshots

The following screenshots show the app in Jira, including its project overview, release analysis, dependency history and generated report.

### Jira project

![ReleaseGuard AI in a Jira project](assets/03_jira_project.png)

### Release readiness

![Release readiness score and explanation](assets/04_release_readiness.png)

### Issue risk assessment

![Issue risk assessment and recommendations](assets/05_issue_risk.png)

### Dependencies and history

![Jira project activity and recent release history](assets/06_dependencies_history.png)

### PDF report

![Generated release report](assets/07_pdf_report.png)

## Roadmap

- Validate and tune the rule-based weights against labelled release outcomes.
- Explore the future modelling and evaluation work described above, without removing the need for human review.
- Add representative dashboard and report screenshots and a short demonstration video.

## Licence

MIT, as declared in `package.json`.

## Author

{{Sai Siddharth Kumar Chitrala}}
