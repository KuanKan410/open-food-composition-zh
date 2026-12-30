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

## 本地翻译模型接入（2026-12-30 试点通过）

- 本机部署 `Hy-MT2-1.8B`（`F:/Models/Hy-MT2-1.8B`，Apache-2.0）；用法与批量工具见 `scripts/local_mt/README.md`，运行工具：`prepare_requests.js`、`hy_mt2_batch.py`、`apply_drafts.js`。
- 模型是纯文本翻译器，不输出 Q1/Q2/Q3/note，且北欧语言（da/fi/nb/sv）不在官方支持语言列表内；DK/FI/NO/SE 必须以 `food_name_en` 作为模型输入（四库英文名覆盖率均为 100%），再由 Agent 对照本地语言原文逐条校订并定级。
- **DK-chunk-01 试点（464 条）**：模型耗时 61.57 s、覆盖 100%；原始草稿术语违规 35.6%、重名 9 组；Agent 校订后 Q1=429/Q2=35/Q3=0，0 术语违规/0 重名/0 半角标点，但 420/464（90.5%）行被改写。结论：模型只能作为初稿生成器，不能直接合并；计划已改为「先生成草稿 → Agent 逐条校订 → 原校验」。
- 丹麦、芬兰、挪威、瑞典计划已更新任务 2 与本地模型章节；NL 计划补充了取得数据后的本地模型说明（官方支持荷兰语，但同样需校订）。
- **DK 远端完成**：`origin/feat/dk-fcdb` 已有完整 DK 提交（`8b5d5f6..df8aeb5`，待合并 `main`），后续无需再分派 DK 任务；本次 DK 试点用于验证本地方案，其余 FI/NO/SE/NL 仍待执行。
- **本地模型辅助审计流程（任务 3.5）**：合并后先跑结构/术语/Q2 确定性测试；再用 `scripts/local_mt/prepare_audit.js` 生成正向（en→zh）与回译（zh→en）请求，`hy_mt2_batch.py` 批量推理，`score_audit.js` 输出 `audit-candidates.csv`；Agent 复核全部 high 与抽样 medium/Q2，对照本地语言/英文/组名/学名写入 `AUDIT_REVIEW.csv`，确认后才回写 chunks/out 并重新 merge/build/verify。模型只做疑点排序，不能自动判定错译，也不检查 Q1/Q2/note/许可/营养数据。
- 已推送 `handoff/next-datasets` 分支作为远端开工包（计划、切片、说明、工具；不含原始大快照）；完成后的分支 push 策略由负责人决定。

## 阻塞项

- **NL / NEVO**：`www.rivm.nl` / `nevo-online.rivm.nl` 在当前环境不可达（直连超时、代理 TLS 失败；Google Translate 代理无法提交条款表单 POST）。需在可访问 RIVM 的网络中通过官方下载表单取得 NEVO-online 2025/9.0 zip，保存到 `sources/NL/` 后再执行 `2026-12-27-nl-nevo.md` 的任务 0 及后续任务。不得使用非官方镜像替代。
