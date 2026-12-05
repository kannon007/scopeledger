---
name: scopeledger-deal-advisor
description: Live agency SOW scope-creep checker and P75 Change Order estimator powered by ScopeLedger via Atlassian Remote MCP (`rovo:mcp`). Use during client calls or backlog triage to verify whether a requested feature is in scope, hits an exclusion, or exceeds a locked SOW quota, and quote grounded USD Change Order pricing.
---

# ScopeLedger Deal Advisor — MCP Agent Skill

Connect any MCP-compatible AI client (Claude Desktop, Cursor, Windsurf, VS Code) to the **Atlassian Remote MCP Server** (`https://mcp.atlassian.com/v2/mcp`) after installing **ScopeLedger** on your Atlassian Cloud site and enabling its `rovo:mcp` tools in Atlassian Administration.

## Setup (Cursor / Claude Desktop `mcp.json`)

```json
{
  "mcpServers": {
    "atlassian": {
      "url": "https://mcp.atlassian.com/v2/mcp"
    }
  }
}
```

## Available ScopeLedger MCP Tools (5 Tools — Read + Human-Confirmed Write)

1. **`get-project-ledger-summary`** (`GET`)
   - **Inputs**: `projectKey` (string, optional — auto-selects if single locked project)
   - **Returns**: Locked SOW metadata, KPI totals (`recoveredRevenueUsd`, `pendingCoPipelineUsd`, `waivedGoodwillUsd`, `blockedScopeCreeps`), live quota ledger (`COUNT` & `HOURS`), and up to 10 currently blocked Jira issues with their conflicting clause & P75 quote.

2. **`check-sow-boundary`** (`GET`)
   - **Inputs**:
     - `projectKey` (string, required): Jira project key (e.g., `MSD`, `ACME`)
     - `requestDescription` (string, required): Plain-text summary of the client's requested feature or change (English or multilingual)
   - **Returns**: Deterministic verdict (`IN_SCOPE`, `QUOTA_EXCEEDED`, `EXCLUSION_HIT`, `UNMAPPED_DRIFT`), conflicting SOW clause ID & verbatim contract excerpt, and live remaining quota counts (`COUNT` or `HOURS`) from Forge SQL.

3. **`estimate-change-order`** (`GET`)
   - **Inputs**:
     - `projectKey` (string, required): Jira project key
     - `workCategory` (string, required): Work category (e.g., `integration`, `reporting`, `auth`, `design`, `mobile`, `devops`)
     - `roleName` (string, optional): Role from the locked SOW rate card (e.g., `Senior Engineer`, `Solutions Architect`)
   - **Returns**: Historical P75 completed worklog hours, reference closed Jira issue keys, locked role hourly rate, risk buffer %, and grounded USD Change Order quote + negotiation range.

4. **`draft-change-order`** (`CREATE` — prompts user confirmation)
   - **Inputs**: `projectKey` (required), `issueKey` (required, e.g. `MSD-24`), optional `roleName`, `estimatedHours`, `riskBufferPct`
   - **Action**: Audits the issue, computes the grounded P75 quote, creates/updates the structured `Change Order #PROJ-CO-XX` child page under the bound Confluence SOW, saves it to Forge SQL, and posts an immutable audit trail comment on the Jira issue.

5. **`lock-sow-clauses`** (`CREATE` — prompts user confirmation)
   - **Inputs**: `projectKey` (required), `sowTitle` (required), optional `confluencePageId`, `riskBufferPct`, and `clausesJson` (JSON string array of extracted SOW clauses)
   - **Action**: Lets Rovo's native LLM or any MCP client read **any unstructured or multilingual Confluence SOW page**, extract Quotas (`COUNT` or `HOURS`), Exclusions, Inclusions, keywords, and hourly rates, and lock them non-destructively into ScopeLedger's deterministic Forge SQL ledger.

## Operating Rules for AI Agents

- **Always call `check-sow-boundary` first** before answering whether a client request is included in the SOW.
- **If `allowedInScope` is `false`**, immediately call `estimate-change-order` using the returned `workCategory` so the Account Manager can quote a grounded USD Change Order price live in the meeting, and offer to call `draft-change-order` if a Jira issue key exists.
- **When onboarding an unstructured or non-English SOW**, read the Confluence page content, extract structured clauses into `clausesJson`, and call `lock-sow-clauses` so deterministic Forge SQL rules enforce it on every future Jira ticket.
- **Never fabricate clause IDs, remaining quotas, hours, or USD prices.** Cite only the exact values returned by ScopeLedger's Forge SQL tools.
