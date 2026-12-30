# 本地 Hy-MT2-1.8B 批量翻译工具

本地模型位置与用法见 `F:/Models/README.md`。模型为 `Hy-MT2-1.8B`（Apache-2.0，离线），入口为 `F:/Models/Hy-MT2-1.8B/translate.cmd`；推理使用 `F:/pdinfra/.venv-cuda/Scripts/python.exe`。**模型只负责产出中文草稿，不是最终译文**：术语、数字、标点、Q1/Q2/Q3、note、跨行重名必须由 Agent 复核。

## 约束（重要）

- 官方支持语言不包含丹麦语、芬兰语、挪威语、瑞典语；这些库必须以切片中的 `food_name_en` 作为模型输入，丹麦语/芬兰语/挪威语/瑞典语原名、同义词、组名、学名用于 Agent 校订。
- 荷兰语 `nl` 在官方语言列表内；NEVO 数据取得后优先用英文列（若存在），否则可用荷兰语列，结果同样必须校订。
- 模型加载占约 3.4 GiB 显存；同一台机器上**一次只运行一个批量进程**，不要多个 Agent 并发调用 `translate.cmd`（逐条调用每次都要 4–5 秒加载）。
- 单次批量脚本加载模型一次；本机实测 DK-chunk-01 464 条约 61.6 秒（含加载 4 秒，约 0.13 秒/条）。
- 只生成草稿文件到 `sources/<库>/translation/mt_drafts/`；不要直接写入 `chunks/out/` 或仓库。

## 三步流程

```bash
# 1) 切片 -> 请求 JSONL（只取指定源列；北欧库用 food_name_en）
node scripts/local_mt/prepare_requests.js \
  sources/DK/chunks/DK-chunk-01.csv food_name_en \
  sources/DK/translation/mt_drafts/DK-chunk-01.requests.jsonl

# 2) 本地模型批量翻译（单进程、贪心解码、可断点续跑）
F:/pdinfra/.venv-cuda/Scripts/python.exe scripts/local_mt/hy_mt2_batch.py \
  --input sources/DK/translation/mt_drafts/DK-chunk-01.requests.jsonl \
  --output sources/DK/translation/mt_drafts/DK-chunk-01.drafts.jsonl \
  --resume

# 3) 生成校订草稿 CSV + 质量统计（保护列不变，grade/note 仍留空）
node scripts/local_mt/apply_drafts.js \
  sources/DK/chunks/DK-chunk-01.csv \
  sources/DK/translation/mt_drafts/DK-chunk-01.drafts.jsonl \
  sources/DK/translation/mt_drafts/DK-chunk-01.draft.csv \
  sources/DK/translation/mt_drafts/DK-chunk-01.stats.json
```

`hy_mt2_batch.py` 还支持 `--limit N`（先跑前 N 条）、`--model-dir`、`--quiet`；输入每行 `{"seq","food_id","source_text"}`，输出每行保留 `seq`/`food_id` 并附 `draft_zh`（失败时 `error`）。`--resume` 会跳过输出文件中已存在的 `seq`。

## 试点结果（DK-chunk-01，464 条；2026-12-30 通过）

- **模型草稿阶段**：覆盖 464/464（100%）；加载 4.06 s，总计 61.57 s（0.133 s/条）。
- **原始草稿问题**：锁定状态词不合规 165/464（35.6%，主要是 `raw` 译成「生食/生品」）；草稿重名 9 组；使用 `、` 的条目 66；语义误译需校订（如 `Turkey`→土耳其、`Squash`→壁球、`Currant`→葡萄干、`Pepper, sweet`→辣椒甜美）。
- **Agent 校订结果**（耗时约 21 分 24 秒，439,797 tokens）：输出 `sources/DK/chunks/out/DK-chunk-01.csv` 结构有效；Q1=429 / Q2=35 / Q3=0；保护列 0 改动、空译文 0、块内重名 0、锁定术语违规 0、半角标点 0、枚举逗号 0；21/21 锁定示例逐字符符合；420/464 行草稿被改写（90.5%，含术语/语义/标点规范化），44 行直接保留（说明“逐条校订”是必需的，不能把模型草稿当最终译文）。
- **结论**：本地方案**通过试点**，定位为“模型批量初稿 + Agent 逐条校订”；适合减少 Agent 从零翻译的工作，但 Q1/Q2/Q3、note、术语和重名仍由 Agent 决定，不能直接合并草稿。
- 详细统计见 `sources/DK/translation/mt_drafts/DK-chunk-01.stats.json`（本地不提交）。
