# DK — Danish Food Composition Database 6.1 / Frida（DTU）

- 数据集：**The Danish Food Composition Database, version 6.1 (May 2026)**，Frida
- 发布机构：DTU National Food Institute（DTU Fødevareinstituttet）
- DOI/原始数据集：https://doi.org/10.11583/DTU.32312844
- 官方 API：https://fcdb.fooddata.dk/api （release 11；`releaseName=FCDB v6.1 - May 2026`）
- 下载日期：2026-12-27
- 许可：**数据文件 CC BY 4.0**；文档文件 © Technical University of Denmark 2026（Datacite 元数据 `_datacite_doi.json`）。建议引用：`Marija Langwagen, Jette Jakobsen and Anders Poulsen: The Danish Food Composition Database, version 6.1, May 2026, National Food Institute, Technical University of Denmark. https://doi.org/10.11583/DTU.32312844`
- 说明：DOI 的 Figshare/DTU 下载页在本环境返回 403，因此本次直接保存 Frida 官方 API release 11 的完整 JSON 快照；数据版本与 DOI 6.1 (May 2026) 一致。未保存原始 XLSX/ODS 和版权保留的说明 PDF（如后续可访问 DOI 页面，建议补存原始 XLSX/ODS 并核对）。

## 原始快照

`api/` 目录：

- `foods.json`：1,390 条食物（丹麦语/英语名称、同义词）
- `foodGroups.json`：141 条组层级记录（含零售/工业等层级）
- `foodDetails.jsonl.gz`：1,390 条食物详情（组名、同义词、LanguaL、taxonomy 等）
- `foodParameter.professional.jsonl.gz`：1,390 条营养详情（professional 视图；每食物最多 114 个营养素参数，含能量 kcal/kJ、蛋白质、脂肪、碳水等）
- `_datacite_doi.json`、`_frida_home.html`

## 翻译切片（已生成，待翻译）

生成脚本：`node scripts/dk/build_chunks.js`

- 规则：`food_id = 208-FCDB-<id>`（ISO `208` + 数据集代码 `FCDB` + API `id`）；`source_database` 拟为 `FCDB (Denmark)`；源语言丹麦语（`name_language=da`），切片保留英文名、同义词、组名与科学名。
- 3 个切片：`chunks/DK-chunk-01..03.csv`，行数 `464 + 463 + 463 = 1,390`；UTF-8 BOM + CRLF。
- 列：`seq,food_id,source_row,source_id,food_name_da,food_name_en,danish_synonyms,english_synonyms,food_group_en,parent_food_group_en,scientific_name,food_name_zh,quality_grade,note`
- 译文三列留空；`chunks/out/` 预留；`chunks/MANIFEST.json`；校验：`CHECKSUMS.sha256`。
