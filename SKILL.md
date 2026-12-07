---
name: scopeledger-deal-advisor
description: Check client requests against locked SOW clauses, quote P75 Change Orders, draft Confluence Change Order pages, and lock unstructured SOW clauses into ScopeLedger via Atlassian Remote MCP.
---

# ScopeLedger Deal Advisor — MCP Skill

Install **ScopeLedger** on your Atlassian Cloud site, enable its `rovo:mcp` tools in Atlassian Administration, and connect your MCP client (Claude Desktop, Cursor, Windsurf, VS Code) to the Atlassian Remote MCP server:

```json
{
  "mcpServers": {
    "atlassian": {
      "url": "https://mcp.atlassian.com/v2/mcp"
    }
  }
}
```

## Tools (5 Forge SQL-Backed Actions)

1. **`get-project-ledger-summary`** (`GET`)
   - Input: `projectKey` (optional)
   - Returns: locked SOW metadata, Recovered Revenue, pending CO pipeline, Waived Goodwill Value, remaining `COUNT`/`HOURS` quotas, and currently blocked Jira issues.
2. **`check-sow-boundary`** (`GET`)
   - Inputs: `projectKey` (required), `requestDescription` (required, English or multilingual)
   - Returns: verdict (`IN_SCOPE`, `QUOTA_EXCEEDED`, `EXCLUSION_HIT`, `UNMAPPED_DRIFT`), conflicting clause ID, verbatim contract excerpt, and remaining quotas.
3. **`estimate-change-order`** (`GET`)
   - Inputs: `projectKey` (required), `workCategory` (required), `roleName` (optional)
   - Returns: P75 hours from closed Jira worklogs, reference issue keys, locked role rate, risk buffer, and USD quote range.
4. **`draft-change-order`** (`CREATE`, asks user confirmation)
   - Inputs: `projectKey`, `issueKey`, optional `roleName`, `estimatedHours`, `riskBufferPct`
   - Action: audits the issue, creates/updates the Confluence child Change Order page (`PROJ-CO-XX`), and posts an audit comment on the Jira issue.
5. **`lock-sow-clauses`** (`CREATE`, asks user confirmation)
   - Inputs: `projectKey`, `sowTitle`, optional `confluencePageId`, `riskBufferPct`, and `clausesJson` (JSON array string)
   - Action: lets the AI read any unstructured or non-English SOW, extract Quotas (`COUNT`/`HOURS`), Exclusions, Inclusions, keywords, and rates, and lock them into Forge SQL.

## Rules

- Always run `check-sow-boundary` before telling a user whether a request is covered by the SOW.
- If `allowedInScope` is `false`, call `estimate-change-order` with the returned `workCategory`, and offer `draft-change-order` when a Jira issue key is provided.
- Never invent clause IDs, remaining quotas, hours, or USD amounts—report only what the tools return.
