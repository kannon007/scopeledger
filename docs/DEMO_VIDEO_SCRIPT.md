# ScopeLedger — 4:30 English Demo Video Script & Shot List

- **Target Runtime:** `4:30` (strictly under the **5:00** Codegeist 2026 limit)
- **Word Count:** ~640 words (~145 wpm calm, clear narration)
- **Pre-Recording Checklist (2 minutes before hitting Record):**
  1. Switch your Atlassian account language to **English** (`https://id.atlassian.com/manage-profile/account-preferences`) so Jira/Confluence UI labels (`In Progress`, `Backlog`, `Ask Rovo`) appear in 100% English!
  2. Record in **1920×1080 (1080p)**, hide bookmarks bar, zoom browser to `110%` so badges and tables look crisp on YouTube.
  3. Use a clean project (or re-run `Seed Agency Demo` on a fresh Company-managed project with `ScopeLedger Scope Gate` already attached to `In Progress` so the green **`WORKFLOW GATE ACTIVE`** badge shows right away!).
  4. Upload to YouTube as **Public** (or **Unlisted** if allowed, **Public** recommended by Codegeist rules).

---

## Shot-by-Shot Script

### Scene 1 — Hook & One-Click Agency Sandbox (`0:00 – 0:50`)
**On Screen:**
- Start on the empty **ScopeLedger** Jira project page (`RUNS ON ATLASSIAN` + `WORKFLOW GATE ACTIVE` badges visible).
- Click the blue **`Seed Agency Demo`** button.
- Show the confirmation banner appear (~14s — you can speed up the spinner slightly in editing if desired), then hover over the **Bound SOW** link, **Blocked Scope Creeps: 2**, and Tab 1 showing **`Q-01 Third-Party API Integrations: 2 / 2 FULL`** with red progress bar.

**Voiceover:**
> "Software agencies lose up to 25 percent of their margin to silent scope creep. The Statement of Work sits forgotten in Confluence, while out-of-scope tickets slip into Jira's In Progress column and get built for free.
>
> Meet **ScopeLedger** — a **Runs on Atlassian** Forge app with zero external egress that turns Confluence SOWs into an enforceable Jira quota ledger and one-click Change Orders.
>
> On any blank Jira project, clicking **Seed Agency Demo** creates a full Confluence SOW, locks eight structured clauses and role rates into Forge SQL, generates five closed historical issues with real worklogs — filling our two-integration quota `Q-01` to two of two — and flags two incoming scope-creep requests."

---

### Scene 2 — Live Client Quoting via Rovo Agent & MCP (`0:50 – 1:40`)
**On Screen:**
- Click **Ask Rovo** -> switch to **`ScopeLedger Deal Advisor`**.
- Send: *"Check if adding SSO integration is within our locked SOW for this project."*
- Highlight the two tool calls (**Check SOW Boundary** and **Estimate Change Order**) and the grounded answer (`EXCLUSION_HIT`, `EX-01` verbatim excerpt, P75 `20h × $220/hr`, **`$5,060 USD`**, range `$4,301 – $5,819`).
- Briefly flash `SKILL.md` / `rovo:mcp` note (2 seconds) showing external Cursor/Claude MCP compatibility.

**Voiceover:**
> "Imagine you're live on a client call and they casually ask for Enterprise Okta SAML SSO.
>
> Instead of guessing or promising it for free, your Account Manager opens **ScopeLedger Deal Advisor** in Rovo Chat — or calls the exact same `rovo:mcp` tools from Claude or Cursor using our open-source `SKILL.md`.
>
> ScopeLedger queries Forge SQL in real time, cites exact exclusion clause `EX-01` verbatim, and pulls historical closed worklogs to quote a grounded P75 Change Order of **$5,060** on the spot — zero hallucinated numbers."

---

### Scene 3 — Sub-100ms Jira Workflow Hard Gate (`1:40 – 2:25`)
**On Screen:**
- Open the blocked **HubSpot CRM Bi-Directional Webhook Integration** issue.
- Point out the right-hand **ScopeLedger Scope Audit** panel: red **`QUOTA FULL`** badge, `Clause Q-01`, `2 / 2 used`, verbatim SOW excerpt, and P75 estimator (`21h` from the 22h & 18h closed integration tickets × `$180/hr` + 15% buffer = **`$4,347`**).
- Attempt to move the issue status from **Backlog / To Do** to **In Progress**.
- Pause 3 seconds on Jira's red blocking alert: **`ScopeLedger Gate Blocked: Issue has not passed SOW audit, exceeds contract quota...`**.

