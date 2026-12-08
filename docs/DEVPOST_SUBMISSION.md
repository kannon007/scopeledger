# ScopeLedger — Codegeist 2026 Devpost Copy

## Basic Fields

- **Project Name:** `ScopeLedger`
- **Tagline:** `Turn Confluence SOWs into Jira scope gates & Change Orders.`
- **Main Track:** `Apps for Business Teams`
- **Bonus Track:** `Best Agents - Rovo/Assignable agents`
- **Forge App ID:** `ari:cloud:ecosystem::app/94c14d5d-7f1c-4911-9d6c-196ae7676362`
- **Live Demo Video (1:36):** https://youtu.be/uQhDXXt-UhU
- **GitHub:** https://github.com/kannon007/scopeledger
- **MCP Skill:** https://github.com/kannon007/scopeledger/blob/main/SKILL.md

---

## Project Story (Devpost Markdown — Concise & Human)

### Why we built it
If you have ever run a fixed-scope agency project, you know how margin disappears. The signed Statement of Work sits in Confluence, nobody re-reads it mid-sprint, and a client's "quick extra integration" gets dragged into Jira's **In Progress** column and built for free. By the time a PM catches it at invoicing, the code is already written and the agency eats the cost.

**ScopeLedger** links the Confluence SOW directly to your Jira workflow and Rovo Chat so out-of-scope work gets spotted and priced before engineering starts.

