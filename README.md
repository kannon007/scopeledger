# ScopeLedger

Software agencies lose 15–25% of project margin when a signed Statement of Work sits in Confluence while out-of-scope requests slip into Jira's **In Progress** column and get built for free.

**ScopeLedger** connects your Confluence SOW directly to Jira and Rovo. It tracks deliverable quotas and retainer hours in Forge SQL, blocks or warns on unapproved scope creep in Jira, prices Change Orders from your own historical worklogs, and lets Account Managers quote or draft Change Orders live in Rovo Chat and MCP.

- **Codegeist 2026:** Apps for Business Teams · Bonus: Best Agents (`rovo:agent`)
- **Security:** **Runs on Atlassian** eligible (`production v2.2.0`, zero external network egress)
- **Live Demo Video (1:36):** https://youtu.be/uQhDXXt-UhU
- **Install on Atlassian Cloud (Jira + Confluence):** [Production Forge Install Link](https://developer.atlassian.com/console/install/94c14d5d-7f1c-4911-9d6c-196ae7676362?signature=AYABeKoucfKrsIANQwZwC%2FmRwUQAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucB1%2FgCg9z8T9UK1%2F%2Bhfww2gQAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDFdNZU6OS2Eh4T9XagIBEIA7BrQVtnhHBOIlV8rU6%2BjcaVj8q1BTqMcLh4FWJ8VhmPZ58dY25%2BYU%2FRm6%2F7LiB%2Bwxq1GKSD6u7mXVLxEAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgFhOwtlVomzHLvMb2UeZ%2B1zAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMpjOvlY7MZ0ItLXmMAgEQgDv2C2HHhUnpYLlcOsGGA%2FtuDA8RybbarkwJBu%2FQmcUKWCBKfYTLhZ%2Fd1JpVL4rlsuH321aBEnpvvEFU%2FAAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEATicrQ1inm1tNhj7mJLfqsQAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAzJXhVD%2F2PAH6OudKcCARCAO%2FXsN%2F3xDtkry81MDX59yqhG%2BEk3vdjKeMAKUldGj2sSnQeSEIF0cQqCe41lQjLZ0IDEFt7FDQJudVG9AgAAAAAMAAAQAAAAAAAAAAAAAAAAADw5twlL5xmh28ire1ZmP3j%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADLgTNkNvSf6wZxmKhWOV5pNAq8g6k%2FxzP9Pvhw8kR5sTkVyhWV5HV%2BPRDzQv4HuVS5Qk22x5tBr87lgGhhhL79WxS0%3D&product=jira&product=confluence)
- **MCP Agent Skill:** [SKILL.md](./SKILL.md)

## How It Works

- **SOW Quota & Retainer Ledger:** Extracts structured or generic Confluence SOW tables (plus English/CJK clauses) into Forge SQL: deliverable `COUNT` quotas, `HOURS` retainers, explicit exclusions, and role hourly rates. PMs can add, edit, or delete clauses and custom keywords inline.
- **Hard Gate or Advisory Mode:** A Jira Expression workflow validator checks `scopeledger_verdict` and the audited title/description snapshot synchronously (`<100ms`) before allowing **In Progress**. Teams can switch between **Hard Gate** (strict block) and **Advisory Mode** (warn & track margin without blocking urgent fixes) in one click.
- **P75 Quotes, Confluence Change Orders & Client Email Brief:** Pulls actual logged hours from closed Jira tickets (`POST /rest/api/3/search/jql`), computes P75 effort × role rate × risk buffer in integer cents, creates a child `Change Order #PROJ-CO-XX` page under the Confluence SOW, and generates a plain-English **Client Email Brief** to paste straight into Gmail or Slack.
- **RBAC, PM Override & Audit Trail:** Checks Jira `ADMINISTER_PROJECTS` (`asUser()`) before approving Change Orders, logging Goodwill Waivers, or applying a **PM Override** for false positives. Every governance decision writes a permanent audit comment on the Jira issue, and SHA-256 tamper checks re-lock edited tickets automatically.
- **5-Tool Rovo Agent & Atlassian MCP:** Exposes `get-project-ledger-summary`, `check-sow-boundary`, `estimate-change-order`, `draft-change-order` (`CREATE`), and `lock-sow-clauses` (`CREATE`). Rovo's built-in LLM can read any messy unstructured SOW and lock extracted clauses into Forge SQL, while SQL handles every calculation so numbers are never guessed.

## 2-Minute Judge Walkthrough

1. Install ScopeLedger on a Jira + Confluence Cloud site via the install link above.
2. Open any Company-managed Jira project -> **ScopeLedger** in the sidebar -> click **Seed Agency Demo** (~14s). This creates a Confluence SOW, locks 8 clauses into Forge SQL, logs 5 closed historical tickets (`Q-01` hits `2/2`), and flags 2 out-of-scope tickets.
3. Open the **HubSpot CRM** ticket -> inspect the **ScopeLedger Scope Audit** panel (`QUOTA FULL`, `$4,347` P75 quote) -> click **Generate Change Order** -> view the Confluence child page and **Client Email Brief** -> click **Mark Client Approved & Unlock** (`Q-01` expands to `3/3`, Recovered Revenue updates to `$4,347`).
4. Open the **Okta SAML SSO** ticket (`EXCLUSION HIT`) -> test **Goodwill Waiver** or **PM Override**. To test the `<100ms` workflow gate, add **ScopeLedger Scope Gate** to your `In Progress` transition in Project Settings -> Workflows, then toggle **Hard Gate / Advisory Mode** on the dashboard.
5. Open **Rovo Chat** -> select **ScopeLedger Deal Advisor** -> ask: *"Give me a commercial margin and scope-creep risk summary for this project, and check if adding SSO is in scope."*

## Local Checks

```bash
node --test test/core.test.js
forge lint
forge eligibility -e production
```
