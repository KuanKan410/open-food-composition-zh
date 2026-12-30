# JP / KR / CH 食物名中文化 — 切片交接文档

**用途**：把 JP（2,538 条）、KR（3,366 条）和 CH（1,246 条）食物名的中文翻译拆成并行切片，由**多个新对话各处理一个切片文件**。
**任务边界**：本阶段**只翻译食物名并填写质量分级**。营养素列的解析、FIHD 词汇对齐、`foods.csv` / `food_nutrients.csv` 生成不在本切片任务内（后续统一脚本处理）。

## 1. 切片与文件

切片由 `scripts/build_food_chunks.js` 从原始 XLSX 生成，重新生成只需运行它（会重建 `sources/JP/chunks/`、`sources/KR/chunks/` 并清空/覆盖旧 CSV）。

- 输入切片：`sources/<JP|KR>/chunks/<SRC>-chunk-NN.csv`（UTF-8 带 BOM，CRLF）
- 输出位置：`sources/<JP|KR>/chunks/out/<SRC>-chunk-NN.csv`（同名复制后填写；**不要改输入文件**）
- 清单：`sources/JP/chunks/MANIFEST.json`、`sources/KR/chunks/MANIFEST.json`（和 `sources/CHUNKS_MANIFEST.json`）

### JP（MEXT，2538 条 → 6 块，每块 423 条）

| 切片 | 行数 | seq 范围 | food_id 范围 | 首条 | 末条 |
| --- | ---: | --- | --- | --- | --- |
| JP-chunk-01 | 423 | 1–423 | 392-MEXT-1001–392-MEXT-5001 | アマランサス　玄穀 | アーモンド　乾 |
| JP-chunk-02 | 423 | 424–846 | 392-MEXT-5002–392-MEXT-6299 | アーモンド　フライ　味付け | ようさい　茎葉　ゆで |
| JP-chunk-03 | 423 | 847–1269 | 392-MEXT-6300–392-MEXT-10077 | よめな　葉　生 | ＜魚類＞　おこぜ　生 |
| JP-chunk-04 | 423 | 1270–1692 | 392-MEXT-10078–392-MEXT-11033 | ＜魚類＞　おひょう　生 | ＜畜肉類＞　うし　［乳用肥育牛肉］　かた　脂身　生 |
| JP-chunk-05 | 423 | 1693–2115 | 392-MEXT-11034–392-MEXT-15153 | ＜畜肉類＞　うし　［乳用肥育牛肉］　かたロース　脂身つき　生 | ＜和生菓子・和半生菓子類＞　桜もち　関西風　つぶしあん入り |
| JP-chunk-06 | 423 | 2116–2538 | 392-MEXT-15021–392-MEXT-18039 | ＜和生菓子・和半生菓子類＞　桜もち　関東風　こしあん入り | 韓国料理　和え物類　もやしのナムル |

JP 输入列：`seq,food_id,source_row,food_no,index_no,food_group_code,food_group_name,food_name_ja,remarks,food_name_zh,quality_grade,note`

- `food_id` = `392-MEXT-<食品番号>`（如 `1001` → `392-MEXT-1001`，已校验 2538 个唯一）
- `remarks` 来自原表「備考」列（换行已替换为 ` / `），只作翻译语境参考，**不要改**

### KR（RDA DB 10.4，3366 条 → 7 块，每块 481/480 条）

| 切片 | 行数 | seq 范围 | food_id 范围 | 首条 | 末条 |
| --- | ---: | --- | --- | --- | --- |
| KR-chunk-01 | 481 | 1–481 | 410-RDA-1–410-RDA-455 | 귀리, 겉귀리, 도정, 생것 | 고구마, 구운것 |
| KR-chunk-02 | 481 | 482–962 | 410-RDA-456–410-RDA-907 | 고구마, 분질(밤) 고구마, 구운것 | 물쑥, 생것 |
| KR-chunk-03 | 481 | 963–1443 | 410-RDA-908–410-RDA-1367 | 물쑥, 데친것 | 표고버섯, 배지재배, 대, 생것 |
| KR-chunk-04 | 481 | 1444–1924 | 410-RDA-1368–410-RDA-1826 | 표고버섯, 배지재배, 대, 데친것 | 소고기, 한우(1++등급), 양지(양지머리), 생것 |
| KR-chunk-05 | 481 | 1925–2405 | 410-RDA-1827–410-RDA-2300 | 소고기, 한우(1++등급), 양지(업진살), 생것 | 베스, 생것 |
| KR-chunk-06 | 481 | 2406–2886 | 410-RDA-2301–410-RDA-2779 | 벤자리, 생것 | 다시마 튀각 |
| KR-chunk-07 | 480 | 2887–3366 | 410-RDA-2780–410-RDA-3270 | 대황, 말린것 | 흰점박이 꽃무지, 유충, 말린것 |

