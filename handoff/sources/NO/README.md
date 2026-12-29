# NO — Matvaretabellen / Norwegian Food Composition Table（API）

- 数据集：**Matvaretabellen (Norwegian Food Composition Table) 2026**
- 发布机构：Mattilsynet（Norwegian Food Safety Authority）
- 官方页面：https://www.matvaretabellen.no/
- API 文档：https://www.matvaretabellen.no/api/
- 下载日期：2026-12-27
- 许可：**Creative Commons Attribution 4.0 (CC BY 4.0)**；署名要求：`Matvaretabellen 2026. Mattilsynet.`（`_api.html` 快照）

## 原始快照

`api/` 目录：

- `foods.en.json` / `foods.nb.json`：**2,121 条食物**（`foodId` 如 `06.178`；含 `foodName`、`energy` kJ、`calories` kcal、`constituents` 营养值等）
- `nutrients.en.json` / `nutrients.nb.json`：57 个营养素定义（含 Protein、Fat、Carbohydrate；能量在食物记录中）
- `food-groups.en.json` / `food-groups.nb.json`：94 个食物组（扁平组表）
- `sources.en.json` / `sources.nb.json`、`langual.en.json` / `langual.nb.json`
- `_home.html`、`_api.html`：官方页面并含 CC BY 4.0 说明

已核对：全部 2,121 条食物的 `energy`、`calories`、`Protein`、`Fett`、`Karbo` 均存在。

## 翻译切片（已生成，待翻译）

生成脚本：`node scripts/no/build_chunks.js`

- 规则：`food_id = 578-MTB-<foodId>`（ISO `578` + 数据集代码 `MTB` + API `foodId`）；`source_database` 拟为 `MTB (Norway)`；源语言挪威语（Bokmål，`name_language=nb`），切片保留英文名与组名。
- 5 个切片：`chunks/NO-chunk-01..05.csv`，行数 `425 + 424 × 4 = 2,121`；UTF-8 BOM + CRLF。
- 列：`seq,food_id,source_row,source_id,food_name_nb,food_name_en,latin_name,food_group_id,food_group_nb,food_group_en,food_name_zh,quality_grade,note`
- 译文三列留空；`chunks/out/` 预留；`chunks/MANIFEST.json`；校验：`CHECKSUMS.sha256`。
