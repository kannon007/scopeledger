# ScopeLedger — 2:35 Human-First Demo Video Script

- **Target Runtime:** ~2:35 (tight, conversational, zero buzzwords)
- **Tone:** Solo founder showing an Atlassian engineer how the app actually works.

## Scene 1 — Hook & Dashboard (0:00 – 0:28)
**Visual:** ScopeLedger v2.2 Project Page (`RUNS ON ATLASSIAN`, `WORKFLOW GATE ACTIVE`, `HARD GATE` toggle, `$4,347` Recovered Revenue, `$5,060` Waived Goodwill, `+ Add Clause`, `Q-01` progress bar).
**Narration:**
> Every software agency knows this story. You sign a fixed-scope SOW, paste it into Confluence, and two weeks later engineers are building unpaid extras in Jira. ScopeLedger connects that SOW straight to your Jira workflow so out-of-scope work gets priced before anyone writes a line of code. Click Seed Agency Demo on any project, and in fifteen seconds you get a live SOW, historical worklogs, and a real-time quota ledger.

## Scene 2 — Live Gate, Anti-Tamper & Advisory Mode (0:28 – 0:58)
**Visual:** Blocked Jira issue panel (`EXCLUSION HIT`, `$5,060` P75 quote, `PM Override` + `Goodwill Waiver` + `Generate Change Order`) -> Jira red `ScopeLedger Gate Blocked` banner on `In Progress`.
**Narration:**
> Here's a ticket asking for Okta SAML SSO — explicitly excluded in our contract. ScopeLedger flags clause EX-01 and prices it at five thousand sixty dollars using the 75th percentile of our actual closed worklogs. If someone drags it to In Progress anyway, a Jira Expression blocks it on the spot. Need room for urgent hotfixes? Flip the project to Advisory Mode with one click, or use PM Override — which still re-locks the ticket if someone edits the description later.

## Scene 3 — Confluence Change Order, Client Email Brief & Approval (0:58 – 1:28)
**Visual:** Confluence `Change Order #CO-01` (`CLIENT APPROVED`, `$4,347`) + `Client Email Brief` modal + Jira audit comment.
**Narration:**
> Click Generate Change Order and ScopeLedger creates a clean quote page right under the SOW in Confluence — plus a plain-English client email brief you can paste straight into Gmail or Slack, since most clients don't log into Confluence. Once they approve, a project admin clicks Approve. The quota expands, the gate unlocks, an audit comment lands on the ticket, and four thousand three hundred forty-seven dollars moves into Recovered Revenue.

## Scene 4 — Closed-Loop Rovo Agent & MCP (1:28 – 2:00)
**Visual:** Rovo Chat running `ScopeLedger Deal Advisor` returning live Forge SQL margin summary & quote.
**Narration:**
> On a live client call, you don't have time to dig through contracts. Open ScopeLedger Deal Advisor in Rovo Chat — or connect Claude or Cursor through Atlassian MCP using our SKILL dot md. Ask for a margin risk summary, a live quote, or tell Rovo to draft the Change Order in Confluence. Have a messy unstructured SOW? Rovo reads it and locks the clauses into Forge SQL — while SQL does all the math, so the AI never invents a price.

## Scene 5 — Retainer Hours, Clause CRUD & RBAC (2:00 – 2:20)
**Visual:** `+ Add Clause` / `HOURS` Retainer (`0 / 40 hrs`) + Tab 2 Change Orders & Waivers ledger.
**Narration:**
> Real agencies run hourly retainers too, not just fixed deliverables. ScopeLedger tracks both item counts and retainer hours, handles negation so "do not add SSO" won't falsely block a ticket, and checks Jira project-admin permissions so engineers can draft quotes without bypassing the gate.

## Scene 6 — Clean Outro (2:20 – 2:35)
**Visual:** Minimal outro card (`ScopeLedger` · `100% Forge · Zero External Egress · Runs on Atlassian`).
**Narration:**
> Everything runs natively on Atlassian Forge with zero external servers. Install it, click Seed Agency Demo, and try the whole loop in two minutes.