KR 输入列：`seq,food_id,source_row,db_index,book_index,food_group,food_source,food_name_ko,food_code,food_name_en,scientific_name,food_name_zh,quality_grade,note`

- `food_id` = `410-RDA-<db_index>`（DB 10.4 색인；`db_index` 为原表 A 列，1–3613 不连续但唯一）
- `food_group` 为原表 식품군，`food_source` 为 출처（如 `농진청('21)`），仅作语境参考，**不要改**
- `food_code`、`food_name_en`、`scientific_name` 来自 `부록2)식품코드,국문명,영문명,학명 정보`（`scientific_name` 可为空），**只作翻译语境参考，不翻译、不改动**；用它们判断物种/部位/状态
- 锁定术语与推荐译名见 [KR/TERMINOLOGY.md](KR/TERMINOLOGY.md)（生것→生的等 8 个状态尾词、등심→外脊/안심→里脊等），必须遵守
- 输出目录（后续组装阶段）：`repo/국가표준식품성분표（10.4）/`；元数据 `source_database=RDA (Korea)`、`countries=KR`、`name_language=ko`

## 2. 新对话的启动方式（每个对话只做一个切片）

把下面模板里的 `<SRC>`/`<NN>` 换掉后发给新对话即可：

```
你负责 <SRC>-chunk-<NN> 的食物名中文化。
1. 先读 sources/TRANSLATION_HANDOFF.md（规则与切片信息）以及 repo-ref/README.md 中的“翻译方法”；KR 必须先读 sources/KR/TERMINOLOGY.md（锁定术语）。
2. 读输入 sources/<SRC>/chunks/<SRC>-chunk-<NN>.csv，把结果写到 sources/<SRC>/chunks/out/<SRC>-chunk-<NN>.csv。
3. 只填写 food_name_zh、quality_grade、note 三列；其他列（含 KR 的 food_code、food_name_en、scientific_name）、行数、行序、food_id 一律不动。
4. 写完后按文档第 4 节自检并汇报统计（行数、Q1/Q2/Q3 计数、需人工复核清单）。
```

**并发约定**：一个对话只写一个 `out/<SRC>-chunk-NN.csv`；不改 `chunks/*.csv`、不改其他切片、不改 `scripts/` 和原始 XLSX。

## 3. 填写规则

### 3.0 译名参考：GB 标准（项目 skill，只读）

工作区已安装 `gb-standard-translation` skill（`.claude/skills/gb-standard-translation/`），用作**中文术语/官方用语参考**，不是翻译目标（不要填写或修改其中的文件）：

- `references/terminology.md`：跨标准核心术语表（先查这里）
- `references/GB_28050-2025.translation.md`：预包装食品营养标签通则——营养素名称、单位、NRV、营养声称用语
- `references/GB_7718-2025.translation.md`：预包装食品标签通则——配料、标签、致敏物质等用语
- `references/GB_2760-2024.translation.md`：食品添加剂使用标准——食品添加剂规范中文名
- `references/GB_14880-2012.translation.md` / `references/GB_16740-2014.translation.md`：食品营养强化剂、保健食品

遇到营养素、营养标签、食品添加剂、配料/标签类术语时，先在这些表的「原文」/「术语」列里核对规范中文用词再定译名。skill 的「译文（待填）」列是英文翻译工作表，与本任务无关，保持原样。

### 3.1 通用

