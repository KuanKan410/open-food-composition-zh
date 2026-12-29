# 开放食物成分数据集 · 中文版

本仓库汇总了九个公开来源的食物成分参考数据，并将食物名称与营养素词表统一翻译为简体中文。

- **FIHD v1 四国子集**：取自 *Food Info Harmonized Food Composition Dataset (v1)*
  （DOI: [10.5281/zenodo.21527348](https://doi.org/10.5281/zenodo.21527348)）中的
  USDA（美国）、AUSNUT（澳大利亚）、Ciqual（法国）、CoFID（英国）四个官方数据库子集，
  沿用其统一 schema 与营养素词汇。
- **日本食品標準成分表（八訂）**：文部科学省 2020 年版（八訂）増補 2023 年，本表并按食品番号
  并入氨基酸、脂肪酸、炭水化物等 5 张分表。
- **韩国国家标准食品成分 DB 10.4**：농촌진흥청（RDA）《국가표준식품성분 DB 10.4》，
  收录 131 个营养列（含食盐当量，排除废弃率）。
- **瑞士食品成分数据库（Swiss Food Composition Database 7.1）**：瑞士联邦食品安全与兽医局（Federal Food Safety and Veterinary Office, FSVO）发布的 V 7.1（01.07.2026）英文工作簿（官方入口见 [naehrwertdaten.ch](https://naehrwertdaten.ch/en/)），收录 Generic Foods 1,216 条与 Branded foods 30 条（26 条矿泉水、4 条酒精饮料），共 1,246 条食物、45 个营养列。
- **加拿大营养文件（Canadian Nutrient File 2026）**：加拿大卫生部（Health Canada / Santé Canada）发布的 CNF 2026（`source_database=CNF (Canada)`；官方数据集页见 [open.canada.ca](https://open.canada.ca/data/en/dataset/1b6139bd-ed7e-4043-bc28-ff00e10f3109)），收录 5,993 条食物、565,409 行营养值、172 个 `(nutrient_name, unit)` 组合；Open Government Licence – Canada（OGL-Canada），署名要求见 `CanadianNutrientFile（2026）/LICENSE`。
- **丹麦食品成分数据库（The Danish Food Composition Database 6.1 / Frida）**：丹麦技术大学国家食品研究所（DTU National Food Institute）发布的 FCDB 6.1（2026 年 5 月；官方 API [fcdb.fooddata.dk/api](https://fcdb.fooddata.dk/api)，release 11），收录 1,390 条食物、137,763 行营养值、220 个 `(nutrient_name, unit)` 组合（156 个复用现有 FIHD 词表，64 个 DK 独有：43 confirmed / 21 provisional）；数据文件 CC BY 4.0，文档 © Technical University of Denmark 2026，署名要求见 `DanishFoodCompositionDatabase（6.1）/LICENSE`。

九个来源统一整理为相同的 `foods.csv` + `food_nutrients.csv` 长表 schema（每 100 g 可食部），
并在各库 `translation/` 下提供简体中文翻译、`quality_grade` 质量分级与 `note` 复核注释；
共计 **38,254 条食物名、2,662,882 行营养值**。各库仍保留其原始数据与许可条款，具体来源与署名见
各库 `SOURCE.md`、`LICENSE` 及根目录 `NOTICE`。

> **翻译说明：** 本仓库的食物名与营养素中文翻译主要由 AI（大语言模型）生成，并经过脚本校验与人工抽查复核；翻译仍可能存在不准确或待核定之处，使用前请结合原始数据库及 `SOURCE.md` 核对。

## 翻译状态

| 数据库 | 国家 | 食物数 | 翻译后 | 质量分布 | 状态 |
|---|---|---|---|---|---|
| USDA | 美国 | 13,658 | 13,658 | Q1=89.4% / Q2=10.6% / Q3=0% | ✅ 完成 |
| AUSNUT | 澳大利亚 | 3,735 | 3,735 | Q1=95.1% / Q2=4.9% / Q3=0% | ✅ 完成 |
| Ciqual | 法国 | 3,442 | 3,442 | Q1=67.4% / Q2=32.6% / Q3=0% | ✅ 完成 |
| CoFID | 英国 | 2,886 | 2,886 | Q1=95.3% / Q2=4.7% / Q3=0% | ✅ 完成 |
| 日本食品標準成分表（八訂） | 日本 | 2,538 | 2,538 | Q1=98.5% / Q2=1.5% / Q3=0% | ✅ 完成 |
| 국가표준식품성분표（10.4） | 韩国 | 3,366 | 3,366 | Q1=79.6% / Q2=20.4% / Q3=0% | ✅ 完成 |
| SwissFoodCompositionDatabase（7.1） | 瑞士 | 1,246 | 1,246 | Q1=90.8% / Q2=9.2% / Q3=0% | ✅ 完成 |
| CanadianNutrientFile（2026） | 加拿大 | 5,993 | 5,993 | Q1=91.3% / Q2=8.7% / Q3=0% | ✅ 完成 |
| DanishFoodCompositionDatabase（6.1） | 丹麦 | 1,390 | 1,390 | Q1=91.7% / Q2=8.3% / Q3=0% | ✅ 完成 |

合计已翻译 38,254 条食物名，2,662,882 行营养值。

各库 `foods.csv` 的类别、日期与营养计数说明：

- 日本库：`food_category_id`、`publication_date` 留空；`nutrient_count` 已按 `food_nutrients.csv` 回填（20–151，均值 99.83）。
- 韩国库：`food_category_id`、`publication_date` 留空；`nutrient_count` 已按 `food_nutrients.csv` 回填（6–131，均值 91.44）。
- 瑞士库：`food_category_id` 留空，`publication_date` 为 `2026-07-01`；`nutrient_count` 已按 `food_nutrients.csv` 回填（8–45，均值 43.82）。
- 加拿大库：`food_category_id` 留空，`publication_date` 为 `2026-05-14`（官方 Open Canada 元数据 `date_published`）；`nutrient_count` 已按 `food_nutrients.csv` 回填（14–162，均值 94.34）。
- 丹麦库：`food_category_id`、`publication_date` 留空（API 仅给出 `FCDB v6.1 - May 2026`，无精确日期）；`nutrient_count` 已按 `food_nutrients.csv` 回填（32–171，均值 99.11）。

## 目录结构

```
/
├── README.md              本文件
├── DATA_DICTIONARY.md     字段说明
├── NOTICE                 法律声明与许可汇总
├── dataset_registry.csv   数据集代码/ISO 数字码注册表
├── food_id_map.csv        旧整数 food_id → 新字符串 food_id 映射
├── USDA/
│   ├── LICENSE            Public Domain（美国政府作品）
│   ├── SOURCE.md          来源与署名
│   ├── foods.csv          原始数据
│   ├── food_nutrients.csv 原始数据
│   └── translation/
│       ├── foods_zh.csv   中文翻译（13,658 行）
│       ├── food_nutrients_zh.csv 中文翻译（1,010,670 行）
│       └── Q2_Q3_REVIEW.csv Q2/Q3 复核清单（Q2 1,446 / Q3 0 条）
├── AUSNUT/
│   ├── LICENSE            CC-BY 3.0 AU
│   ├── SOURCE.md
│   ├── foods.csv
│   ├── food_nutrients.csv
│   └── translation/
│       ├── foods_zh.csv   中文翻译（3,735 行）
│       ├── food_nutrients_zh.csv 中文翻译（134,460 行）
│       └── Q2_Q3_REVIEW.csv Q2/Q3 复核清单（Q2 184 / Q3 0 条）
├── Ciqual/
│   ├── LICENSE            Licence Ouverte 2.0
│   ├── SOURCE.md
│   ├── foods.csv
│   ├── food_nutrients.csv
│   └── translation/
│       ├── foods_zh.csv   中文翻译（3,442 行）
│       ├── food_nutrients_zh.csv 中文翻译（103,283 行）
│       └── Q2_Q3_REVIEW.csv Q2/Q3 复核清单（Q2 1,122 / Q3 0 条）
├── CoFID/
│   ├── LICENSE            Open Government Licence v3.0
│   ├── SOURCE.md
│   ├── foods.csv
│   ├── food_nutrients.csv
│   └── translation/
│       ├── foods_zh.csv   中文翻译（2,886 行）
│       ├── food_nutrients_zh.csv 中文翻译（95,549 行）
│       └── Q2_Q3_REVIEW.csv Q2/Q3 复核清单（Q2 136 / Q3 0 条）
├── 日本食品標準成分表（八訂）/
│   ├── LICENSE            政府標準利用規約（第2.0版）
│   ├── SOURCE.md          来源与署名
│   ├── foods.csv          原始数据
│   ├── food_nutrients.csv 原始数据（本表 + 5 张成分表）
│   └── translation/
│       ├── foods_zh.csv   中文翻译（2,538 行）
│       ├── food_nutrients_zh.csv 中文翻译（253,360 行）
│       └── Q2_Q3_REVIEW.csv Q2/Q3 复核清单（Q2 38 / Q3 0 条）
├── 국가표준식품성분표（10.4）/
│   ├── LICENSE            공공누리 제1유형（KOGL Type 1）
│   ├── SOURCE.md          来源与署名
│   ├── foods.csv          原始数据
│   ├── food_nutrients.csv 原始数据（131 个营养列）
│   └── translation/
│       ├── foods_zh.csv   中文翻译（3,366 行）
│       ├── food_nutrients_zh.csv 中文翻译（307,785 行）
│       └── Q2_Q3_REVIEW.csv Q2/Q3 复核清单（Q2 688 / Q3 0 条）
├── SwissFoodCompositionDatabase（7.1）/
│   ├── LICENSE            FSVO terms_by（Open use. Must provide the source）
│   ├── SOURCE.md          来源与署名
│   ├── foods.csv          原始数据（Generic 1,216 + Branded 30）
│   ├── food_nutrients.csv 原始数据（45 个营养列）
│   └── translation/
│       ├── foods_zh.csv   中文翻译（1,246 行）
│       ├── food_nutrients_zh.csv 中文翻译（54,603 行）
│       └── Q2_Q3_REVIEW.csv Q2/Q3 复核清单（Q2 115 / Q3 0 条）
├── CanadianNutrientFile（2026）/
│   ├── LICENSE            Open Government Licence – Canada（OGL-Canada）
│   ├── SOURCE.md          来源与署名
│   ├── foods.csv          原始数据（5,993 条）
│   ├── food_nutrients.csv 原始数据（565,409 行；172 个营养对）
│   └── translation/
│       ├── foods_zh.csv   中文翻译（5,993 行）
│       ├── food_nutrients_zh.csv 中文翻译（565,409 行）
│       └── Q2_Q3_REVIEW.csv Q2/Q3 复核清单（Q2 523 / Q3 0 条）
├── DanishFoodCompositionDatabase（6.1）/
│   ├── LICENSE            CC BY 4.0（数据文件）；文档 © DTU 2026
│   ├── SOURCE.md          来源与署名
│   ├── foods.csv          原始数据（1,390 条）
│   ├── food_nutrients.csv 原始数据（137,763 行；220 个营养对）
│   └── translation/
│       ├── foods_zh.csv   中文翻译（1,390 行）
│       ├── food_nutrients_zh.csv 中文翻译（137,763 行）
│       └── Q2_Q3_REVIEW.csv Q2/Q3 复核清单（Q2 115 / Q3 0 条）
└── GB/                    食品安全国家标准 PDF 参考文档
```

## food_id 规则

`food_id` 为字符串主键，格式为 `<ISO 3166-1 三位数字码>-<数据集代码>-<源内 ID>`：
`840-USDA-<源ID>`、`036-AUSNUT-<源ID>`、`250-CIQUAL-<源ID>`、`826-COFID-<源ID>`、
`392-MEXT-<食品番号>`、`410-RDA-<DB10.4 색인>`；瑞士库为
`756-FSVO-G<ID>`（Generic）/ `756-FSVO-B<ID>`（Branded）；加拿大库为
`124-CNF-<Food_Code>`；丹麦库为 `208-FCDB-<id>`。数据集代码注册表见
`dataset_registry.csv`；旧整数 `food_id` 到新字符串 `food_id` 的迁移映射见
`food_id_map.csv`（仅覆盖原先使用旧整数 ID 的六个库 29,625 行，瑞士、加拿大和丹麦库自创建起即使用字符串 ID，不在此映射中）。

## 翻译方法

整体思路：先锁定术语和格式，再把食物名切块并行翻译（只填 `food_name_zh`、`quality_grade`、`note`），合并后做重名、状态词与短语一致性审计，复核 Q2/Q3，最后通过不变量测试和构建校验。翻译过程不改 `food_id`、英文原名和营养数值等元数据。能确定规范中文名的记 Q1；需保留原文、音译、描述性译名、品牌或存疑的记 Q2 并附 `note`；无法确定的记 Q3。

营养素按源表词表统一映射到 FIHD 的名称和单位，单位换算、缺失值和异常值处理在映射表与构建脚本中显式记录。各库的术语、解析细节、Q2/Q3 复核和已知限制见对应 `SOURCE.md`、`LICENSE` 及本地 `translation/audit/qa_report.md`。

## Q2 / Q3 复核清单

每个库的 `translation/Q2_Q3_REVIEW.csv` 列出该库所有 `Q2` 与 `Q3` 级别的食物名条目，字段为：
`food_id, source_database, name_language, food_name_original, food_name_zh, quality_grade, note`
（现行翻译 = `food_name_zh`，原名 = `food_name_original`，注释 = `note`；UTF-8 BOM + CRLF）。
当前所有库的 Q3 均为 0，因此清单实际只包含 Q2 条目；Q2 合计 4,367 条。
2026-12-20 完成首轮 Q2 复评：对 USDA、Ciqual、CoFID、AUSNUT、RDA 共 574 条按术语组核证规范中文名后升为 Q1（分别为 329、152、57、33、3 条），其余 Q2 条目仍待逐条复核；各库明细见本地 `translation/audit/Q2_PROMOTIONS_2026-12-20.csv`。

| 数据库 | Q1 | Q2 | Q3 | 清单文件 |
|---|---:|---:|---:|---|
| USDA | 12,212 | 1,446 | 0 | [USDA/translation/Q2_Q3_REVIEW.csv](USDA/translation/Q2_Q3_REVIEW.csv) |
| AUSNUT | 3,551 | 184 | 0 | [AUSNUT/translation/Q2_Q3_REVIEW.csv](AUSNUT/translation/Q2_Q3_REVIEW.csv) |
| Ciqual | 2,320 | 1,122 | 0 | [Ciqual/translation/Q2_Q3_REVIEW.csv](Ciqual/translation/Q2_Q3_REVIEW.csv) |
| CoFID | 2,750 | 136 | 0 | [CoFID/translation/Q2_Q3_REVIEW.csv](CoFID/translation/Q2_Q3_REVIEW.csv) |
| 日本食品標準成分表（八訂） | 2,500 | 38 | 0 | [日本食品標準成分表（八訂）/translation/Q2_Q3_REVIEW.csv](<日本食品標準成分表（八訂）/translation/Q2_Q3_REVIEW.csv>) |
| 국가표준식품성분표（10.4） | 2,678 | 688 | 0 | [국가표준식품성분표（10.4）/translation/Q2_Q3_REVIEW.csv](<국가표준식품성분표（10.4）/translation/Q2_Q3_REVIEW.csv>) |
| SwissFoodCompositionDatabase（7.1） | 1,131 | 115 | 0 | [SwissFoodCompositionDatabase（7.1）/translation/Q2_Q3_REVIEW.csv](<SwissFoodCompositionDatabase（7.1）/translation/Q2_Q3_REVIEW.csv>) |
| CanadianNutrientFile（2026） | 5,470 | 523 | 0 | [CanadianNutrientFile（2026）/translation/Q2_Q3_REVIEW.csv](<CanadianNutrientFile（2026）/translation/Q2_Q3_REVIEW.csv>) |
| DanishFoodCompositionDatabase（6.1） | 1,275 | 115 | 0 | [DanishFoodCompositionDatabase（6.1）/translation/Q2_Q3_REVIEW.csv](<DanishFoodCompositionDatabase（6.1）/translation/Q2_Q3_REVIEW.csv>) |
| **合计** | **33,887** | **4,367** | **0** | — |

## 许可与分发

本仓库的编译成果（schema、营养素映射、中文翻译）以 **CC-BY 4.0** 许可发布。

各源数据受各自原始许可约束，分发时必须满足：

| 源库 | 许可 | 署名要求 |
|---|---|---|
| USDA | 公有领域 | 无需（但建议标注） |
| AUSNUT | CC-BY 3.0 AU | **必须**：FSANZ, AUSNUT 2011-13 |
| Ciqual | Licence Ouverte 2.0 | **必须**：ANSES, Ciqual + 版本日期 |
| CoFID | Open Government Licence v3.0 | **必须**：OGL v3.0 声明 |
| 日本食品標準成分表（八訂） | 政府標準利用規約（第2.0版，CC BY 4.0 兼容） | **必须**：文部科学省「日本食品標準成分表2020年版（八訂）増補2023年」 |
| 국가표준식품성분표（10.4） | 공공누리 제1유형（KOGL Type 1，출처표시） | **必须**：농촌진흥청, 2026. 국가표준식품성분 DB 10.4. https://koreanfood.rda.go.kr |
| SwissFoodCompositionDatabase（7.1） | terms_by（Open use. Must provide the source，须注明来源） | **必须**：Swiss Food Composition Database, Federal Food Safety and Veterinary Office (FSVO), naehrwertdaten.ch, Version 7.1 (01.07.2026) |
| CanadianNutrientFile（2026） | Open Government Licence – Canada（OGL-Canada） | **必须**：Health Canada, Canadian Nutrient File 2026. Contains information licensed under the Open Government Licence – Canada. |
| DanishFoodCompositionDatabase（6.1） | 数据文件 CC BY 4.0；文档文件 © Technical University of Denmark 2026 | **必须**：Marija Langwagen, Jette Jakobsen and Anders Poulsen: The Danish Food Composition Database, version 6.1, May 2026, National Food Institute, Technical University of Denmark. https://doi.org/10.11583/DTU.32312844 |

完整法律文本见各库 `LICENSE` 文件，汇总见 `NOTICE` 文件（已含日本 MEXT、韩国 RDA、瑞士 FSVO、加拿大 Health Canada、丹麦 DTU 章节）。

分发时请保留：
1. 各库 `LICENSE` 和 `SOURCE.md` 文件
2. `NOTICE` 文件中的署名声明
3. 数据文件中的来源标注

## 后续工作

1. Ciqual 4 项待裁决：Q2 分级口径、营养素命名体系、Nectar 译法、巧克力/焦糖语境。
2. 四库合并时统一澳式 vs 美式术语碰撞（Biscuit→饼干 vs 比司吉、Potato chips→薯条 vs 薯片）。
3. JP 独有营养素词汇（52 个，其中 30 个 provisional）待上游词汇统一确认；详见 `日本食品標準成分表（八訂）/SOURCE.md`。
4. KR 独有营养素词汇（10 个，其中 5 个 provisional）待上游词汇统一确认；详见 `국가표준식품성분표（10.4）/SOURCE.md`。
5. 瑞士独有营养素词汇 2 个：`Chloride||MG`（confirmed）、`Vitamin A, RE||UG`（provisional）待上游词汇统一确认；详见 `SwissFoodCompositionDatabase（7.1）/SOURCE.md`。
6. 加拿大独有营养素词汇 22 个：3 个 confirmed（`25-hydroxyergocalciferol||UG`、`Aspartame||MG`、`Fructans (inulin)||G`）、19 个 provisional（脂肪酸位置/几何异构体）；待上游词汇统一确认，详见 `CanadianNutrientFile（2026）/SOURCE.md`。
7. 丹麦独有营养素词汇 64 个：43 个 confirmed（元素、化学/营养素标准名、甲萘醌与糖醇等）、21 个 provisional（标签派生能量/蛋白质/碳水化合物、聚合项与脂肪酸位置异构体）；待上游词汇统一确认，详见 `DanishFoodCompositionDatabase（6.1）/SOURCE.md`。
