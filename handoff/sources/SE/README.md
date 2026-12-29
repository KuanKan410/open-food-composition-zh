# SE — Swedish Food Composition Database（Livsmedelsverket API）

- 数据集：**Swedish Food Composition Database / Livsmedelsdatabasen**
- 发布机构：瑞典食品局 Livsmedelsverket（Swedish Food Agency）
- 官方页面：https://www.livsmedelsverket.se/en/about-us/open-data/food-composition-data/
- API 文档：https://dataportal.livsmedelsverket.se/livsmedel/swagger/index.html
- API base：`https://dataportal.livsmedelsverket.se/livsmedel/api/v1`
- 下载日期：2026-12-27；API `api-info`：`LivsmedelData.API 1.0.0`（2024-03-18）
- 许可：**Creative Commons Attribution 4.0 (CC BY 4.0)**；允许使用、分发、改编，必须注明 Swedish Food Agency (Livsmedelsverket) 为来源（`_open_data.html` 快照）。

## 原始快照

`api/` 目录：

- `api-info.json`、`swagger.json`
- `livsmedel.sv.json` / `livsmedel.en.json`：2,606 条食物的瑞典语/英语列表（`nummer` 为 ID）
- `naringsvarden.sv.jsonl.gz` / `naringsvarden.en.jsonl.gz`：逐食物营养值（每行 `{nummer,data}`，各 2,606 条；含能量 kcal/kJ、蛋白质、脂肪、碳水及 50+ 营养素）
- `klassificeringar.en.jsonl.gz`：逐食物英文分类（LanguaL、FoodEx2、Main group；2,606 条）
- `_open_data.html`：官方开放数据页快照

## 翻译切片（已生成，待翻译）

生成脚本：`node scripts/se/build_chunks.js`

- 规则：`food_id = 752-SLV-<nummer>`（ISO `752` + 数据集代码 `SLV` + API `nummer`）；`source_database` 拟为 `SLV (Sweden)`；主要源语言瑞典语（`name_language=sv`），切片同时保留英文名和 Main group。
- 6 个切片：`chunks/SE-chunk-01..06.csv`，行数 `435 + 435 + 434 × 4 = 2,606`；UTF-8 BOM + CRLF。
- 列：`seq,food_id,source_row,source_id,food_name_sv,food_name_en,scientific_name,food_type_sv,food_type_en,main_group,food_name_zh,quality_grade,note`
- 译文三列留空；`chunks/out/` 预留；`chunks/MANIFEST.json`；校验：`CHECKSUMS.sha256`。