- 输出 CSV：UTF-8 **带 BOM**，CRLF 换行，逗号分隔；含 `,`、`"` 或换行的字段用双引号包裹。可由脚本读写时保持与输入一致。
- 只允许改三列：`food_name_zh`（必填）、`quality_grade`（`Q1`/`Q2`/`Q3` 必填）、`note`（可空）。其余列必须与输入逐字符一致。
- 目标语言：**简体中文**。不得增删行、改行序或因翻译修改 `food_id`/`seq`/`source_row`。
- 风格参考 `repo-ref/*_translation_foods_zh.csv`：用中文全角逗号 `，` 连接原文由空格/逗号分隔的描述成分（部位、状态、加工方式等），全角圆括号 `（）`，如「牛肉，肩部，生的」「燕麦，带壳，碾磨，生的」。顺序尽量对应原文；不添加原文没有的信息。
- 原文含 `＜…＞` / `［…］` 这类分类前缀的：把分类词译成中文并放在开头，统一写成 `[鱼类] …`、`[畜肉类] …`（半角方括号）；`remarks` 中的语境可帮助确定含义，但不要并入 `food_name_zh` 的多余内容。
- 外来专名/品牌/无通行中文名的物种或菜名：保留原文（拉丁名/原文片假名等可保留在括号内），并在 `note` 说明；不要生造译名。日文汉字不要直接照抄（如「豚肉」→「猪肉」、「鶏卵」→「鸡蛋」、「生」→「生的」、「ゆで」→「水煮的」）。
- 原文中的数字、百分比、温度、等级（如 `1++등급`）原样保留（`1++등급` → `1++等级`）。
- 原文地名/品种名（如「富士」「红玉」「韩牛」）按规范中文翻译，保留原意。
- 原文为空或截断：照原文结构处理并在 `note` 标记，不臆造。

### 3.2 quality_grade 与 note

参考上游四库的用法（Q1 占多数，Q2 为需要意译/保留原文/存在歧义的条目，Q3 当前四库为 0）：

- **Q1**：可直接确定规范中文译名（含常规加工/状态描述、已通行的音译或意译）。`note` 可留空；若原文专有名词保留原文（品牌等），可把原词写入 `note`（上游 Q1 有此类示例）。
- **Q2**：需要特殊处理——保留原文/仅部分可译、使用描述性意译、专名或物种名没有通行中文名、原文表述有歧义或疑似笔误。`note` 用简短中文说明原因或处理方式。
- **Q3**：无法确定译名、需要人工/资料核定的条目（尽量避免；每条必须在 `note` 说明待决问题）。

边界判断：只要能给出规范中文名就 Q1；拿不准时宁可 Q2+note，不要猜。

### 3.3 表头对照

| 列 | JP 含义 | KR 含义 | 是否可改 |
| --- | --- | --- | --- |
| seq / food_id / source_row | 序号 / `<ISO 国家码>-<数据集代码>-<源内ID>` 字符串 ID / 原表 Excel 行号 | 同左 | 否 |
| food_no / index_no / food_group_code / food_group_name / remarks | 食品番号 / 索引番号 / 食品群代码 / 食品群名 / 備考 | — | 否 |
| db_index / book_index / food_group / food_source | — | DB10.4 색인 / 10개정 책자 색인 / 식품군 / 출처 | 否 |
| food_name_ja / food_name_ko | 日文原名 / 韩文原名 | 原文 | 否 |
| food_code / food_name_en / scientific_name | — | 来自 부록2 的食品代码/英文名/学名（仅语境参考） | 否 |
| food_name_zh | 简体中文译名 | 简体中文译名 | **填** |
| quality_grade | Q1/Q2/Q3 | Q1/Q2/Q3 | **填** |
| note | 说明/备注 | 说明/备注 | **填**（可空） |

### 3.4 KR 专属规则（韩文 → 简体中文）

- 锁定术语见 [KR/TERMINOLOGY.md](KR/TERMINOLOGY.md)：`생것`→`生的`、`말린것`→`干制`、`삶은것`→`水煮`、`데친것`→`焯水`、`구운것`→`烤制`、`찐것`→`蒸制`、`볶은것`→`炒制`、`튀긴것`→`油炸`；若韩文名最后一个逗号成分为上述 8 个状态词，中文译名必须以对应中文词结尾。`등심`→`外脊`、`안심`→`里脊`（不可混译）、`삼겹살`→`五花肉`、`갈비`→`排骨`、`앞다리`→`前腿`、`뒷다리`→`后腿`、`사태`→`腱子肉`、`우둔`→`臀肉`、`목심`→`肩胛肉`、`채끝`→`西冷`。
- `food_name_en` / `scientific_name` 是译者参考（来自 `부록2`），**不翻译、不改动**；用它们判断物种/部位/状态，不得写入 `food_name_zh` 代替中文。
- 韩文原名中的逗号在译名中统一用中文全角逗号 `，`；括号统一用全角 `（）`；保留原数字/百分比/等级。
- `food_name_zh` 不得与另一条 KR 食物同名（合并后同名分组必须为 0）；遇到冲突必须在译名中加限定词区分（部位/状态/括号内原名等），并在 `note` 说明。
- 原文专名/地方食品无通行中文名：保留原文并 `quality_grade=Q2` + `note`；有可靠中文规范名才 Q1；无法确定 Q3 必须写 `note`（同 JP 口径）。
- 切片清单：7 块 `KR-chunk-01..07.csv`（481×6 + 480）；`seq` 1–3366；`food_id` 段 410-RDA-1–410-RDA-3270；元数据 `food_id = 410-RDA-<DB10.4 색인>`、`source_database=RDA (Korea)`、`countries=KR`、`name_language=ko`，目标目录 `국가표준식품성분표（10.4）/`。
- 合并前先自查本切片内无重复 `food_name_zh`；跨切片的同名/术语一致性由合并后的 `scripts/kr/audit_food_names.js` 审计处理。

