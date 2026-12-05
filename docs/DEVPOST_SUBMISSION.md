# ScopeLedger — Codegeist 2026 Devpost Submission Copy

> Copy and paste each section below directly into your **Codegeist 2026** Devpost submission form.

---

## Basic Submission Fields

- **Project Name:** `ScopeLedger`
- **Elevator Pitch / Tagline:** `Turn Confluence SOWs into Jira scope gates & Change Orders.` *(59 chars)*
- **Main Category:** `Apps for Business Teams`
- **Bonus Prize Tracks (check both):**
  - `Best App with Atlassian MCP` (`rovo:mcp` + `SKILL.md`)
  - `Best Agents` (`rovo:agent` — ScopeLedger Deal Advisor)
- **Built With:** `atlassian-forge`, `jira`, `confluence`, `rovo`, `mcp`, `forge-sql`, `ui-kit`, `nodejs`, `react`
- **Forge App ID:** `ari:cloud:ecosystem::app/94c14d5d-7f1c-4911-9d6c-196ae7676362`
- **Public YouTube Demo Video (3:46):** `https://youtu.be/14wrlcCxXl0`
- **GitHub Repository URL:** `https://github.com/kannon007/scopeledger`
- **Companion MCP Skill (`SKILL.md`):** `https://github.com/kannon007/scopeledger/blob/main/SKILL.md`
- **Production App Installation Link (Jira + Confluence):**
  ```
  https://developer.atlassian.com/console/install/94c14d5d-7f1c-4911-9d6c-196ae7676362?signature=AYABeKoucfKrsIANQwZwC%2FmRwUQAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucB1%2FgCg9z8T9UK1%2F%2Bhfww2gQAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDFdNZU6OS2Eh4T9XagIBEIA7BrQVtnhHBOIlV8rU6%2BjcaVj8q1BTqMcLh4FWJ8VhmPZ58dY25%2BYU%2FRm6%2F7LiB%2Bwxq1GKSD6u7mXVLxEAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgFhOwtlVomzHLvMb2UeZ%2B1zAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMpjOvlY7MZ0ItLXmMAgEQgDv2C2HHhUnpYLlcOsGGA%2FtuDA8RybbarkwJBu%2FQmcUKWCBKfYTLhZ%2Fd1JpVL4rlsuH321aBEnpvvEFU%2FAAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEATicrQ1inm1tNhj7mJLfqsQAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAzJXhVD%2F2PAH6OudKcCARCAO%2FXsN%2F3xDtkry81MDX59yqhG%2BEk3vdjKeMAKUldGj2sSnQeSEIF0cQqCe41lQjLZ0IDEFt7FDQJudVG9AgAAAAAMAAAQAAAAAAAAAAAAAAAAADw5twlL5xmh28ire1ZmP3j%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADLgTNkNvSf6wZxmKhWOV5pNAq8g6k%2FxzP9Pvhw8kR5sTkVyhWV5HV%2BPRDzQv4HuVS5Qk22x5tBr87lgGhhhL79WxS0%3D&product=jira&product=confluence
  ```

---

## Project Story (Devpost Markdown)

### Inspiration
Software agencies, IT consultancies, and delivery studios lose **15–25% of project gross margin** to invisible scope creep. The root cause is a broken context gap inside Atlassian itself: the signed **Statement of Work (SOW)** sits passively as a static Confluence page, while engineers pull Jira tickets into **In Progress** without knowing whether the team already exhausted its contracted quota (e.g., *"2 third-party API integrations"*) or hit an explicit exclusion (e.g., *"No Enterprise SAML/Okta SSO"*).

By the time a Project Manager notices unpaid work at the end of a sprint, the code is already written, leverage is gone, and the agency eats the cost.

**ScopeLedger** closes that gap natively inside Jira, Confluence, and Rovo — turning passive contract documents into an enforceable, real-time commercial ledger.

---

### What it does
**ScopeLedger** is a **Runs on Atlassian** eligible Forge app (100% Atlassian-hosted, zero external network egress) with a complete 9-part commercial governance loop:

