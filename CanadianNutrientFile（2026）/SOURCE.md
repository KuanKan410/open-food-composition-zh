# CanadianNutrientFile（2026） — Canada (CA)

This directory is built directly from **Canadian Nutrient File (CNF) 2026**,
published by **Health Canada / Santé Canada**. It is not one of the four
national subsets of *Food Info Harmonized Food Composition Dataset (v1)*.
Values are per 100 g of edible portion; nutrient names and units are
harmonized to the Food Info vocabulary.

| Item | Value |
|---|---|
| National database | Canadian Nutrient File 2026 |
| Country | Canada (CA) |
| Publisher | Health Canada / Santé Canada |
| Source licence | Open Government Licence – Canada (OGL-Canada) |
| Official dataset | https://open.canada.ca/data/en/dataset/1b6139bd-ed7e-4043-bc28-ff00e10f3109 |
| Product page | https://health-infobase.canada.ca/nutrition/canadian-nutrient-file/ |
| Official archive | `cnf_fcen_all-files-data_2026.zip` (SHA-256 `f5faad8977ee6bbdd9d69c8649077cacd87d8658ad200509a4047db1e29edcdd`) |
| Version / date | CNF 2026; Open Canada metadata `date_published`: **2026-05-14** (archive files dated 2026-05-26; resource `last_modified` 2026-06-03) |
| Snapshot date | 2026-12-27 (`sources/CA/`) |
| Foods in this directory | **5,993** |
| Nutrient values in this directory | **565,409** |
| Distinct nutrient (name, unit) pairs | **172** |
| Food groups / sources in source tables | 23 groups / 16 source codes |
| Chinese food-name translation | 5,993 rows; Q1=5,470 / Q2=523 / Q3=0 |

## Required attribution

**Health Canada, Canadian Nutrient File 2026. Contains information licensed under the Open Government Licence – Canada.**

This attribution does not imply that Health Canada or the Government of Canada
endorses this repository, its translations, or any product or service. This
repository is not affiliated with, sponsored by, or endorsed by Health Canada.

## Metadata notes

- `food_id = 124-CNF-<Food_Code>`: ISO 3166-1 numeric `124` + dataset code
  `CNF` + the source `Food_Code` string, stored as text. Examples:
  `124-CNF-2` (Cheese souffle), `124-CNF-8011` (Energy bar, snack, Clif Kid
  Zbar, all flavours). The 5,993 IDs preserve `Food_Name.csv` source order and
  are unique.
- `source_database=CNF (Canada)`, `countries=CA`, `name_language=en`.
- `food_name` is the source `Food_Description_EN` (trimmed). French,
  alternate, comment and scientific names are translation context only and are
  not carried into the final CSVs.
- `food_category_id` is empty: CNF `CNF_Food_Group_Code` identifies source food
  groups (23 groups), not a harmonized Food Info category ID. Source group and
  source-code counts are recorded in the local `translation/audit/join_stats.json`.
- `publication_date=2026-05-14` in both `foods.csv` and
  `translation/foods_zh.csv`. This is the official Open Canada metadata
  `date_published` recorded in `sources/CA/_open_canada_dataset.json`
  (`title`: "Canadian Nutrient File, 2026"). The archive's internal files are
  dated 2026-05-26, the data resource was last modified 2026-06-03, and
  per-food `Food_Last_Updated_Date` varies; those dates are not used as the
  dataset publication date. The version is CNF 2026.
- `nutrient_count` is recomputed from emitted `food_nutrients.csv` rows:
  14–162 (mean 94.34).

### Source food groups (`CNF_Food_Group.csv`)

The 23 CNF source food groups are recorded here because `food_category_id`
is intentionally left empty (they are not harmonized FIHD category IDs). The
source `Food_Name.csv` retains each food's group code; group counts are in the
local `translation/audit/join_stats.json`.

| Code | CNF_Food_Group_Description_EN |
|---:|---|
| 1 | Dairy and Egg Products |
| 2 | Spices and Herbs |
| 3 | Babyfoods |
| 4 | Fats and Oils |
| 5 | Poultry Products |
| 6 | Soups, Sauces and Gravies |
| 7 | Sausages and Luncheon meats |
| 8 | Breakfast cereals |
| 9 | Fruits and fruit juices |
| 10 | Pork Products |
| 11 | Vegetables and Vegetable Products |
| 12 | Nuts and Seeds |
| 13 | Beef Products |
| 14 | Beverages |
| 15 | Finfish and Shellfish Products |
| 16 | Legumes and Legume Products |
| 17 | Lamb, Veal and Game |
| 18 | Baked Products |
| 19 | Sweets |
| 20 | Cereals, Grains and Pasta |
| 21 | Fast Foods |
| 22 | Mixed Dishes |
| 25 | Snacks |