## 4. 单个切片完成后的自检（新对话必做）

1. 输出文件路径、文件名与输入同名，位于 `chunks/out/`；表头与输入完全一致。
2. 行数 = 输入行数；`seq`、`food_id` 顺序与输入完全一致；非三列逐字符未变。
3. 每行 `food_name_zh` 非空；`quality_grade` 只能是 `Q1`/`Q2`/`Q3`；`note` 内无换行。
4. 文件为 UTF-8（可带 BOM），无乱码。
5. 汇报：`行数 / Q1,Q2,Q3 计数 / 需人工复核的问题列表（ID + 原名 + 疑点）`。

## 5. 合并与验证（全部切片完成后）

```bash
node scripts/merge_food_chunks.js JP     # 校验全部 6 块 → sources/JP/translation/foods_zh.csv
node scripts/merge_food_chunks.js KR     # 校验全部 7 块 → sources/KR/translation/foods_zh.csv
```

- 未完成时可用 `--allow-missing` 只校验已有切片（但不会写出合并文件）。
- 合并输出列：`food_id,food_name_zh,food_name_ja|ko,quality_grade,note,source_database,countries,name_language,food_category_id,nutrient_count,publication_date`（UTF-8 BOM + CRLF）。
  - JP：`source_database=MEXT (Japan)`、`countries=JP`、`name_language=ja`
  - KR：`source_database=RDA (Korea)`、`countries=KR`、`name_language=ko`
  - 合并阶段 `food_category_id`/`nutrient_count`/`publication_date` 留空；KR 已在后续构建中由 `scripts/kr/build_dataset.js` 按 `food_nutrients.csv` 回填 `nutrient_count`（`food_category_id`/`publication_date` 仍为空）。
- 全部切片合并后再做上游流程中的「跨块短语审计 + 不变量测试」（重复名、术语一致性），这两个检查在合并后另行执行。

## 6. 不在本切片范围内（以及哪些要翻译）

| 对象 | 是否逐条翻译 | 说明 |
| --- | --- | --- |
| 食物名（本切片的 `food_name_ja`/`food_name_ko` → `food_name_zh` + `quality_grade` + `note`） | **是** | 唯一需要逐条人工/模型翻译的部分；最终落到各库 `translation/foods_zh.csv` |
| `food_nutrients.csv`（每食物每营养素一行） | **否** | 数值原样取自源表；营养素名/单位来自共享词表，不需要逐行翻译 |
| 营养素词表（源列名 → FIHD `nutrient_name` + `unit`） | 一次性小表 | JP 本表 54 个成分识别子（INFOODS tag，含 `REFUSE` 廃棄率，其余 53 个为营养素）；KR DB 10.4 约 130 个营养列。映射后在 FIHD 现有 `repo-ref` 词汇（254 个 `nutrient_name_en||unit` 对）中查中文名/单位中文名，四库通用；新词汇才补一次中文名 |
| 单位 | 复用 | 固定集合（G/MG/UG/KCAL/kJ 等），`unit_zh` 复用现有翻译表 |
| 食品群/分类名 | 可选一次性翻译 | JP 18 个食品群、KR 20 个 식품군；仅在文档/展示需要时翻译，FIHD 核心两表不要求 |

- 营养素列与数值：已由统一脚本解析、对齐 FIHD 词汇并生成 KR 的 `foods.csv` / `food_nutrients.csv` / `translation/food_nutrients_zh.csv`（`scripts/kr/build_dataset.js`；KR 131 个营养列、307,785 行、131 对）。
- `sources/JP` 另有氨基酸、脂肪酸、炭水化物 3 个成分表（`..._04`–`_07`、`_09`–`_11`、`_13`–`_15` 共 10 个 xlsx），已按食品番号 join 入 JP 数据。

---

## 7. CH — Swiss Food Composition Database 7.1（英文工作簿，1,246 条 → 3 块，已完成）

