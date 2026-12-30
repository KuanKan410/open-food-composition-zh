# DK-chunk-01 本地 Hy-MT2 试点报告（2026-12-30）

## 范围
- 输入：`sources/DK/chunks/DK-chunk-01.csv`（464 条，seq 1–464）
- 模型输入：`food_name_en`（英文名覆盖率 100%；Hy-MT2 官方语言不含丹麦语，直接译丹麦语严重误译）
- 草稿：`sources/DK/translation/mt_drafts/DK-chunk-01.{requests.jsonl,drafts.jsonl,draft.csv,stats.json}`
- 校订输出：`sources/DK/chunks/out/DK-chunk-01.csv`

## 模型草稿阶段
- 加载 4.06 s；464 条共 61.57 s（0.133 s/条，含加载）。
- 覆盖率 464/464（100%）；草稿空译文 0。
- 原始草稿问题：
  - 锁定状态词违规 165/464（35.6%，主要是 `raw` 被译成「生食/生品/生料」）；
  - 草稿重名 9 组（如 208-FCDB-32/238 都译「萝卜，生的」、208-FCDB-18/359/398 都译「胡萝卜，生食」）；
  - 枚举逗号「、」66 条；
  - 语义误译示例：Turkey→土耳其、Squash→壁球、Currant→葡萄干、Pepper, sweet→辣椒/甜美、Cod fillet→鱼片/鱼丝、Burbot→河鱼、Gizzard, chicken→鸡胗/鸡肉。

## Agent 校订阶段
- 单 Agent 处理 464 条，耗时约 21 分 24 秒（439,797 tokens，46 次工具调用）。
- 输出结构：464 行，保护列（前 11 列）逐字符一致，UTF-8 BOM + CRLF，空译文 0。
- 质量分布：Q1=429、Q2=35、Q3=0；Q2 全部有单行中文 note；块内重名 0。
- 术语/格式：锁定状态词违规 0、半角 `,()` 0、枚举逗号 0；21/21 锁定示例逐字符一致。
- 与草稿差异：改写 420/464（90.5%），保留 44 条；改写包括术语（raw→生的）、语义纠错、标点与格式规范化。

## 结论
- **试点通过**：本地模型可作为批量初稿生成器，但草稿不能直接入库；Q1/Q2/Q3、note、语义、术语、重名必须由 Agent 逐条校订。
- **成本提示**：模型耗时很短（约 1 分钟/464 条），但 Agent 校订仍需约 20 分钟/464 条且 90.5% 行被改写；因此主要收益是减少从零起草，不是替换 Agent。
- 需后续统一/复核的术语：丹麦奶酪专名保留原文记 Q2（Havarti/Danbo/Esrom 等）；`average values` 统一译「平均值」；`Spidskål` 按英文/学名译尖头卷心菜（非抱子甘蓝）；`Skinke, kogt, konserves`、`Sveske, rå` 等丹麦语与英文列不一致条目已按原文/属性判断并在 note 说明。
