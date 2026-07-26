# Environment Inventory — GitHub Actions Workflow Run Analyzer CLI

> Source: `environment-provisioning-questions.md` (Q1 = A). Consumes
> `operation/deployment-pipeline/cd-config.md`.

## Inventory: no cloud environments

This project has no AWS (or other cloud) environment to inventory.
`application-design/services.md` Q8 = A established "no AWS or other
cloud service" for this local-only CLI, `infrastructure-design`
self-skipped as a result, and `deployment-pipeline/cd-config.md`
confirmed no CD pipeline exists to deploy to any such environment.

| Environment | Status |
|---|---|
| Development | The end user's own local machine — not a provisioned/managed environment |
| Staging | N/A — no staging tier (`org.md`'s multi-environment guidance doesn't apply; `team.md` confirms single-package CLI with no multi-service topology) |
| Production | N/A — no hosted production environment |

No VPCs, subnets, security groups, NACLs, Secrets Manager entries,
Parameter Store entries, or cross-account/cross-VPC connectivity exist
for this project.