> **状态（2026-12-18）**：本节的切片翻译、合并、Q2 复核、词表复核与最终数据构建均已完成。输入切片 3 块与输出切片 3 个已生成并通过自检；已合并到 `sources/CH/translation/foods_zh.csv` 并写入最终目录 `repo/SwissFoodCompositionDatabase（7.1）/`；最终质量分级 Q1=1,131 / Q2=115 / Q3=0，`food_nutrients.csv` 54,603 行 / 45 对，详细记录见 `repo/SwissFoodCompositionDatabase（7.1）/translation/audit/qa_report.md` 与 [CH/README.md](CH/README.md)。以下规则与切片信息保留作溯源参考。

### 7.1 来源与切片

- **原始工作簿（英文版）**：`sources/CH/Swiss_food_composition_database.xlsx`（Swiss Food Composition Database V 7.1，2026-07-01，FSVO；SHA-256 `323bae2eecd639d2c3b3bf3797d30b1426ccb0253fb62810f522778b38089196`）；官方入口 <https://naehrwertdaten.ch/en/>，许可/快照/文件状态见 [CH/README.md](CH/README.md)。
- 收录两个 sheet：`Generic Foods`（1,216 条，按第 1 列 `ID` 非空过滤尾部空行，数据从 Excel 第 4 行起）与 `Branded foods`（30 条：26 条矿泉水 + 4 条酒精饮料），共 **1,246** 条；顺序为 Generic 源顺序后接 Branded 源顺序。表头位于 Excel 第 3 行（0-based index 2），共 144 列。
- 切片由独立脚本 `scripts/ch/build_chunks.js` 生成（`node scripts/ch/build_chunks.js`）；它只写 `sources/CH/chunks/`，不改 JP/KR 切片或 `sources/CHUNKS_MANIFEST.json`。
- 输入切片：`sources/CH/chunks/CH-chunk-01..03.csv`（UTF-8 带 BOM，CRLF，11 列）
- 输出位置：`sources/CH/chunks/out/CH-chunk-01..03.csv`（同名复制后填写；**不要改输入文件**；3 个输出已全部填写完成）
- 清单：`sources/CH/chunks/MANIFEST.json`（`total_foods: 1246`；每块含 `chunk/file/output/rows/seq_from/seq_to/food_id_from/food_id_to/first_food_id/last_food_id/first_name/last_name`）

| 切片 | 行数 | seq 范围 | food_id 范围 | 首条 | 末条 |
| --- | ---: | --- | --- | --- | --- |
| CH-chunk-01 | 416 | 1–416 | 756-FSVO-G10533–756-FSVO-G1504 | Agar Agar | French pizza from Alsace, baked |
| CH-chunk-02 | 415 | 417–831 | 756-FSVO-G1515–756-FSVO-G1548 | French toast unsweetened | Rhubarb pie, homemade, baked (with cake dough) |
| CH-chunk-03 | 415 | 832–1246 | 756-FSVO-G1547–756-FSVO-B1265 | Rhubarb pie, homemade, baked (with puff pastry) | Suze (20 vol%) |

- CH-chunk-01、CH-chunk-02 全部为 Generic Foods；CH-chunk-03 含 Generic 第 832–1216 条（385 条）+ Branded foods 全部 30 条（seq 1217–1246，food_id 为 `756-FSVO-B<ID>`）。
- 最终组装（已完成）：目标目录 `repo/SwissFoodCompositionDatabase（7.1）/`；`food_id = 756-FSVO-G<ID>`（Generic）/ `756-FSVO-B<ID>`（Branded）；`source_database=FSVO (Switzerland)`、`countries=CH`、`name_language=en`、`publication_date=2026-07-01`、`food_category_id` 留空；数据构建脚本 `scripts/ch/build_dataset.js` 回填 `nutrient_count`。

### 7.2 CH 输入列（11 列）

`seq,food_id,source_row,sheet,source_id,food_name_en,synonyms_en,category,food_name_zh,quality_grade,note`

