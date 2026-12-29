# 六个新食品成分数据库（CA/SE/NO/DK/FI/NL）接入准备与计划索引

> **面向 AI 代理的工作者：** 每个库独立一个实现计划与本地分支；按各库计划使用 subagent-driven-development（推荐）或 executing-plans 执行。步骤使用复选框（`- [ ]`）语法。

**目标：** 在现有 7 个来源（USDA/AUSNUT/Ciqual/CoFID/JP/KR/CH）之外，接入 Canada、Sweden、Norway、Denmark、Finland、Netherlands 六个可再分发数据库；本索引记录 2026-12-27 已完成的下载/切片/分支准备与阻塞状态，并链接逐库计划。

**架构：** 每库一个本地分支（基于 `main`，不 push）；原始快照与翻译切片位于 `sources/<SRC>/`（不入 Git）；后续按「术语表 → 切片翻译 → 合并/审计 → 营养映射/建库/verify → 词汇复核/注册表/Q2_Q3 → 许可/文档/QA/全库测试」执行。

**技术栈：** Node 24（零第三方依赖）、现有 `scripts/jp/lib.js` CSV 工具、`scripts/ch/build_chunks.js` 工具、Git。

**规格：** 用户 2026-12-27 要求下载除台湾地区之外的六个数据库、建立相应 Git 分支、先切片存放并写计划，不 push 到远端。

## 2026-12-27 已完成准备

| 库 | 分支（基于 main） | 原始快照 | 切片 | 计划 |
|---|---|---|---|---|
| Canada — CNF 2026 | `feat/ca-cnf` | `sources/CA/cnf_2026/`（5,993 食物；565,409 营养行；173 营养素定义） | `CA-chunk-01..12`（5,993 条） | [2026-12-27-ca-cnf.md](2026-12-27-ca-cnf.md) |
| Sweden — SLV API | `feat/se-slv` | `sources/SE/api/`（2,606 食物；营养/分类 2,606 条 each） | `SE-chunk-01..06`（2,606 条） | [2026-12-27-se-slv.md](2026-12-27-se-slv.md) |
| Norway — Matvaretabellen | `feat/no-mtb` | `sources/NO/api/`（2,121 食物；57 营养素定义） | `NO-chunk-01..05`（2,121 条） | [2026-12-27-no-mtb.md](2026-12-27-no-mtb.md) |
| Denmark — FCDB 6.1 / Frida | `feat/dk-fcdb` | `sources/DK/api/`（1,390 食物；professional 营养快照） | `DK-chunk-01..03`（1,390 条） | [2026-12-27-dk-fcdb.md](2026-12-27-dk-fcdb.md) |
| Finland — Fineli Release 20 | `feat/fi-fineli` | `sources/FI/fineli_rel20/`（4,238 原始食物；有效 4,232 条） | `FI-chunk-01..09`（4,232 条） | [2026-12-27-fi-fineli.md](2026-12-27-fi-fineli.md) |
| Netherlands — NEVO 2025/9.0 | `feat/nl-nevo` | `sources/NL/` 仅元数据快照；**原始数据被 RIVM 网络阻塞，未下载** | 未生成 | [2026-12-27-nl-nevo.md](2026-12-27-nl-nevo.md) |

- 所有已下载库的原始快照校验均在各自 `sources/<SRC>/CHECKSUMS.sha256`（运行 `sha256sum -c` 通过）。
- 切片生成脚本：`scripts/ca/build_chunks.js`、`scripts/se/build_chunks.js`、`scripts/no/build_chunks.js`、`scripts/dk/build_chunks.js`、`scripts/fi/build_chunks.js`；`chunks/out/` 已预留为空目录。
- 所有新分支均只指向 `main` 当前提交，**尚未提交任何内容，也未 push 到远端**；当前 `repo` 仍停留在已有分支 `fix/q2-translation-fixes`，切换每库分支时勿丢失该分支工作。
- 计划文档均位于本地被 `.gitignore` 忽略的 `docs/superpowers/plans/`。

## 阻塞项

- **NL / NEVO**：`www.rivm.nl` / `nevo-online.rivm.nl` 在当前环境不可达（直连超时、代理 TLS 失败；Google Translate 代理无法提交条款表单 POST）。需在可访问 RIVM 的网络中通过官方下载表单取得 NEVO-online 2025/9.0 zip，保存到 `sources/NL/` 后再执行 `2026-12-27-nl-nevo.md` 的任务 0 及后续任务。不得使用非官方镜像替代。
