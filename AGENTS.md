# AGENTS.md — scopeledger 项目协作宪法

> **项目目标**：ScopeLedger: Atlassian Forge native SOW contract scope-creep prevention and Change Order revenue recovery system (Jira + Confluence + Forge SQL + Rovo Agent + Rovo MCP + Workflow Validator) for Codegeist 2026
> **四维画像**：`domains=['common']` | `layers=['architecture', 'data-infra', 'ai-agent']` | `langs=['solidity', 'sql']` | **大脑母库**：`<BRAIN_ROOT>`

## 1. 开工前强制门控（Skeptical & Phase-0 Gate）

1. 编码前先调用 **`$skeptical-gate`** 并填写 [docs/SPEC.md](docs/SPEC.md)，确认减法与一手证伪已通过后再铺开主体代码。
2. 临时探索脚本与实验数据一律放入 `scratch/`（已 `.gitignore` 隔离），禁止污染核心代码区。
3. 严禁保存私钥、Token 或任何登录密码（本仓库已挂载 L4 `pre-commit` 拦截钩子）；如部署云端长期后台服务，可直接将服务器 IP/服务信息登记至个人大脑 `resources/inventory/servers.md`。

## 2. 已分配高频犯错防线（Mistakes Watchlist）

- **`MISTAKE-008` (L4) 跨链区块时间错觉、5 档延迟错配与实时扫链滞后/状态混用**：混淆“区块延迟>=2块”与物理秒数（Base 0.2s/块=0.4s、Aptos 0.036s/块=0.07s），叠加单笔彩票孤单失真与 L4 慢轮询器步长滞后 9h 且混用 latest 与滞后历史块 eth_call，导致 31.6 倍散户假繁荣与实盘 0 成交。
- **`MISTAKE-009` (L4) 依赖有损日志黑名单无限打补丁，及未过 30 笔精验即轻信聚合监控结论**：仅凭 ERC-20 事件日志黑名单无法穷尽原生币内部调用与私有 PBS 插队；回归单测全绿不等于数据合格，任何目标赛道投入前必须通过 5 闸门与 30 笔分层样本穿透认证。
- **`MISTAKE-004` (L4) 代码注释、维基文档或记忆文件中残留明文密码与密钥凭据**：在脚本注释、示例夹具或记忆文件中遗留 SSH/Wi-Fi/数据库明文密码、API 密钥或外部凭据文件路径。

## 3. 关联领域规范与历史相似项目

- **Web3 链上套利与真伪池底层验证铁律**：`<BRAIN_ROOT>/knowledge/domains/web3/onchain-arbitrage-verification.md`
- **个人高杠杆 AI 协作与红队批判准则**：`<BRAIN_ROOT>/knowledge/domains/common/ai-skeptical-collaboration.md`
- **量化策略反回测幻觉与防过拟合工程规范**：`<BRAIN_ROOT>/knowledge/domains/quant/anti-illusion-and-overfit.md`
- **全栈零信任防白嫖与生产后台运维规范**：`<BRAIN_ROOT>/knowledge/domains/web-app/backend/zero-trust-and-service-ops.md`

## 4. 已挂载大脑自研 Skills（全 Agent 通用）

- 本项目已从个人大脑 `skills/` 母库自动链接（`.agents/skills/` & `.claude/skills/`）：`skeptical-gate`, `resource-ledger`