| 列 | 含义 | 是否可改 |
| --- | --- | --- |
| `seq` | 全库连续序号 1–1246 | 否 |
| `food_id` | `756-FSVO-G<ID>` 或 `756-FSVO-B<ID>` | 否 |
| `source_row` | 原 sheet 的 Excel 1-based 行号（Generic 4–1219；Branded 4–33） | 否 |
| `sheet` | 数据来源 sheet：`Generic Foods` / `Branded foods` | 否 |
| `source_id` | 工作簿 `ID` 原文（整数文本） | 否 |
| `food_name_en` | 工作簿 `Name` 列（已 trim），翻译原文（English） | 否 |
| `synonyms_en` | 工作簿 `Synonyms` 列（已 trim；多数为空，仅 5 条非空：Egg nogg / Linseed oil / Bologna sausage / Bologna sausage (poultry) / Stuffed porc foot） | 否 |
| `category` | 工作簿 `Category` 列英文分类路径（`/` 分隔；多分类用 `;` 连接），只作语境参考 | 否 |
| `food_name_zh` | 简体中文译名 | **填** |
| `quality_grade` | `Q1` / `Q2` / `Q3` | **填** |
| `note` | 说明/备注（Q2/Q3 必须非空；无换行） | **填**（可空） |

### 7.3 CH 规则要点

- **只填三列**：`food_name_zh`（必填）、`quality_grade`（`Q1`/`Q2`/`Q3` 必填）、`note`（可空）；前 8 列（`seq`…`category`）必须与输入逐字符一致；不改输入文件、不增删行、不改行序。一个对话只写自己的 `sources/CH/chunks/out/CH-chunk-NN.csv`。
- 通用规则（第 3 节：简体中文、全角逗号 `，`、全角括号 `（）`、保留数值/百分比/等级/品牌名原文、不添加原文没有的信息、Q1/Q2/Q3 边界）同样适用；英文→中文常用词与示例见 [CH/TERMINOLOGY.md](CH/TERMINOLOGY.md)（必须遵守）。
- 英文原名中的逗号分隔成分用中文全角逗号 `，` 连接；括号用全角 `（）`；原文的百分比、脂肪干物质（`fidm`）、面粉类型号（如 `Type 815`）与酒精度（如 `30 vol%`）原样保留。
- `Branded foods`（30 条）品牌名保留原文或通行音译并写 `note`，不要生造不通行中文名；品牌名/音译待核一般记 `Q2` + `note`。
- 原文疑似笔误或德/法文残留（如 `Potatoe`、`wothout`、`Porc`、`brest`、`raw1`、`Tofu ferm`、`Kakaobutter` 等）按语义理解，不得照抄错拼，必要时在 `note` 注明原文。
- `food_name_zh` 不得与另一条 CH 食物同名（库内 1,246 条唯一；合并后同名组必须为 0）；遇到冲突必须在译名中加限定词区分（部位/状态/品牌/括号说明等），并在 `note` 说明。
- 拿不准时 `Q2` + `note`，不要猜；只有能确定规范中文名才 `Q1`；`Q3` 尽量避免且必须写 `note`。

### 7.4 单个切片完成后的自检（自检测试已存在并通过）

```bash
node --test scripts/ch/tests/chunks_out.test.js
```

逐块检查：表头与输入一致、行数一致（416/415/415）、前 8 列逐字符未变、`quality_grade ∈ Q1/Q2/Q3`、`food_name_zh` 非空、`note` 无换行、Q2/Q3 的 `note` 非空、块内无重复 `food_name_zh`；输出 UTF-8 带 BOM + CRLF。汇报：行数、Q1/Q2/Q3 计数、同名检查与需人工复核清单（`food_id` + 原名 + 疑点）。

**已完成**：`chunks/out/CH-chunk-01..03.csv` 3 块均已填写并通过 `chunks_out.test.js`；合并与复核后最终质量为 Q1=1,131 / Q2=115 / Q3=0、同名组 0。

合并（已完成，产物在 `sources/CH/translation/foods_zh.csv` 与 `repo/SwissFoodCompositionDatabase（7.1）/translation/foods_zh.csv`）：

```bash
node scripts/merge_food_chunks.js CH
```

最终校验（已通过）：

```bash
node --test scripts/ch/tests/*.test.js
node scripts/ch/verify_dataset.js
```

---

## 8. CA — Canadian Nutrient File 2026（Health Canada，5,993 条 → 12 块，已完成）

> **状态（2026-12-28）**：原始快照、12 块切片、翻译、合并、Q2 复核、数据构建与文档均已完成。最终 Q1=5,470 / Q2=523 / Q3=0；5,993 条食物、565,409 行营养值、172 个营养对。来源、许可（OGL-Canada）与最终状态见 [CA/README.md](CA/README.md)，术语与锁定示例见 [CA/TERMINOLOGY.md](CA/TERMINOLOGY.md)。

### 8.1 来源与切片

