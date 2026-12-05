# ScopeLedger Privacy Policy

**Effective Date:** December 5, 2026  
**Developer / Contact:** Yudong Wang (`wydongcn@gmail.com`)

## 1. Runs on Atlassian — Zero External Data Egress
ScopeLedger is built natively on the **Atlassian Forge** platform and is eligible for the **Runs on Atlassian** program:
- **100% Atlassian-Hosted Compute & Storage:** All application logic runs within Atlassian's serverless Forge runtime, and all structured data is stored exclusively in your site's tenant-isolated **Forge SQL** database and Jira issue entity properties (`scopeledger_verdict`).
- **Zero External Network Egress:** ScopeLedger makes **no** outbound network calls to external vendor servers, third-party APIs, or external analytics providers. Customer Jira and Confluence data never leaves the Atlassian Cloud trust boundary.

## 2. Data Accessed and Stored
To provide Statement of Work (SOW) scope governance and Change Order pricing, ScopeLedger processes and stores only the following project-level operational data inside Atlassian-hosted storage:
- Bound Confluence SOW page metadata (page ID, space ID, title, URL, version number) and extracted contract clauses (quotas, exclusions, inclusions, role rates).
- Jira issue audit metadata (issue key, project key, scope verdict, SHA-256 content hash, summary/description snapshot for workflow gate verification, and aggregated worklog hours).
- Commercial Change Order and Goodwill Waiver records (CO number, estimated hours, integer-cent fee totals, Confluence child page link, commercial justification, and the pseudonymous Atlassian `accountId` of the acting user for audit trails).

ScopeLedger does **not** collect, sell, share, or export end-user emails, passwords, payment card details, or personal profiles to any external system.

## 3. Data Retention & Deletion
All data resides within Atlassian-managed Forge storage tied to your site installation. Uninstalling ScopeLedger from your Atlassian site removes access to stored data in accordance with Atlassian Forge data lifecycle policies. To request manual data deletion or ask privacy questions, contact `wydongcn@gmail.com`.

## 4. Security & Data Residency
ScopeLedger inherits Atlassian Forge platform security controls, tenant isolation, permission scopes (`asUser()` / `asApp()`), and host-product data residency guarantees.
