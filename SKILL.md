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

## Available ScopeLedger MCP Tools

1. **`check-sow-boundary`**
   - **Inputs**:
     - `projectKey` (string, required): Jira project key (e.g., `DEMO`, `ACME`)
     - `requestDescription` (string, required): Plain-text summary of the client's requested feature or change
   - **Returns**: Deterministic verdict (`IN_SCOPE`, `QUOTA_EXCEEDED`, `EXCLUSION_HIT`, `UNMAPPED_DRIFT`), conflicting SOW clause ID & verbatim contract excerpt, and live remaining quota counts from Forge SQL.

2. **`estimate-change-order`**
   - **Inputs**:
     - `projectKey` (string, required): Jira project key
     - `workCategory` (string, required): Work category (e.g., `integration`, `reporting`, `auth`, `design`, `mobile`)
     - `roleName` (string, optional): Role from the locked SOW rate card (e.g., `Senior Engineer`, `Solutions Architect`)
   - **Returns**: Historical P75 completed worklog hours, reference closed Jira issue keys, locked role hourly rate, risk buffer %, and grounded USD Change Order quote + negotiation range.

## Operating Rules for AI Agents

- **Always call `check-sow-boundary` first** before answering whether a client request is included in the SOW.
- **If `allowedInScope` is `false`**, immediately call `estimate-change-order` using the returned `workCategory` so the Account Manager can quote a grounded USD Change Order price live in the meeting.
- **Never fabricate clause IDs, remaining quotas, hours, or USD prices.** Cite only the exact values returned by ScopeLedger's Forge SQL tools.