- **原始数据集**：Canadian Nutrient File (CNF) 2026，Health Canada；官方 Open Canada 元数据 `date_published=2026-05-14`（压缩包内文件日期 2026-05-26，资源 `last_modified` 2026-06-03）；快照 `sources/CA/cnf_2026/`（`Food_Name.csv` 5,993 行、`Nutrient_Name.csv` 173 个定义、`Nutrient_Amount.csv` 565,409 行、`CNF_Food_Group.csv` 23 组、`Food_Source.csv` 16 组）。官方数据集 <https://open.canada.ca/data/en/dataset/1b6139bd-ed7e-4043-bc28-ff00e10f3109>；产品页 <https://health-infobase.canada.ca/nutrition/canadian-nutrient-file/>。
- **许可**：Open Government Licence – Canada (OGL-Canada)。署名：`Health Canada, Canadian Nutrient File 2026. Contains information licensed under the Open Government Licence – Canada.` 不得暗示发布机构背书。
- **切片脚本**：`node scripts/ca/build_chunks.js`（只写 `sources/CA/chunks/`，不碰 `chunks/out/`）；清单 `sources/CA/chunks/MANIFEST.json`。
- **12 个切片**：`CA-chunk-01..12.csv`（500×5 + 499×7 = 5,993），UTF-8 BOM + CRLF，15 列：
  `seq,food_id,source_row,source_id,food_name_en,food_name_fr,alternate_name_en,food_group_code,food_group_en,food_source_code,food_source_en,scientific_name,food_name_zh,quality_grade,note`
- `food_id = 124-CNF-<Food_Code>`；主翻译列为 `food_name_en`；`food_name_fr`、`alternate_name_en`、`food_group_en`、`food_source_en`、`scientific_name` 仅作语境参考，**不得修改**。
- 最终元数据：`source_database=CNF (Canada)`、`countries=CA`、`name_language=en`、`food_name` 取 `food_name_en`、`food_category_id` 留空、`publication_date=2026-05-14`（官方 Open Canada 元数据 `date_published`）、`nutrient_count` 由 `scripts/ca/build_dataset.js` 回填（14–162，均值 94.34）。
- 目标目录：`repo/CanadianNutrientFile（2026）/`（计划名 `CanadianNutrientFile（2026）`）。

### 8.2 单个切片任务

```text
你负责 CA-chunk-<NN> 的英文食物名中文化。
1. 先读 sources/TRANSLATION_HANDOFF.md、sources/CA/README.md、sources/CA/TERMINOLOGY.md。
2. 输入 sources/CA/chunks/CA-chunk-<NN>.csv；只填 food_name_zh、quality_grade、note 三列，另存为 sources/CA/chunks/out/CA-chunk-<NN>.csv。
3. 其余列逐字符不变；不增删行、不改行序、不改输入文件。
4. 使用简体中文与全角标点（，（））；按主翻译列 food_name_en 翻译，参考 food_name_fr、alternate_name_en、food_group_en、food_source_en、scientific_name；不得与同库其他 food_name_zh 重名。
5. Q1=规范中文名；Q2=保留原文/未通行音译、品牌名、描述性意译、歧义或疑似笔误（必须 note）；Q3=无法确定（必须 note）。
6. 输出 UTF-8 BOM + CRLF。完成后汇报行数、Q1/Q2/Q3 分布、同名检查与需人工复核清单。
```

### 8.3 输出与合并

- 输出：`sources/CA/chunks/out/CA-chunk-NN.csv`；每块表头、行数、行序、保护列与输入完全一致。
- 输出测试：`node --test scripts/ca/tests/chunks_out.test.js`。
- 合并：`node scripts/merge_food_chunks.js CA` → `sources/CA/translation/foods_zh.csv`（并复制到 `repo/CanadianNutrientFile（2026）/translation/foods_zh.csv`，由构建脚本回填 `nutrient_count`/`publication_date`）。
- 审计：`node scripts/ca/audit_food_names.js`（生成 `phrase_consistency.csv` 与 `Q2_REVIEW.csv`），复核记录写入 `Q2_REVIEW_RESOLVED.csv`；任何改译回写对应 `chunks/out` 后重新合并。
- 最终校验：`node --test scripts/ca/tests/*.test.js`、`node scripts/ca/verify_dataset.js`。

---

## 9. 本地翻译模型（Hy-MT2-1.8B）草稿 + Agent 校订（2026-12-30 试点通过）

