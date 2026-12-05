---
name: resource-ledger
description: >-
  当需要登记、盘点、核对或巡检个人服务器节点、后台守护进程（systemd/docker/cron）、
  外部账号体系或 API/RPC 渠道资源，以及跨机加密同步 secrets/ 时使用此技能。
domains: [common, web3, web-app]
source: "内生蒸馏：多云服务器孤儿进程排查与凭据加密跨机迁移复盘 (MISTAKE-005)"
auto_allocate: true
updated_at: "2026-11-14"
---

# Resource Ledger — 个人基础设施、账号与跨机安全台账 SOP

## 核心原则：服务器资源直接入库，密码/私钥/密钥严禁保存

1. **入 Git 台账（`resources/inventory/`）可直接明文记录**：
   - 节点语义化别名（如 `tokyo-poly-01`、`sv-arb-01`、`va-juno-01`、`cn-iot-mqtt-01`）
   - 完整服务器公网 IP、端口、登录用户名、所在区域、硬件规格、云厂商、续费/到期周期
   - 部署的业务项目、守护进程/容器名称、只读巡检与停机命令
2. **严禁保存进 Git 的敏感信息（只存本地 `~/.ssh/` 或 `resources/secrets/`）**：
   - 任何登录密码（SSH / Root / 数据库 / 平台 / Wi-Fi 口令）、SSH 私钥、API Key、RPC 完整 URL Token、交易所 Secret、钱包助记词/私钥、Webhook 密钥。
3. **更换电脑加密迁移**：
   - 本地密钥文件统一归档于 `resources/secrets/`（受 `.gitignore` 保护）；换机或备份前运行 `python bootstrap.py --seal` 加密为 `resources/vault.enc` 后安全入 Git，新机 `git clone` 后运行 `python bootstrap.py --unseal` 解密恢复。

---

## 执行步骤

### 1. 上线即登记（杜绝幽灵下单/烧额度进程）

每当在云节点上线、重启或调试任何长期后台进程（`systemd`、`docker`、`tmux`、`pm2`、`cron`）时：
1. 在 `resources/inventory/servers.md` 更新该节点的「运行服务清单」与「停机/日志排查命令」。
2. 若引入新的 API/RPC/通知渠道，在 `resources/inventory/accounts-and-apis.md` 登记渠道用途、免费额度与环境变量指针（绝不写密钥字面量）。

### 2. 跨机别名只读巡检

1. 优先读取 `resources/inventory/servers.md` 获取语义化 `Host` 别名。
2. 通过 `~/.ssh/config` 中配置的别名执行只读排查（如 `systemctl list-units --type=service --state=running`、`docker ps`、`df -h`）。
3. 发现未登记进程立即停机或补录台账。

### 3. 安全门控与目录重建

```powershell
python tools/kb_governor.py --build
python tools/secret_audit.py
```