## Source snapshot and structure

The official archive and extracted files are preserved under `sources/CA/`:

| File | Content |
|---|---:|
| `Food_Name.csv` | 5,993 foods × 12 columns: English/French descriptions, alternate description, source code, USDA NDB code, food group, comments, scientific name, last updated date |
| `Nutrient_Name.csv` | 173 nutrient definitions (`Nutrient_Code`, symbol, unit, English/French name, INFOODS tagname, decimals) |
| `Nutrient_Amount.csv` | 565,409 rows × 7 columns: Food_Code, Nutrient_Code, amount, STD_Error, Observations, Nutrient_Source_Code, Nutrient_Last_Updated_Date |
| `CNF_Food_Group.csv` | 23 food groups |
| `Food_Source.csv` | 16 food source codes |
| `Nutrient_Source.csv` | 21 nutrient source codes (not carried into output) |
| `Measure_Name.csv`, `Measure_Type.csv`, `Measure_Weight_Conversion.csv` | household measure / weight conversion tables (29,868 conversion rows; not carried into output) |
| `*.pdf` | official CNF 2026 Users Guide and database structure documentation (English/French) |
| `_open_canada_dataset.json`, `_ogl_canada.html`, `_landing.html` | official metadata and licence page snapshots |
| `CHECKSUMS.sha256` | SHA-256 checksums for the archive and preserved snapshot files |

Source data SHA-256 (also in `sources/CA/CHECKSUMS.sha256`):

- `Food_Name.csv`: `ee75a3208e8b79ee523ec5adffcf149f3f21806ac5d9942a9449077efe414c6c`
- `Nutrient_Name.csv`: `708a942fc8a6a4913b106cd964f4f3b116845ec72942a936477241be8889f785`
- `Nutrient_Amount.csv`: `c53803c72faadbdec9750ccaa1fc9a9cfd8732e0c784d2a66c62cd27d09b22d2`
- `CNF_Food_Group.csv`: `468e10d666551f90c37ab8e8e149dbbc7a76fc0215f74530b8d43fd1eacfe4bb`
- `Food_Source.csv`: `03aef914ac6cdc98f0b819cfd5bc51a392ecb9d9ac12972e285294a660117aec`

## Parsing and join rules

- **Matrix**: every `Nutrient_Amount` value is per 100 g of edible portion.
  No household measure or density conversion is applied; `Measure_*` tables are
  retained in the source snapshot only.
- **Join**: rows are joined by `(Food_Code, Nutrient_Code)` to `Food_Name.csv`
  and `Nutrient_Name.csv`. The 2026 snapshot has 0 orphan `Food_Code`, 0 orphan
  `Nutrient_Code`, 0 duplicate `(Food_Code, Nutrient_Code)` keys, 0 blank
  amounts and 0 non-numeric amounts.
- **Canonical decimal**: amounts are normalised exactly as strings, with no
  floating-point rounding, scaling or imputation:
  `9.544150000` → `9.54415`, `204.000000000` → `204`, `0.0000` → `0`.
  Output amounts match `^(0|[1-9]\d*)(\.\d+)?$`; no exponent, comma, trailing
  zero or `-0` is emitted.
- **Missing / invalid markers**: blank, `-`, `.`, `n.d.` and `N/A` are treated
  as missing and skipped; other text (`tr.`, `<0.5`, `1,234`, etc.) throws an
  error rather than becoming zero. In the 2026 snapshot all 565,409 amount
  cells are numeric, so **0 cells are skipped** and 565,409 rows are emitted.
- **Row order**: `foods.csv` follows `Food_Name.csv` source order (start
  `124-CNF-2`, end `124-CNF-8011`); within each food, `food_nutrients.csv`
  follows mapping-table order. `food_nutrients_zh.csv` is row-aligned with
  `food_nutrients.csv`.
- **Excluded zero-row code**: `Nutrient_Code=329`
  (`25-hydroxycholecalciferol`) has 0 rows in `Nutrient_Amount.csv` and is not
  included in the mapping or output. All other 172 nutrient codes with data are
  mapped and emitted.