- 模型位置与使用：`F:/Models/Hy-MT2-1.8B`（`F:/Models/README.md`）；本地批量工具与命令见 `scripts/local_mt/README.md`。模型为 Apache-2.0、离线，加载一次约 4 秒、占用约 3.4 GiB 显存。
- **语言限制**：官方 33 种语言不含丹麦语（da）、芬兰语（fi）、挪威语（nb）、瑞典语（sv）；直接翻译这些语言会严重误译。因此 DK/FI/NO/SE 的模型输入统一使用切片中的英文参考列 `food_name_en`（四库覆盖率 100%）；`food_name_da/fi/nb/sv`、同义词、组名、学名仍作为 Agent 校订依据，最终 `food_name` 仍取本地语言原名列。NL 计划取得数据后若有英文列优先用英文，否则用荷兰语列（nl 在支持列表内，但仍需校订）。
- **批量工具**：`scripts/local_mt/prepare_requests.js`（切片→请求 JSONL）、`scripts/local_mt/hy_mt2_batch.py`（单模型进程批量翻译、贪心解码、可 `--resume`）、`scripts/local_mt/apply_drafts.js`（生成带草稿的 `draft.csv` 与统计，保护列不变）。**同一时间只启动一个批量进程**，不要 12 个会话各自调用 `translate.cmd`（每次都要重新加载模型）。
- **草稿不是最终译文**：模型只输出纯文本 `food_name_zh`，不产出 `quality_grade`、`note`，也不保证术语、全角标点、重名、品牌保留或语义准确。草稿保留在 `sources/<SRC>/translation/mt_drafts/`；Agent 按 `TERMINOLOGY.md` 逐条校订后再写入 `chunks/out/`，并判断 Q1/Q2/Q3/note。
- **DK-chunk-01 试点（464 条）**：模型 61.57 s（0.133 s/条）、覆盖 100%；原始草稿锁定术语违规 165/464（35.6%）、草稿重名 9 组、66 条使用「、」、存在语义误译（Turkey→土耳其、Squash→壁球、Currant→葡萄干等）；Agent 校订后输出结构有效，Q1=429/Q2=35/Q3=0，保护列 0 改动、空译文 0、块内重名 0、术语违规 0、半角标点 0、21/21 锁定示例符合，420/464 行（90.5%）被改写。单 Agent 校订耗时约 21 分 24 秒（439,797 tokens）；试点证明**必须保留 Agent 逐条校订与原有测试/QA 门槛**，不得直接合并模型草稿，模型的主要收益是减少从零起草。
- 相关计划（DK/FI/NO/SE/NL）的脚本、文件列表和任务 2 已按此流程重写；远端开工包 `handoff/next-datasets` 包含更新后的计划与 `scripts/local_mt/`。

### 9.1 本地模型辅助审计（合并后，任务 3.5）

1. 先跑确定性校验（`food_names.test.js`、术语/重名/Q2 台账、最终 `verify_dataset.js` 等）；模型审计只做语义疑点排序，不能替代这些检查。
2. 生成请求与运行模型（北欧库仍用 `food_name_en`，NL 用英文列或 `food_name_nl`）：
   ```bash
   node scripts/local_mt/prepare_audit.js sources/<SRC>/translation/foods_zh.csv sources/<SRC>/chunks sources/<SRC>/translation/audit/mt_audit food_name_en
   # 单进程运行 forward(en->zh) 与 back(zh->en，--prompt-lang zh --target 英语)，详见 scripts/local_mt/README.md
   node scripts/local_mt/score_audit.js sources/<SRC>/translation/audit/mt_audit
   ```
3. `audit-candidates.csv` 按 `priority=high/medium/low` 排序；Agent 复核全部 `high` + 抽样 `medium` + 全部 Q2/Q3，对照本地语言原文、英文名、同义词、组名、学名和 `TERMINOLOGY.md`，写入 `AUDIT_REVIEW.csv`（`food_id,issue_type,severity,evidence,decision,proposed_zh,reviewer`）。
4. 模型分数仅作排序，**不得自动判错或自动改数据**；确认后的修译回写 `chunks/out`，重新 merge/build/verify，并把候选数、复核数、确认错误数、误报率写入 QA。模型不能判断 Q1/Q2/Q3/note/许可/营养数据。
5. 抽样校准（DK `df8aeb5` 148 条：115 Q1+33 Q2）：正向 25.96 s、回译 23.47 s；正向中文 bigram 均值 0.35（106/148<0.5），回译 token Jaccard 均值 0.48（80/148<0.5）；误报较多但能筛出 `208-FCDB-1158/406/95/221/514` 等可疑条目。
