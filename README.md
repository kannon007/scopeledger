# ScopeLedger — SOW Scope-Creep Guard & Change Order Revenue Recovery

**ScopeLedger** is an Atlassian Forge native app (**Runs on Atlassian** eligible, zero external egress) built for software agencies, IT consultancies, and delivery teams. It transforms Confluence Statements of Work (SOWs) into a deterministic Forge SQL quota ledger, enforces sub-100ms Jira workflow hard gates against unpaid scope creep, and turns blocked requests into P75-priced Confluence Change Orders in one click.

- **Codegeist 2026 Main Track:** Apps for Business Teams
- **Bonus Prize Tracks:** Best App with Atlassian MCP (`rovo:mcp` + [SKILL.md](./SKILL.md)) · Best Agents (`rovo:agent`)
- **Security & Trust:** **Runs on Atlassian** eligible — 100% Atlassian-hosted compute & Forge SQL storage, zero external network egress.
- **Demo Video (3:46):** https://youtu.be/14wrlcCxXl0
- **One-Click Production Install (Jira + Confluence):** [Install ScopeLedger on Atlassian Cloud](https://developer.atlassian.com/console/install/94c14d5d-7f1c-4911-9d6c-196ae7676362?signature=AYABeKoucfKrsIANQwZwC%2FmRwUQAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucB1%2FgCg9z8T9UK1%2F%2Bhfww2gQAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDFdNZU6OS2Eh4T9XagIBEIA7BrQVtnhHBOIlV8rU6%2BjcaVj8q1BTqMcLh4FWJ8VhmPZ58dY25%2BYU%2FRm6%2F7LiB%2Bwxq1GKSD6u7mXVLxEAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgFhOwtlVomzHLvMb2UeZ%2B1zAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMpjOvlY7MZ0ItLXmMAgEQgDv2C2HHhUnpYLlcOsGGA%2FtuDA8RybbarkwJBu%2FQmcUKWCBKfYTLhZ%2Fd1JpVL4rlsuH321aBEnpvvEFU%2FAAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEATicrQ1inm1tNhj7mJLfqsQAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAzJXhVD%2F2PAH6OudKcCARCAO%2FXsN%2F3xDtkry81MDX59yqhG%2BEk3vdjKeMAKUldGj2sSnQeSEIF0cQqCe41lQjLZ0IDEFt7FDQJudVG9AgAAAAAMAAAQAAAAAAAAAAAAAAAAADw5twlL5xmh28ire1ZmP3j%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADLgTNkNvSf6wZxmKhWOV5pNAq8g6k%2FxzP9Pvhw8kR5sTkVyhWV5HV%2BPRDzQv4HuVS5Qk22x5tBr87lgGhhhL79WxS0%3D&product=jira&product=confluence)

---

## Key Capabilities (FR-01 – FR-09 + v2.0 Commercial Governance)

1. **One-Click Agency Demo Sandbox (`FR-01`)**: Click **Seed Agency Demo** on any Jira project to create a Confluence SOW, lock 8 clauses + role rate card into Forge SQL, bulk-create 5 historical worklogged closed issues, and generate 2 blocked scope-creep issues (`QUOTA_EXCEEDED` and `EXCLUSION_HIT`) in ~10–15 seconds.
2. **Flexible SOW Baseline Extraction, Clause CRUD & Retainers (`FR-02`)**: Parses both structured and generic agency Confluence SOW tables or unstructured English/CJK clauses into **Quantity Quotas (`COUNT` deliverables or `HOURS` retainers)**, **Explicit Exclusions**, and **Inclusions** with integer-cent role rates, full inline Add/Edit/Delete clause & keyword CRUD, and bulk **Re-Audit Open Issues**.
3. **Deterministic, Negation-Aware & Multilingual Scope Audit (`FR-03`)**: Enforces minimum 15-word description check (with CJK weighting), negation-aware exclusion/quota matching (preventing false positives like *"Do NOT integrate Okta SSO"*), idempotent `COUNT` & `HOURS` quota accounting, and unmapped drift detection — syncing verdicts to Jira entity property `scopeledger_verdict`.
4. **Sub-100ms Project-Scoped Workflow Hard Gate (`FR-04`)**: `jira:workflowValidator` using a pure Jira Expression checks both the approved verdict status (`IN_SCOPE`, `CO_APPROVED`, `WAIVED`) and exact summary/description snapshot equality before allowing transitions into `In Progress`, with project-scoped workflow scheme detection.
5. **P75 Historical Effort Pricing & Multi-Project Change Orders (`FR-05`)**: Computes the 75th percentile (P75) of actual logged worklog hours from closed project issues (`POST /rest/api/3/search/jql`) with a 3-tier cold-start fallback, generates project-isolated Change Order numbers (`PROJ-CO-01`), creates/updates a child Confluence page under the bound SOW, and posts immutable audit comments on the Jira issue.
6. **RBAC-Protected Approval, Goodwill Waiver & PM Override (`FR-06`)**: Strictly verifies Jira `ADMINISTER_PROJECTS` (`asUser()`) before approving Change Orders, issuing Goodwill Waivers, or applying a **PM Override** (false-positive escape hatch that keeps anti-tamper protection active). All governance actions write permanent Jira audit comments.
7. **Closed-Loop Deal Advisor via Rovo Agent & Atlassian Remote MCP (`FR-07`)**: Exposes **5 Forge SQL-backed tools** (`get-project-ledger-summary`, `check-sow-boundary`, `estimate-change-order`, `draft-change-order`, `lock-sow-clauses`) via both `rovo:agent` and `rovo:mcp` (`SKILL.md`). Rovo's native LLM can even read **any unstructured or multilingual Confluence SOW** and lock extracted clauses into Forge SQL with human confirmation — zero external egress and zero extra LLM billing risk.
8. **Anti-Tamper Hash & SOW Drift Monitoring (`FR-08`)**: Editing an approved issue's description triggers SHA-256 tamper detection, resetting the gate to `STALE_REAUDIT_REQUIRED`. Editing the bound Confluence SOW surfaces a **SOW Drift Detected** alert with non-destructive re-locking.
9. **Project Margin Protection Dashboard (`FR-09`)**: Real-time KPI cards (**Recovered Revenue**, **Waived Goodwill Value**, **Blocked Scope Creeps**) + 2-tab ledger (`SOW Clauses & Quota Ledger` and `Change Orders & Waivers`).

---

## 3-Minute Judge Verification Guide

1. Install **ScopeLedger** via the production Forge sharing link onto a Jira + Confluence site (enable both Jira and Confluence).
2. Open any Company-managed Jira project -> click **ScopeLedger** in the left sidebar -> click **Seed Agency Demo**.
3. Open the seeded **HubSpot CRM** issue -> inspect the right-hand **ScopeLedger Scope Audit** panel (`QUOTA FULL`, `Q-01 2/2`, P75 `$4,347`) -> click **Generate Change Order** -> open the generated Confluence child page -> click **Mark Client Approved & Unlock**.
4. Open the seeded **Okta SAML SSO** issue (`EXCLUSION HIT`, `EX-01`) -> click **Goodwill Waiver** -> enter a justification -> approve and check the dashboard KPIs (**Recovered Revenue** & **Waived Goodwill Value**).
5. (Workflow Gate) In Project Settings -> Workflows -> Edit active workflow -> select the **In Progress** transition -> Validators -> Add **ScopeLedger Scope Gate** -> Publish. Edit an approved issue's description (or create a new out-of-scope issue) and drag it to **In Progress** to verify Jira blocks the transition.
6. (Rovo / MCP) Open **Rovo Chat** -> select **ScopeLedger Deal Advisor** -> ask: *"Check if adding SSO integration is within our locked SOW for this project and estimate a Change Order."*

---

## Local Verification

```bash
node --test test/core.test.js
forge lint
forge eligibility -e production
```
