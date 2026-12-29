# FI — Fineli / Finnish Food Composition Database Release 20（THL）

- 数据集：**Fineli — Finnish Food Composition Database, Release 20.0**（74 个营养素组成分）
- 发布机构：Terveyden ja hyvinvoinnin laitos（THL，Finnish Institute for Health and Welfare）
- 官方数据说明/下载入口：https://fineli.fi/fineli/en/avoin-data
- 本次下载：官方文件链接 `https://fineli.fi/fineli/content/file/49` → `Fineli_Rel20__74_ravintotekij__.zip`（保存为 `Fineli_Rel20_74_ravintotekij.zip`；解压至 `fineli_rel20/`）
- 下载日期：2026-12-27
- 许可：**Creative Commons Attribution 4.0 (CC BY 4.0)**（zip 内 `descript.txt` 说明；THL 开放数据目录 `_avoindata_fineli.json` 标注 `cc-by-4.0`）
- 编码/格式：CSV 为 Latin-1（latin1，非 UTF-8）、分号 `;` 分隔；食物名在源文件中全大写；数值小数点为逗号。
- 署名建议：`Finnish Institute for Health and Welfare (THL), Fineli, Release 20`（并注明修改）。

## 原始快照

- `Fineli_Rel20_74_ravintotekij.zip` / `fineli_rel20/`：`food.csv`、`foodname_FI/SV/EN/TX.csv`、`component.csv`、`component_value.csv`、分类表及 `descript.txt` 等。
- `food.csv`：原始 **4,238 条食物**（其中 6 条调味料/水没有任何 `component_value` 数值，已在切片中排除；有效食物 **4,232 条**）；`component.csv`：**74 个营养素**；`component_value.csv`：307,834 行数值数据（`BESTLOC` 为最佳值；ENERC/FAT/PROT/CHOAVL/CHOCDF 各 4,232 条）。
- 关键营养项：`ENERC`（kJ，能量；kcal 可按 4.184 换算或另核）、`PROT`、`FAT`、`CHOAVL` / `CHOCDF`（碳水）；名称文件含 FI/SV/EN。
- `_avoindata_fineli.json`：芬兰开放数据目录 THL 数据集元数据快照（CC BY 4.0）。

## 翻译切片（已生成，待翻译）

生成脚本：`node scripts/fi/build_chunks.js`

- 规则：`food_id = 246-FINELI-<FOODID>`（ISO `246` + 数据集代码 `FINELI` + `FOODID`）；`source_database` 拟为 `THL (Finland)`；源语言芬兰语（`name_language=fi`），切片保留瑞典语/英语名、科学名（有则填）、类型和食物组英文描述。
- 9 个切片：`chunks/FI-chunk-01..09.csv`，行数 `471 + 471 + 470 × 7 = 4,232`（已排除 6 条无营养数值食物，ID 为 11184/11185/11186/11187/33484/33766）；UTF-8 BOM + CRLF。
- 列：`seq,food_id,source_row,source_id,food_name_fi,food_name_sv,food_name_en,scientific_name,food_type_en,food_group_en,food_name_zh,quality_grade,note`
- 译文三列留空；`chunks/out/` 预留；`chunks/MANIFEST.json`；校验：`CHECKSUMS.sha256`。
