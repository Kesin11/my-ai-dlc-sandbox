# Deployment Strategy — GitHub Actions Workflow Run Analyzer CLI

> Consumes `construction/ci-pipeline/ci-config.md`, `deployment-pipeline-questions.md` Q1.

## Strategy: local install, no deployment target

There is no blue/green, canary, or rolling-deployment strategy to define
— those strategies exist to manage risk when shifting live traffic
between running server instances, and this tool has no running server
instance (`team.md`'s Deployment section; `application-design/services.md`
Q8 = A). The "deployment" for this tool is:

```
git clone <repo>
npm install
npm run build
node dist/cli/index.js collect --repo owner/repo
node dist/cli/index.js report --repo owner/repo
```

documented in full in `README.md` (produced during `code-generation`'s
Step 12).

## Environment promotion

No dev → staging → prod promotion matrix applies — there is exactly one
"environment": the user's own local machine. `org.md`'s Deployment
section note that staging/production environment tiers are needed only
"if our project requires multiple environments" does not apply here.

## Approval workflow for production

N/A — no production environment exists. Merges to the branch this
intent targets (`aidlc_v2`, per `project.md`'s recorded override) are
gated by the quality checks in `construction/ci-pipeline/quality-gates.md`,
run manually until/unless a CI pipeline is added — that is the only
"promotion gate" this project has today.

## Feature flags

Not applicable. No feature-flag service (CloudWatch Evidently, AppConfig,
or similar) is warranted for a single-binary local CLI with no live
user base to gradually roll a change out to.
