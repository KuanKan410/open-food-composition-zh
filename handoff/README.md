# 未翻译数据集开工包（DK / FI / NO / SE / NL）

本分支 **`handoff/next-datasets`** 只用于把待翻译数据集的计划、切片和说明交给远端电脑/Agent；不包含最终数据，也不要把 `handoff/` 合并进各数据集分支。完成工作后请切换到对应 `feat/*` 分支提交。

## 包含内容

- `docs/plans/`：六个新库的总索引与逐库计划（CA 已完工作为参考实现保留；DK/FI/NO/SE/NL 待执行）。
- `sources/TRANSLATION_HANDOFF.md`：通用翻译规则、Q1/Q2/Q3 口径、示例与交接说明。
- `sources/DK/`、`sources/FI/`、`sources/NO/`、`sources/SE/`：源数据 README、已生成的翻译切片 `chunks/*.csv` 与 `MANIFEST.json`。
- `sources/NL/`：NEVO 说明与官方元数据快照；目前原始数据受 RIVM 下载阻塞，**尚未生成切片**，需先从任务 0 恢复下载。
- `scripts/`：现有项目脚本（不含 `scripts/jp/baseline/`），包括本地 Hy-MT2 批量翻译工具 `scripts/local_mt/`；可直接用于翻译合并、导出、构建参考和校验。
- `reference/CA_TERMINOLOGY.md`：已完成的 CA 术语表，作为编写新库 `TERMINOLOGY.md` 的体例参考。
- `reference/DK_LOCAL_MT_PILOT.md`：DK-chunk-01 本地 Hy-MT2 试点报告。
- `CHECKSUMS.sha256`：本目录所有文件的 SHA-256（不含该清单自身）。

**未包含**：原始数据快照（如 `sources/DK/api/`、`sources/FI/fineli_rel20/`、`sources/NO/api/`、`sources/SE/api/`、NL zip）、`scripts/jp/baseline/`、`repo-ref/` 和 GB skill。翻译阶段（任务 1–3）只需要切片即可开始；数据构建/verify（任务 4 及以后）需要按各库 `README.md` 的官方地址下载原始快照，或从主工作区复制。

## 分支状态

已同步到 `origin`，均基于最新 `main`；一轮工作开始前可先 `git fetch origin`。

| 数据集 | 远端分支 | 食物数 | 切片 | 入口计划 |
|---|---|---:|---|---|
| Denmark — FCDB 6.1 / Frida | `origin/feat/dk-fcdb` | 1,390 | `DK-chunk-01..03`（3 块） | `docs/plans/2026-12-27-dk-fcdb.md` |
| Finland — Fineli Release 20 | `origin/feat/fi-fineli` | 4,232 | `FI-chunk-01..09`（9 块） | `docs/plans/2026-12-27-fi-fineli.md` |
| Norway — Matvaretabellen 2026 | `origin/feat/no-mtb` | 2,121 | `NO-chunk-01..05`（5 块） | `docs/plans/2026-12-27-no-mtb.md` |
| Sweden — Livsmedelsdatabasen | `origin/feat/se-slv` | 2,606 | `SE-chunk-01..06`（6 块） | `docs/plans/2026-12-27-se-slv.md` |
| Netherlands — NEVO 2025/9.0 | `origin/feat/nl-nevo` | 待下载 | 未生成（RIVM 网络阻塞） | `docs/plans/2026-12-27-nl-nevo.md`（从任务 0 开始） |

**状态更新（2026-12-30）**：`origin/feat/dk-fcdb` 已有完整 DK 提交（`8b5d5f6..df8aeb5`，尚未合并 `main`），不再需要分派 DK 翻译；本包中的 DK 资料保留作参考与试点证据。约 21 分钟校订试点见 `reference/DK_LOCAL_MT_PILOT.md`；其余 FI/NO/SE/NL 仍待执行，计划已改为本地模型草稿 + Agent 校订。

说明：原计划中写的“不 push”是最初本地执行约束；本次 handoff 只负责发资料，完成后是否 push 由主会话/负责人另行指定。CA 已完成（`main` 中 `CanadianNutrientFile（2026）/`），`2026-12-27-ca-cnf.md` 可供实现参考。

## 远端电脑开工步骤

假设把仓库克隆到 `~/food-db/repo`，工作区根目录为 `~/food-db`（与计划中的 `d:/aichat/食品数据库` 布局一致：`repo/`、`sources/`、`scripts/`、`docs/` 同级）：

