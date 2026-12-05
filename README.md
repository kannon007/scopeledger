# ScopeLedger — SOW Scope-Creep Guard & Change Order Revenue Recovery

**ScopeLedger** is an Atlassian Forge native app (**Runs on Atlassian** eligible, zero external egress) built for software agencies, IT consultancies, and delivery teams. It transforms Confluence Statements of Work (SOWs) into a deterministic Forge SQL quota ledger, enforces sub-100ms Jira workflow hard gates against unpaid scope creep, and turns blocked requests into P75-priced Confluence Change Orders in one click.

- **Codegeist 2026 Main Track:** Apps for Business Teams
- **Bonus Prize Tracks:** Best App with Atlassian MCP (`rovo:mcp` + [SKILL.md](./SKILL.md)) · Best Agents (`rovo:agent`)
- **Security & Trust:** **Runs on Atlassian** eligible — 100% Atlassian-hosted compute & Forge SQL storage, zero external network egress.

---

## Key Capabilities (FR-01 – FR-09)

1. **One-Click Agency Demo Sandbox (`FR-01`)**: Click **Seed Agency Demo** on any Jira project to create a Confluence SOW, lock 8 clauses + role rate card into Forge SQL, bulk-create 5 historical worklogged closed issues, and generate 2 blocked scope-creep issues (`QUOTA_EXCEEDED` and `EXCLUSION_HIT`) in ~10–15 seconds.
2. **SOW Baseline Extraction & Lock (`FR-02`)**: Parses Confluence SOW pages into structured **Quotas**, **Explicit Exclusions**, and **Inclusions** with integer-cent role rates, plus inline PM editing.
3. **Deterministic Scope Boundary Audit (`FR-03`)**: Enforces minimum 15-word description check (`INSUFFICIENT_DETAIL`), explicit exclusion red-line checks (`EXCLUSION_HIT`), idempotent quota accounting (`QUOTA_EXCEEDED`), and unmapped drift detection (`UNMAPPED_DRIFT`), syncing verdicts to Jira entity property `scopeledger_verdict`.
4. **Sub-100ms Workflow Hard Gate (`FR-04`)**: `jira:workflowValidator` using a pure Jira Expression checks both the approved verdict status (`IN_SCOPE`, `CO_APPROVED`, `WAIVED`) and exact summary/description snapshot equality before allowing transitions into `In Progress`.
5. **P75 Historical Effort Pricing & Confluence Change Order (`FR-05`)**: Computes the 75th percentile (P75) of actual logged worklog hours from closed project issues (`POST /rest/api/3/search/jql`) with a 3-tier cold-start fallback, calculates `hours × role_rate × (1 + risk_buffer%)` in integer cents, and generates/updates a child Confluence page (`Change Order #CO-XX`) under the parent SOW.
6. **Client Approval Quota Expansion & Goodwill Waiver (`FR-06`)**: Marking a Change Order **Client Approved** expands the SQL quota (or adds a `CO_AMENDMENT` clause), updates the Confluence quote banner to `CLIENT APPROVED`, adds to **Recovered Revenue**, and unlocks the Jira workflow gate. **Goodwill Waiver** requires commercial justification, logs **Waived Goodwill Value**, and unlocks delivery.
7. **Live Deal Advisor via Rovo Agent & Atlassian Remote MCP (`FR-07`)**: Exposes `check-sow-boundary` and `estimate-change-order` via both `rovo:agent` (**ScopeLedger Deal Advisor**) and `rovo:mcp` (**ScopeLedger MCP**) so Account Managers can quote grounded Change Order pricing live in Rovo Chat, Claude, or Cursor. See [SKILL.md](./SKILL.md).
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