### What it does
- **1-Click Agency Sandbox:** Click **Seed Agency Demo** on any Jira project. In ~14 seconds, ScopeLedger creates a realistic Confluence SOW, locks 8 clauses into Forge SQL, logs 5 closed historical tickets (filling the 2-integration quota `Q-01` to `2/2`), and flags 2 incoming out-of-scope requests.
- **Quota & Retainer Ledger (`COUNT` + `HOURS`):** Tracks fixed deliverable counts, hourly retainers, explicit exclusions, and role hourly rates in Forge SQL. PMs can add, edit, or delete clauses and custom keywords inline, and run **Re-Audit Open Issues** whenever the SOW changes.
- **Hard Gate or Advisory Mode:** A Jira Expression workflow validator checks `scopeledger_verdict` and the audited title/description snapshot in `<100ms` before allowing **In Progress**. If a team needs flexibility for urgent hotfixes, a project admin can switch the project to **Advisory Mode** in one click—keeping margin alerts on without blocking transitions.
- **P75 Quotes, Confluence Change Orders & Client Email Brief:** Pulls actual logged hours from closed Jira tickets (`POST /rest/api/3/search/jql`) to calculate P75 effort × locked role rate × risk buffer in integer cents. One click creates a child `Change Order #PROJ-CO-XX` page under the SOW in Confluence—plus a plain-English **Client Email Brief** ready to paste into Gmail or Slack for clients who do not log into Confluence.
- **RBAC, PM Override & Anti-Tamper:** Checks Jira `ADMINISTER_PROJECTS` (`asUser()`) before approving Change Orders (`$4,347` recovered, quota expanded `2/2 -> 3/3`), recording Goodwill Waivers (`$5,060` tracked for renewal conversations), or applying a **PM Override** for false positives. Every decision posts an audit comment on the Jira issue, and SHA-256 hashing re-locks any approved ticket if someone edits the description later.
- **Closed-Loop Rovo Agent & Atlassian MCP (5 Tools):** `ScopeLedger Deal Advisor` exposes `get-project-ledger-summary`, `check-sow-boundary`, `estimate-change-order`, `draft-change-order` (`CREATE`), and `lock-sow-clauses` (`CREATE`) to both Rovo Chat and external MCP clients via [SKILL.md](https://github.com/kannon007/scopeledger/blob/main/SKILL.md). Rovo's built-in LLM can read any unstructured or multilingual SOW and lock clauses into Forge SQL, while SQL handles all pricing and quota math so the AI never invents numbers.

### How it's built
- **100% Atlassian Forge (`nodejs24.x`):** Forge SQL (4 tables, project-isolated `PROJ-CO-01` keys, integer cents), native UI Kit 2 (`@forge/react`), Jira Cloud REST v3 + Confluence REST v2, `jira:workflowValidator`, issue triggers, `rovo:agent`, and `rovo:mcp`.
- **Zero External Egress:** No external APIs or servers. Verified **Runs on Atlassian Eligible** on `production v2.2.0`.

### Hardest engineering problems we solved
- **Closing the async anti-tamper gap:** Jira update triggers run asynchronously (1–5s delay), which would let someone edit an approved ticket and drag it to *In Progress* before the trigger fires. Storing the audited title/description snapshot inside `scopeledger_verdict` and checking equality synchronously inside the Jira Expression closed that race window completely.
- **Avoiding false positives & gate bypass:** Added negation-aware matching (so *"Do NOT add Okta SSO"* stays `IN_SCOPE`), CJK/multilingual tokenization, `asUser()` `ADMINISTER_PROJECTS` RBAC, and a PM Override escape hatch that keeps anti-tamper protection active.
- **Idempotent quota math:** Instead of incrementing counters on re-audit, ScopeLedger stores per-issue allocations (`issue_key UNIQUE`) and aggregates `SUM(allocated_units)` excluding self.

### What's next
Multi-currency rate cards (EUR/GBP/AUD), PDF/e-signature handoff, and Atlassian Marketplace listing.

---

## Judge Testing Instructions

Official Production Forge Install Link (Jira + Confluence, Runs on Atlassian Eligible):
https://developer.atlassian.com/console/install/94c14d5d-7f1c-4911-9d6c-196ae7676362?signature=AYABeKoucfKrsIANQwZwC%2FmRwUQAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucB1%2FgCg9z8T9UK1%2F%2Bhfww2gQAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDFdNZU6OS2Eh4T9XagIBEIA7BrQVtnhHBOIlV8rU6%2BjcaVj8q1BTqMcLh4FWJ8VhmPZ58dY25%2BYU%2FRm6%2F7LiB%2Bwxq1GKSD6u7mXVLxEAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgFhOwtlVomzHLvMb2UeZ%2B1zAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMpjOvlY7MZ0ItLXmMAgEQgDv2C2HHhUnpYLlcOsGGA%2FtuDA8RybbarkwJBu%2FQmcUKWCBKfYTLhZ%2Fd1JpVL4rlsuH321aBEnpvvEFU%2FAAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEATicrQ1inm1tNhj7mJLfqsQAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAzJXhVD%2F2PAH6OudKcCARCAO%2FXsN%2F3xDtkry81MDX59yqhG%2BEk3vdjKeMAKUldGj2sSnQeSEIF0cQqCe41lQjLZ0IDEFt7FDQJudVG9AgAAAAAMAAAQAAAAAAAAAAAAAAAAADw5twlL5xmh28ire1ZmP3j%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADLgTNkNvSf6wZxmKhWOV5pNAq8g6k%2FxzP9Pvhw8kR5sTkVyhWV5HV%2BPRDzQv4HuVS5Qk22x5tBr87lgGhhhL79WxS0%3D&product=jira&product=confluence

5-Step Walkthrough (~2 minutes):
1. Install ScopeLedger on a Jira + Confluence Cloud site via the link above.
2. Open any Company-managed Jira project -> **ScopeLedger** in the left sidebar -> click **Seed Agency Demo** (~14s). Verify the bound Confluence SOW (`Acme FinTech Portal — Statement of Work (SOW v1.0)`), 8 locked clauses, and `Q-01` at `2 / 2 FULL`.
3. Open the seeded **HubSpot CRM** issue -> inspect **ScopeLedger Scope Audit** (`QUOTA FULL`, `$4,347` P75 quote) -> click **Generate Change Order** -> open the Confluence child page and **Client Email Brief** -> click **Mark Client Approved & Unlock** (`Q-01` expands to `3 / 3`, Recovered Revenue updates to `$4,347`, audit comment lands on the ticket).
4. Open the **Okta SAML SSO** issue (`EXCLUSION HIT`) -> test **Goodwill Waiver** or **PM Override**. To test the `<100ms` workflow gate, add **ScopeLedger Scope Gate** to your `In Progress` transition in Project Settings -> Workflows, try moving a blocked/edited issue, and test the **Switch to Advisory / Hard Gate** toggle on the dashboard.
5. Open **Rovo Chat** -> select **ScopeLedger Deal Advisor** -> ask: *"Give me a commercial margin and scope-creep risk summary for this project, and check if adding SSO is in scope."* (MCP setup for Claude/Cursor: https://github.com/kannon007/scopeledger/blob/main/SKILL.md)

---

## Bonus Prize Write-Up (`Best Agents`)

**ScopeLedger Deal Advisor** (`rovo:agent`) connects Rovo Chat directly to our Forge SQL contract ledger through 5 actions: 3 read tools (`get-project-ledger-summary`, `check-sow-boundary`, `estimate-change-order`) and 2 human-confirmed `CREATE` tools (`draft-change-order`, `lock-sow-clauses`). Account Managers can check SOW boundaries, quote P75 prices, draft real Confluence Change Orders with Jira audit comments, or have Rovo read an unstructured SOW and lock its clauses into SQL—all without hallucinated numbers or external network egress.