```bash
git clone -b handoff/next-datasets https://github.com/KuanKan410/open-food-composition-zh.git ~/food-db/repo
cd ~/food-db/repo

# 1. 先校验开工包完整性
(cd handoff && sha256sum -c CHECKSUMS.sha256)

# 2. 把资料复制到工作区根目录（以后切换分支不会丢）
mkdir -p ../docs/superpowers/plans ../sources ../scripts
cp handoff/docs/plans/*.md ../docs/superpowers/plans/
cp -r handoff/sources/. ../sources/
cp -r handoff/scripts/. ../scripts/
cp handoff/reference/CA_TERMINOLOGY.md ../sources/CA_TERMINOLOGY.md   # 可选参考

# 3. 切到目标任务分支（自动跟踪 origin 分支）
git switch feat/dk-fcdb        # 或 feat/fi-fineli / feat/no-mtb / feat/se-slv / feat/nl-nevo
# 若本地未自动建跟踪分支：
git fetch origin feat/dk-fcdb
git switch -c feat/dk-fcdb origin/feat/dk-fcdb

# 4. 为翻译输出准备目录
mkdir -p ../sources/DK/chunks/out
```

之后按 `../docs/superpowers/plans/2026-12-27-<src>-<name>.md` 从任务 1 开始（NL 从任务 0 开始）；`repo` 目录内保留原有数据分支内容，提交只应包含该库数据与文档。需要原始数据时，按 `../sources/<SRC>/README.md` 的官方地址下载并校验，不要把原始大文件直接提交到数据分支（`sources/` 本来就不入库）。

## 本地翻译模型（2026-12-30 试点）

- 本机模型：`F:/Models/Hy-MT2-1.8B`（Apache-2.0，离线），工具：`scripts/local_mt/`（说明见 `scripts/local_mt/README.md`）。
- 官方支持语言不含丹麦语/芬兰语/挪威语/瑞典语，因此 DK/FI/NO/SE **必须以切片的 `food_name_en` 作为模型输入**（四库英文名覆盖率 100%）；本地语言原名、同义词、组名、学名仍用于 Agent 校订。
- 流程：`prepare_requests.js` → `hy_mt2_batch.py`（单 GPU 进程，勿并发加载）→ `apply_drafts.js` 生成草稿与统计 → Agent 按各库 `TERMINOLOGY.md` 逐条校订并决定 Q1/Q2/Q3/note → 原有输出/合并/verify 测试。**模型草稿绝不能直接合并。**
- DK-chunk-01 试点（464 条）：模型 61.6 s、覆盖 100%；原始草稿术语违规 35.6%、重名 9 组；Agent 校订后 Q1=429/Q2=35/Q3=0、0 术语违规/0 重名、420/464（90.5%）行被改写；单 Agent 校订约 21 分钟（439,797 tokens）。计划已按此重写任务 2。
- 模型只存在于本机 `F:`；远端电脑不能直接加载。远端 Agent 需要本机先批量生成草稿（由本机把 `mt_drafts` 提交/同步到对应分支），或后续新增内网 HTTP 服务；当前推荐本机跑批、Agent 校订。

### 本地模型辅助审计（合并后，任务 3.5）

计划中每个待翻译库在合并后都有任务 3.5：先跑确定性测试，再用 `scripts/local_mt/prepare_audit.js` 生成正向(en→zh)/回译(zh→en)请求，`hy_mt2_batch.py` 批量推理，`score_audit.js` 输出 `audit-candidates.csv`；Agent 复核全部 high + 抽样 medium + Q2/Q3，对照本地语言/英文/组名/学名写入 `AUDIT_REVIEW.csv`。模型分数只用于排序，**不能自动判错或改数据**，也不检查 Q1/Q2/note/许可/营养数值；确认后才回写 chunks/out 并重新 merge/build/verify。用法见 `scripts/local_mt/README.md`。

## 各库切片速查

| 库 | `food_id` 规则 | 主翻译列 | 切片行数 |
|---|---|---|---|
| DK | `208-FCDB-<id>` | `food_name_da` | 464 + 463 + 463 = 1,390 |
| FI | `246-FINELI-<FOODID>` | `food_name_fi` | 471 + 471 + 470×7 = 4,232 |
| NO | `578-MTB-<foodId>` | `food_name_nb` | 425 + 424×4 = 2,121 |
| SE | `752-SLV-<nummer>` | `food_name_sv` | 435 + 435 + 434×4 = 2,606 |
| NL | `528-NEVO-<源内编号>`（待下载后核对） | 待核对（荷兰语） | 未生成 |

切片均来自对应本地快照且已核对行数、`food_id` 唯一；三个译文列留空，详细列结构见各库 `README.md` / 计划。多会话翻译时，一个会话只负责一个切片，只写 `chunks/out/<SRC>-chunk-NN.csv` 的三个译文列，不要改保护列或输入文件。