**Voiceover:**
> "Now let's look at the delivery floor. A client asks for a third API integration — HubSpot CRM sync.
>
> ScopeLedger automatically audits the ticket, sees `Q-01` is already full at two of two, and computes a **$4,347** Change Order quote from the P75 actual hours of our previous Stripe and Twilio integrations.
>
> If a developer tries to drag this unapproved ticket into **In Progress**, our pure Jira Expression workflow validator blocks the transition in under 100 milliseconds. No unpaid work enters the sprint."

---

### Scene 4 — One-Click Confluence Change Order & Quota Expansion (`2:25 – 3:25`)
**On Screen:**
- Click **`Generate Change Order`** in the issue panel -> click **`Open Confluence Change Order Document`**.
- Scroll smoothly through the newly created Confluence child page under the SOW (`Change Order #CO-01`): Section 1 Contract Citation, Section 2 Historical Effort Table, Section 3 Commercial Fee Breakdown (`$4,347`), Section 4 Client Sign-Off (`PENDING CLIENT APPROVAL`).
- Return to the Jira issue -> click **`Mark Client Approved & Unlock`**.
- Show the badge flip to green **`CO APPROVED`**, quota expand to **`3 / 3`**, drag the issue cleanly into **In Progress**, and switch to the ScopeLedger dashboard showing **Recovered Revenue: `$4,347`**.

**Voiceover:**
> "With one click on **Generate Change Order**, ScopeLedger creates a client-ready commercial quote as a child page right underneath the original Confluence SOW — complete with the violated clause, historical worklog proof, fee breakdown, and sign-off block.
>
> Once the client signs, clicking **Mark Client Approved & Unlock** updates the Confluence quote to **CLIENT APPROVED**, automatically expands `Q-01` from two to three in Forge SQL, unlocks the Jira workflow gate so engineering can immediately start work, and adds **$4,347** to Recovered Revenue."

---

### Scene 5 — Goodwill Waiver, Anti-Tamper & SOW Drift (`3:25 – 4:10`)
**On Screen:**
- Quick-cut 1: Open the **Okta SSO** (`EXCLUSION HIT`) issue -> click **`Goodwill Waiver`** -> enter commercial justification -> approve -> show **Waived Goodwill Value: `$5,060`** on the dashboard.
- Quick-cut 2: Edit the approved HubSpot issue description (append *"Also add legacy SAP migration."*), save, refresh -> show **`EDITED — RE-AUDIT REQUIRED`** automatically re-locking the gate (and re-auditing to `EX-03`).
- Quick-cut 3: Show the **`SOW Drift Detected`** warning banner on the dashboard after a Confluence SOW edit, and click **`Re-Extract & Re-Lock Baseline`** -> **`SOW LOCKED v2`**.

**Voiceover:**
> "Sometimes an agency strategically grants a concession. **Goodwill Waiver** requires a business justification, unlocks delivery, and tracks **$5,060** in Waived Goodwill Value for renewal leverage.
>
> What if someone sneaks extra requirements into an already-approved ticket? Our SHA-256 anti-tamper check and synchronous Jira Expression immediately re-lock the gate as **Edited — Re-Audit Required**.
>
> And if the Confluence SOW changes, ScopeLedger flags **SOW Drift Detected** so PMs can re-lock cleanly without losing approved Change Orders."

---

### Scene 6 — Architecture & Closing (`4:10 – 4:30`)
**On Screen:**
- Return to the clean **ScopeLedger** dashboard showing all 3 KPI cards (`Recovered Revenue $4,347`, `Waived Goodwill Value $5,060`, `Blocked Scope Creeps`), `RUNS ON ATLASSIAN`, `SOW LOCKED v2`, and `WORKFLOW GATE ACTIVE`.

**Voiceover:**
> "ScopeLedger runs 100 percent on Atlassian Forge — Forge SQL, UI Kit 2, Jira Expressions, Confluence v2 APIs, Rovo Agent, and Rovo MCP — with zero external data egress and **Runs on Atlassian** eligibility.
>
> Stop building scope creep for free. Turn every out-of-scope request into protected margin with **ScopeLedger**."