- **Source metadata omitted**: `STD_Error`, `Observations`,
  `Nutrient_Source_Code`, `Nutrient_Last_Updated_Date`, `USDA_NDB_Code`,
  comments, French/alternate descriptions and `Measure_*` tables are not added
  to the FIHD schema. The final CSV has exactly the FIHD columns; provenance
  remains traceable in the source snapshot.

## Nutrient vocabulary (172 pairs)

Mapping file: `scripts/ca/maps/ca_nutrients.csv` (172 rows; header
`source_col_or_key,source_name,source_unit,target_name,target_unit,zh_name,unit_zh,conversion,status,note`).

- **150** pairs are `shared`: their `(nutrient_name, unit)` appears in the
  project reference vocabulary (`scripts/kr/reference_vocab.json`, 306 pairs).
- **22** pairs are `cnf_new`: absent from the existing harmonized vocabulary
  and listed in `translation/audit/VOCAB_REVIEW.csv`.
- All 172 rows use `conversion=identity`; there is no numeric unit scaling.
  Unit mappings: `Gram→G`, `kilocalorie→KCAL`, `kilojoule→kJ`,
  `Milligram→MG`, `Microgram→UG`, `International Unit→IU`.
  `Niacin Equivalents` is reported in mg niacin equivalents and normalised to
  `MG` without changing numeric values (mapping note records this).
- Key CNF→FIHD name alignments (identity values): `Fat (total lipids)` →
  `Total lipid (fat)`, `Carbohydrate, total (by difference)` →
  `Carbohydrate, by difference`, `Alcohol` → `Alcohol, ethyl`, `Moisture` →
  `Water`, `Sugars, total` → `Total Sugars`, `Fibre, total dietary` →
  `Fiber, total dietary`, `Retinol activity equivalents` → `Vitamin A, RAE`,
  `Alpha-tocopherol` → `Vitamin E (alpha-tocopherol)`, `Thiamin` → `Thiamin`,
  `Niacin (nicotinic acid) preformed` → `Niacin`, `Total niacin equivalent` →
  `Niacin equivalent`, `Total folacin` → `Folate, total`, `Naturally occurring
  folate` → `Folate, food`, `Dietary folate equivalents` → `Folate, DFE`,
  `Alpha-tocopherol, added` → `Vitamin E, added`, `Total plant sterol` →
  `Phytosterols`.
- **CNF-only pairs (22)** — 3 `confirmed`, 19 `provisional`:

| Nutrient name (EN) | Unit | Chinese name | Status |
|---|---|---|---|
| `25-hydroxyergocalciferol` | UG | 25-羟基麦角钙化醇 | confirmed |
| `Aspartame` | MG | 阿斯巴甜 | confirmed |
| `Fructans (inulin)` | G | 果聚糖（菊粉） | confirmed |
| `MUFA 24:1` | G | 单不饱和脂肪酸 24:1 | provisional |
| `MUFA 18:1 10c`, `11c`, `12c`, `13c`, `14c`, `15c`, `16c` | G | 单不饱和脂肪酸 18:1 10c 等 | provisional (7) |
| `TFA 18:1 4t`, `5t`, `6t-8t`, `10t`, `12t`, `13t + 14t + 6c-8c`, `16t` | G | 反式脂肪酸 18:1 4t 等 | provisional (7) |
| `MUFA 20:1 5c` | G | 单不饱和脂肪酸 20:1 5c | provisional |
| `PUFA 18:2 9c,13c`, `9c,14c`, `9c,15c` | G | 多不饱和脂肪酸 18:2 9c,13c 等 | provisional (3) |

The 19 provisional entries follow the existing FIHD MUFA/TFA/PUFA naming
pattern (position and cis/trans locants) and await upstream vocabulary merge;
CNF groups some trans monoenoic fatty acids under "monounsaturated" in
`Nutrient_Name.csv`, while the target names use the project's `TFA` prefix
(for example `18:1 4t`), as recorded in the mapping notes. `18:1 11t` maps to
the existing `MUFA 18:1-11 t (18:1t n-7)`, and `22:4 n-6` maps to existing
`PUFA 22:4` with a note.

## Chinese food-name translations

- Input: 12 chunks of 499–500 rows (`sources/CA/chunks/CA-chunk-01..12.csv`),
  UTF-8 BOM + CRLF, 15 columns:
  `seq,food_id,source_row,source_id,food_name_en,food_name_fr,alternate_name_en,food_group_code,food_group_en,food_source_code,food_source_en,scientific_name,food_name_zh,quality_grade,note`.