1. **One-Click Agency Demo Sandbox (`Seed Agency Demo`)**: On any Jira project, one click creates a full Confluence SOW page, locks 8 structured clauses + role rate card into Forge SQL, bulk-creates 5 closed historical Jira issues with real worklogs (filling quota `Q-01` to `2/2`), and creates 2 blocked scope-creep issues (`QUOTA_EXCEEDED` and `EXCLUSION_HIT`) in ~14 seconds.
2. **Flexible SOW Baseline Extraction, Clause CRUD & Retainers**: Parses both structured and generic Confluence SOW tables or unstructured English/CJK text into **Quantity Quotas (`COUNT` deliverables or `HOURS` retainers)**, **Explicit Exclusions**, and **Included Core Scope** with integer-cent role rates, inline Add/Edit/Delete clause & keyword CRUD, and bulk **Re-Audit Open Issues**.
3. **Deterministic, Negation-Aware & Multilingual Issue Scope Audit**: Automatically audits issues on creation or on-demand via the right-hand `jira:issuePanel`. Enforces a minimum 15-word description check (with CJK weighting), negation-aware exclusion/quota checks (ignoring *"Do NOT add Okta SSO"* false positives), idempotent `COUNT` & `HOURS` quota accounting, and unmapped drift detection, citing the exact SOW clause ID and verbatim contract sentence.
4. **Sub-100ms Project-Scoped Hard Workflow Gate (`jira:workflowValidator`)**: A pure Jira Expression reads the synced `scopeledger_verdict` issue entity property AND synchronously checks that `issue.summary` and `issue.description` still match the audited snapshot — blocking unapproved or tampered scope creep from entering **In Progress** with zero async race window and project-scoped workflow scheme detection.
5. **P75 Historical Effort Pricing & Multi-Project Confluence Change Order Generation**: Queries closed project worklogs (`POST /rest/api/3/search/jql`) to calculate the 75th percentile (P75) actual effort with a 3-tier cold-start fallback, computes `hours × role_rate × (1 + risk_buffer%)` in integer cents, generates project-isolated Change Orders (`PROJ-CO-01`) directly under the bound Confluence SOW page, and posts immutable audit trail comments on the Jira issue.
6. **RBAC-Protected Approval, Goodwill Waiver & PM Override**: Strictly enforces Jira `ADMINISTER_PROJECTS` (`asUser()`) before approving Change Orders, issuing Goodwill Waivers, or applying a **PM Override** (false-positive escape hatch that keeps SHA-256 anti-tamper protection active). Engineers can draft Change Order quotes for review without being able to bypass the gate themselves.
7. **Closed-Loop Deal Advisor via Rovo Agent & Atlassian Remote MCP (5 Tools)**: Exposes `get-project-ledger-summary`, `check-sow-boundary`, `estimate-change-order`, `draft-change-order` (`CREATE`), and `lock-sow-clauses` (`CREATE`) via both `rovo:agent` (**ScopeLedger Deal Advisor**) and `rovo:mcp` (**ScopeLedger MCP**) plus [SKILL.md](https://github.com/kannon007/scopeledger/blob/main/SKILL.md). Rovo's native LLM can read **any unstructured or multilingual Confluence SOW** and lock extracted clauses into Forge SQL with human confirmation, or draft real Confluence Change Orders right from Rovo Chat — never hallucinating numbers and with zero external egress.
8. **Anti-Tamper & SOW Drift Monitoring**: Editing an approved issue's description triggers SHA-256 hash verification, automatically re-locking the issue to `STALE_REAUDIT_REQUIRED`. Editing the bound Confluence SOW surfaces a **SOW Drift Detected** alert with non-destructive baseline re-locking that preserves all approved Change Orders.
9. **Project Margin Protection Dashboard (`jira:projectPage`)**: Executive KPI cards (**Recovered Revenue**, **Waived Goodwill Value**, **Blocked Scope Creeps**) + 2-tab ledger (`SOW Clauses & Quota Ledger` with live progress bars and `Change Orders & Waivers`).

---

### How we built it
- **Platform & Runtime**: Atlassian Forge (`nodejs24.x`), multi-app compatibility (`jira: required`, `confluence: optional`) in a single `manifest.yml`.
- **Storage**: Tenant-isolated **Forge SQL (`@forge/sql`)** with 4 normalized tables (`sow_contracts`, `sow_clauses`, `issue_audits`, `change_orders`) and integer **cents** for every monetary field.
- **Frontend**: 100% native **Forge UI Kit 2 (`@forge/react`, `render: native`)** across 2 clean surfaces (`jira:projectPage` and `jira:issuePanel`) for sub-second loading and native Atlassian Design System polish.
- **Workflow Enforcement**: `jira:workflowValidator` using a Jira Expression evaluating `issue.properties['scopeledger_verdict']` + synchronous summary/description equality (`<100ms`), paired with `avi:jira:created:issue` and `avi:jira:updated:issue` triggers for SHA-256 tamper monitoring.
- **AI & MCP Layer**: Dual exposure via `rovo:agent` + `rovo:mcp` + `app.rovo` sharing deterministic Forge SQL-backed `action` handlers (`check-sow-boundary` and `estimate-change-order`), paired with a companion `SKILL.md` for third-party MCP clients.
- **Zero External Egress**: No `permissions.external` entries — verified **Runs on Atlassian Eligible** on both `development` and `production` via `forge eligibility`.

---

### Challenges we ran into
- **Eliminating the Async Anti-Tamper Race Condition**: Jira issue update triggers run asynchronously (1–5s delay). If someone edited an approved ticket's description and immediately dragged it into *In Progress*, a trigger-only check could be bypassed. We solved this by storing the audited summary/description snapshot inside `scopeledger_verdict` and validating equality **synchronously inside the Jira Expression** (`<100ms`), while the async trigger updates SQL and UI badges.
- **False-Positive Exclusion Collisions**: During live testing on our demo site, a UX wireframe ticket mentioning *"mobile breakpoint layouts"* accidentally matched the *"Native Mobile Apps"* exclusion keyword. Tightening exclusion keywords to compound domain phrases (`mobile-app`, `native-mobile`) and adding contract-boilerplate stop words eliminated false positives cleanly, backed by automated unit tests (`node --test`).
- **Idempotent Quota Accounting**: Incrementing `used_count = used_count + 1` on every re-audit would drift the ledger. Instead, ScopeLedger stores per-issue allocations (`issue_key UNIQUE`) and dynamically aggregates `SUM(allocated_units)` while excluding the current issue's own prior allocation during re-audits.

---

### Accomplishments that we're proud of
- Achieved **Runs on Atlassian** eligibility on `production` (`v2.0.0`) with **zero external egress**, combining Forge SQL, Jira, Confluence v2 APIs, Rovo Agent, Rovo MCP, and Workflow Validators in one cohesive app.
- Built a **1-click Agency Demo Sandbox** that lets any judge go from a blank Jira project to a complete Confluence SOW + historical worklogged issues + live scope-creep blocking + Confluence Change Order generation in under 60 seconds.
- Proved the entire commercial loop live end-to-end: blocking an out-of-scope HubSpot integration (`$4,347` P75 quote), generating and approving Confluence Change Order `#CO-01`, auto-expanding quota `Q-01` from `2/2` to `3/3`, logging Goodwill Waiver `#WV-01` (`$5,060`), catching post-approval description tampering, and quoting live via Rovo Deal Advisor.

---

### What we learned
- Designing deterministic SQL ledgers underneath Rovo Agents and MCP tools prevents AI hallucination in commercial workflows — the LLM handles natural language intent while Forge SQL guarantees exact clause citations, remaining quotas, and integer-cent math.
- Modern Jira Cloud (`POST /rest/api/3/search/jql`) and Confluence Cloud API v2 (`spaceId`/`parentId` numeric IDs) pair seamlessly under Forge's cross-product compatibility when paired with smart `asUser()` / `asApp()` fallbacks.

---

### What's next for ScopeLedger
- Multi-currency rate cards (EUR, GBP, AUD, JPY) and customizable approval workflows for multi-tier agency leadership.
- Time-based quota units (`HOURS` burned vs. retainer cap) alongside `COUNT` deliverable quotas.
- Automated PDF/e-signature handoff and Atlassian Marketplace commercial listing.

---

## Judge Testing Instructions (Paste into Devpost "How to Test" Field)

1. **Install ScopeLedger (Production — Runs on Atlassian Eligible):**
   - Click the provided **Installation Link** and install ScopeLedger onto a site with both **Jira** and **Confluence** enabled.
2. **One-Click Demo Sandbox (`FR-01` & `FR-02`):**
   - Open any Company-managed Jira project (or create a quick Kanban/Scrum project) -> click **ScopeLedger** in the left sidebar -> click **Seed Agency Demo** (takes ~14s).
   - Verify the bound Confluence SOW link, **`SOW LOCKED v1`** badge, 8 clauses in Tab 1, and `Q-01` at **`2 / 2 FULL`**.
3. **Scope Audit, P75 Change Order & Client Approval (`FR-03`, `FR-05`, `FR-06`, `FR-09`):**
   - Open the seeded **HubSpot CRM Bi-Directional Webhook Integration** issue -> expand the **ScopeLedger Scope Audit** panel on the right (`QUOTA FULL`, `Q-01`, `$4,347` P75 quote).
   - Click **Generate Change Order** -> click **Open Confluence Change Order Document** to inspect the auto-generated child page under the SOW.
   - Return to the issue and click **Mark Client Approved & Unlock** -> confirm status turns **`CO APPROVED`**, `Q-01` expands to **`3 / 3`**, and the dashboard **Recovered Revenue** updates to **`$4,347`**.
4. **Goodwill Waiver (`FR-06`):**
   - Open the seeded **Enterprise Okta SAML SSO** issue (`EXCLUSION HIT`, `EX-01`) -> click **Goodwill Waiver** -> enter a justification -> approve and confirm **Waived Goodwill Value** updates on the dashboard.
5. **Sub-100ms Workflow Hard Gate & Anti-Tamper (`FR-04` & `FR-08`):**
   - Open Project Settings -> Workflows -> Edit active workflow -> select the **In Progress** transition -> Validators -> Add **ScopeLedger Scope Gate** -> Publish. (Reload ScopeLedger project page to see **`WORKFLOW GATE ACTIVE`**.)
   - Edit the description of an approved issue (e.g., append *"Also add legacy SAP migration."*), save, and try moving it to **In Progress** -> Jira immediately blocks the transition with **`ScopeLedger Gate Blocked`**!
6. **SOW Drift & Rovo / MCP Deal Advisor (`FR-07` & `FR-08`):**
   - Edit and publish the bound Confluence SOW page -> reload ScopeLedger project page -> observe **`SOW Drift Detected`** and click **Re-Extract & Re-Lock Baseline**.
   - Open **Rovo Chat** -> select **ScopeLedger Deal Advisor** -> ask: *"Check if adding SSO integration is within our locked SOW for this project and estimate a Change Order."*
   - For external MCP clients (Cursor / Claude), follow [SKILL.md](https://github.com/kannon007/scopeledger/blob/main/SKILL.md) to connect `https://mcp.atlassian.com/v2/mcp`.

---

## Bonus Prize Track Write-Ups

### Best App with Atlassian MCP (`rovo:mcp` + `SKILL.md`)
ScopeLedger exposes five deterministic, Forge SQL-backed tools (`get-project-ledger-summary`, `check-sow-boundary`, `estimate-change-order`, `draft-change-order`, and `lock-sow-clauses`) through the `rovo:mcp` module and `app.rovo` metadata (`tag: sowguard`), paired with an open-source [SKILL.md](https://github.com/kannon007/scopeledger/blob/main/SKILL.md) for Claude Desktop, Cursor, and Windsurf via `https://mcp.atlassian.com/v2/mcp`.

### Best Agents (`rovo:agent`)
**ScopeLedger Deal Advisor** (`rovo:agent`) is a closed-loop commercial delivery agent with 3 read actions (`get-project-ledger-summary`, `check-sow-boundary`, `estimate-change-order`) and 2 human-confirmed `CREATE` actions (`draft-change-order`, `lock-sow-clauses`). Account Managers can inspect project margin risk, verify SOW boundaries, quote grounded P75 Change Orders, draft real Confluence Change Order documents with Jira audit comments, and even have Rovo's native LLM extract and lock clauses from arbitrary unstructured or multilingual SOW pages into ScopeLedger's Forge SQL ledger.