- Translation policy: `food_name_en` is the primary source; French/alternate
  names, food group, food source and scientific name are context only;
  `sources/CA/TERMINOLOGY.md` locks high-frequency state/processing terms and
  punctuation (`，`, `（）`). Brand/product names (for example Kellogg's,
  General Mills, Post, Quaker, Nature's Path, President's Choice, M&M's,
  Reese's) are retained in their original form and graded Q2 with a note.
  Proper species/local-food names without a common Chinese name, descriptive
  renderings, and source ambiguities/typos are Q2 with notes; Q3 is 0.
- Final translation: 5,993 rows, Q1=5,470 (91.27%), Q2=523 (8.73%), Q3=0;
  duplicate `food_name_zh` groups = 0; locked state-term violations = 0;
  half-width punctuation occurrences = 0.
- Q2/Q3 review: initial `Q2_REVIEW.csv` (516 Q2) and final
  `Q2_REVIEW_RESOLVED.csv` (525 ledger rows = 516 initial + 9 reclassified
  Q1→Q2; 514 keep_Q2 + 2 promote_Q1 + 9 reclassify_Q2), covering all final
  Q2/Q3 rows; details are in the local QA report.
- The translated nutrient file `translation/food_nutrients_zh.csv` has 565,409
  rows aligned to `food_nutrients.csv`; all 172 pairs use
  `scripts/ca/maps/ca_nutrients.csv` for English/Chinese nutrient names and
  units.
- `Indigenous` (211 entries) is uniformly translated as 原住民; `M.F.` milk-fat
  percentages are rendered as `数字% 乳脂`; `3mm (1/8) trim` is normalised to
  `3mm（1/8）修整` (full-width parentheses).

## Files in this directory

- `foods.csv` — 5,993 rows, 8 columns.
- `food_nutrients.csv` — 565,409 rows, 4 columns, 172 nutrient pairs.
- `translation/foods_zh.csv` — Chinese food-name translation, 5,993 rows,
  11 columns (`food_name_en` source-name column).
- `translation/food_nutrients_zh.csv` — 565,409 rows, 6 columns.
- `translation/Q2_Q3_REVIEW.csv` — 523 Q2 rows, 0 Q3 rows
  (`food_id,source_database,name_language,food_name_original,food_name_zh,quality_grade,note`).
- `SOURCE.md` — this attribution and metadata note.
- `LICENSE` — OGL-Canada and repository licence summary.

Local audit artifacts (ignored by git, not committed):

- `translation/audit/Q2_REVIEW.csv` (initial Q2 snapshot, 516 rows)
- `translation/audit/Q2_REVIEW_RESOLVED.csv` (525 rows)
- `translation/audit/phrase_consistency.csv`
- `translation/audit/VOCAB_REVIEW.csv` (22 rows)
- `translation/audit/join_stats.json`
- `translation/audit/qa_report.md`
- `translation/audit/CHECKSUMS.sha256`

## Registry and legacy ID map

- `repo/dataset_registry.csv` registers `CNF` / ISO numeric `124` /
  `CNF (Canada)` / `Canadian Nutrient File 2026` with status `active`.
- `repo/food_id_map.csv` still maps only the six earlier libraries that used
  legacy integer IDs (29,625 rows). CNF was created directly with string IDs
  (`124-CNF-<Food_Code>`) and has no legacy integer food_id, so no CNF rows are
  added to `food_id_map.csv`.

## Validation summary

`node scripts/ca/build_dataset.js` produces
`{foods:5993, food_nutrients:565409, pairs:172, nutrient_count:{min:14,max:162,mean:94.34}}`.
`node scripts/ca/verify_dataset.js` prints `OK` with the same counts and
`{shared:150, cnf_new:22}`. Tests: `scripts/ca/tests/*.test.js` (chunks,
outputs, parsing, food names/Q2 ledger, vocabulary, docs), plus
`scripts/tests/food_id.test.js` and JP/KR/CH regression tests.

## Chinese translation quality / QA

Translation is AI-assisted and script-validated; Q2 entries remain flagged for
human review. The local QA report records counts, anchor values, test results,
review decisions and residual limitations. The required attribution is:

Health Canada, Canadian Nutrient File 2026. Contains information licensed under the Open Government Licence – Canada.
