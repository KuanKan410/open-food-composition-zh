# DanishFoodCompositionDatabase（6.1） — Denmark (DK)

This directory is built directly from **The Danish Food Composition Database,
version 6.1 (May 2026)** (Frida), published by the **National Food Institute,
Technical University of Denmark (DTU Fødevareinstituttet)**. It is not one of
the four national subsets of *Food Info Harmonized Food Composition Dataset
(v1)*. Values are per 100 g of edible portion; nutrient names and units are
harmonized to the Food Info vocabulary.

| Item | Value |
|---|---|
| National database | The Danish Food Composition Database, version 6.1 (May 2026) — Frida |
| Country | Denmark (DK) |
| Publisher | National Food Institute, Technical University of Denmark (DTU) |
| Authors | Marija Langwagen, Jette Jakobsen and Anders Poulsen |
| Data licence | CC BY 4.0 (data files); documentation © Technical University of Denmark 2026 |
| DOI / landing page | https://doi.org/10.11583/DTU.32312844 |
| Official API | https://fcdb.fooddata.dk/api (release 11; `releaseName=FCDB v6.1 - May 2026`) |
| Version / date | FCDB v6.1 — May 2026 (release 11; no exact publication day in the API metadata, so `publication_date` is left empty) |
| Snapshot date | 2026-12-27 (`sources/DK/api/`; refetched from the same API on 2026-12-29 and verified byte-identical against the pre-generated chunks) |
| Foods in this directory | **1,390** |
| Nutrient values in this directory | **137,763** |
| Distinct nutrient (name, unit) pairs | **220** |
| Chinese food-name translation | 1,390 rows; Q1=1,275 / Q2=115 / Q3=0 |

## Required attribution

**Marija Langwagen, Jette Jakobsen and Anders Poulsen: The Danish Food Composition Database, version 6.1, May 2026, National Food Institute, Technical University of Denmark. https://doi.org/10.11583/DTU.32312844**

This attribution does not imply that DTU, the National Food Institute, the
authors, or any other institution endorses this repository, its translations,
or any product or service. This repository is not affiliated with, sponsored
by, or endorsed by DTU, the National Food Institute, or the authors.

## Metadata notes

- `food_id = 208-FCDB-<id>`: ISO 3166-1 numeric `208` + dataset code `FCDB` +
  the Frida API food `id`, stored as text. Examples: `208-FCDB-1`
  (`Jordbær, rå` / Strawberry, raw), `208-FCDB-2396` (`Karrysuppe, dybfrost`
  / Curry soup, frozen). The 1,390 IDs preserve the `foods.json` source order
  and are unique.
- `source_database=FCDB (Denmark)`, `countries=DK`, `name_language=da`.
- `food_name` is the source `nameDanish` (trimmed). English names, Danish and
  English synonyms, source food-group names and scientific names from
  `foodDetails.jsonl.gz` were used only as translation context and are not
  carried into the final CSVs.
- `food_category_id` is empty: the Frida food-group hierarchy (141 records in
  `foodGroups.json`; group and parent-group names in `foodDetails.jsonl.gz`)
  identifies source groups, not harmonized Food Info category IDs.
- `publication_date` is empty in both `foods.csv` and
  `translation/foods_zh.csv`. The API gives only the release label
  `FCDB v6.1 - May 2026`; no exact publication day is stated, so no date is
  guessed. The version label is recorded in `sources/DK/api/` and in
  `translation/audit/join_stats.json` (`release_name`).
- `nutrient_count` is recomputed from emitted `food_nutrients.csv` rows:
  32–171 (mean 99.11).

## Source snapshot and structure

The Frida official API release 11 snapshot is preserved under `sources/DK/api/`:

| File | Content |
|---|---|
| `foods.json` | 1,390 foods (`id`, `releaseId`, `nameDanish`, `nameEnglish`, descriptions, Danish/English synonyms) |
| `foodGroups.json` | 141 food-group hierarchy records |
| `foodDetails.jsonl.gz` | 1,390 food detail records (group names, synonyms, LanguaL terms, taxonomy, portion sizes, etc.) |
| `foodParameter.professional.jsonl.gz` | 1,390 food nutrient records in the **professional** view (15 parameter groups; 35–174 parameters per food, 226 distinct parameter names across the snapshot; 142,147 source parameter occurrences) |
| `_datacite_doi.json` | DataCite DOI metadata (`10.11583/DTU.32312844`; data files CC BY 4.0, documentation © DTU 2026) |
| `_frida_home.html` | Frida landing page snapshot |
| `CHECKSUMS.sha256` | SHA-256 checksums for the preserved snapshot, chunks and manifest |

Source snapshot SHA-256 (also in `sources/DK/CHECKSUMS.sha256`):

- `api/foods.json`: `745d5966fc8d68d592d1eee294c4a32a44710e0408209197620e86c0f8dcb04c`
- `api/foodDetails.jsonl.gz`: `918727a1c6110c6e4da49b3d9c601daee237b95176541a045c7c41dac6ce661f`
- `api/foodParameter.professional.jsonl.gz`: `e016a8fdfb128f6e728a0c99588df9555695d0535d61cdd831e55af07e573b3d`

The DOI download page (Figshare/DTU) returned 403 in this environment, so the
original XLSX/ODS workbook and the copyright-reserved documentation PDF were
not downloaded; the Frida API snapshot is the exact source of this release
(API release 11 matches `FCDB v6.1 - May 2026`). If the DOI page becomes
accessible, it is recommended to archive the original workbook and cross-check.

## Parsing and join rules

- **Matrix**: every value in the professional view is per 100 g of edible
  portion. No density (`Density`, g/ml) or portion-size conversion is applied.
- **Join**: `foods.json` defines order and IDs; `foodDetails.jsonl.gz`
  (keyed by `id`) provides context/validation (names and groups are checked
  against `foods.json`); `foodParameter.professional.jsonl.gz` (keyed by `id`)
  provides the nutrient values. All three sources have 1,390 records.
- **Flattening**: each food's parameter data (15 parameter groups) is
  flattened; `nameEnglish` and `unitName` are trimmed, and the value is read
  from `value`. Name variants in the API (`cis-beta-Caroten`,
  `25-hydroxy vitamin D3 `, `High molecular weight soluble dietary fibre `,
  `Low molecular weight soluble dietary fibre `) are matched after trimming.
- **Missing / non-numeric**: all 137,763 included cells present a numeric
  `value`; `null`/missing values would be skipped without emitting a row
  (none occurred; `null_values_skipped = 0` in
  `translation/audit/join_stats.json`). No imputation is done.
- **Canonical decimals**: numbers are written as plain decimal strings with no
  scientific notation, thousands separators, trailing zeros, or `-0` (zero is
  `0`); e.g. `161.95358974358976` is kept, `1e-7` → `0.0000001`.
- **Unit conversions (explicit in `scripts/dk/maps/dk_nutrients.csv`)**:
  - amino acids and amino-acid sums: `mg → g` (÷1000, 22 parameter rows;
    exact decimal shift, no float noise);
  - acetic, citric, oxalic, propionic acid: `g → mg` (×1000, 4 parameter rows);
  - all other mapped parameters: `identity` (194 parameter rows, including
    `Vitamin A` in `RE (µg)` → `UG`, `Vitamin E` in `alfa-TE` → `MG` kept as
    an independent DK-only name, and `Niacin equivalent` in `NE` → `MG`).
- **Excluded non-nutrient parameters (6 rows, 4,384 source cells)**: `Waste`
  (%), `Nitrogen conversion factor (Jones)`, `Fatty acid conversion factor`,
  `Density` (g/ml), `pH`, and `Residual` (g). They belong to the source
  `Factors etc.` group and are not emitted as `food_nutrients.csv` rows.
- **Per-food uniqueness and order**: within each food, output rows are in
  `dk_nutrients.csv` mapping order; `(food_id, nutrient_name, unit)` is unique.
- **Duplicate-name handling**: source parameters that co-occur in the same food
  with similar meaning are kept as distinct targets: `Thiamine` (DK-only)
  alongside `Thiamin (Vitamin B1)` → `Thiamin`; `Lactic acid`, `D-lactic acid`
  and `L-lactic acid`; `Vitamin E (alpha-TE)` alongside `alpha-Tocopherol`;
  `Vitamin K2` alongside `Menaquinone 4` (→ `Vitamin K (Menaquinone-4)`) and
  `Menaquinone 5`–`10` (DK-only).

## Nutrient vocabulary (220 pairs)

Of the 220 distinct `(nutrient_name, unit)` pairs: **156** reuse names shared
with the existing JP/KR/CH/CA vocabulary (including pairs first introduced by
JP/CH/KR/CA), and **64** are DK-only (`dk_new`; 43 `confirmed`, 21
`provisional`). Conversion counts: 194 `identity` / 22 `divide_1000` /
4 `multiply_1000`; 6 excluded source parameters are documented in the mapping
only. Mapping details: `scripts/dk/maps/dk_nutrients.csv`; review:
`translation/audit/VOCAB_REVIEW.csv` (local) and `qa_report.md`.

DK-only pairs (64 = 43 confirmed + 21 provisional):

| Nutrient name (EN) | Unit | Chinese name | Status |
|---|---|---|---|
| Aluminum | MG | 铝 | confirmed |
| Arsenic | UG | 砷 | confirmed |
| Ascorbic acid | MG | 抗坏血酸 | confirmed |
| Carbohydrate, available, labelling | G | 可利用碳水化合物（标签值） | provisional |
| Benzoic acid | MG | 苯甲酸 | confirmed |
| Bromide | UG | 溴化物 | confirmed |
| MUFA 18:1 n-12 | G | 单不饱和脂肪酸 18:1 n-12 | provisional |
| MUFA 20:1 n-11 | G | 单不饱和脂肪酸 20:1 n-11 | provisional |
| MUFA 20:1 n-15 | G | 单不饱和脂肪酸 20:1 n-15 | provisional |
| MUFA 20:1 n-9 | G | 单不饱和脂肪酸 20:1 n-9 | provisional |
| Cadaverine | MG | 尸胺 | confirmed |
| Cadmium | UG | 镉 | confirmed |
| Cellulose | G | 纤维素 | confirmed |
| carotene, beta, cis | UG | 顺式-β-胡萝卜素 | confirmed |
| Crude fibre | G | 粗纤维 | confirmed |
| D-lactic acid | G | D-乳酸 | confirmed |
| Dehydroascorbic acid | MG | 脱氢抗坏血酸 | confirmed |
| Dry matter | G | 干物质 | confirmed |
| Energy, labelling (kcal) | KCAL | 能量（标签值） | provisional |
| Energy, labelling (kJ) | kJ | 能量（标签值） | provisional |
| Folate, free | UG | 叶酸（游离） | confirmed |
| Free Sugars | G | 游离糖 | confirmed |
| Soluble dietary fibre, high molecular weight | G | 高分子量可溶性膳食纤维 | provisional |
| Histamine | MG | 组胺 | confirmed |
| Isomalt | G | 异麦芽酮糖醇 | confirmed |
| L-lactic acid | G | L-乳酸 | confirmed |
| Lactic acid | G | 乳酸 | confirmed |
| Lactitol | G | 乳糖醇 | confirmed |
| Lead | UG | 铅 | confirmed |
| Lignin | G | 木质素 | confirmed |
| Soluble dietary fibre, low molecular weight | G | 低分子量可溶性膳食纤维 | provisional |
| Maltitol | G | 麦芽糖醇 | confirmed |
| Menaquinone 10 | UG | 甲萘醌-10 | confirmed |
| Menaquinone 5 | UG | 甲萘醌-5 | confirmed |
| Menaquinone 6 | UG | 甲萘醌-6 | confirmed |
| Menaquinone 7 | UG | 甲萘醌-7 | confirmed |
| Menaquinone 8 | UG | 甲萘醌-8 | confirmed |
| Menaquinone 9 | UG | 甲萘醌-9 | confirmed |
| Mercury | UG | 汞 | confirmed |
| Neutral detergent fibre | G | 中性洗涤纤维 | confirmed |
| Ornithine | G | 鸟氨酸 | confirmed |
| Other fatty acids | G | 其他脂肪酸 | provisional |
| Phenylethylamine | MG | 苯乙胺 | confirmed |
| Protein, labelling | G | 蛋白质（标签值） | provisional |
| Putrescine | MG | 腐胺 | confirmed |
| Rubidium | UG | 铷 | confirmed |
| Serotonin | MG | 5-羟色胺 | confirmed |
| Silicon | MG | 硅 | confirmed |
| Spermidine | MG | 亚精胺 | confirmed |
| Spermine | MG | 精胺 | confirmed |
| Starch/Glycogen | G | 淀粉/糖原 | provisional |
| Sum biogenic amines | MG | 生物胺总量 | provisional |
| Sum disaccharides | G | 二糖总量 | provisional |
| Sum fatty acids below the detection limit | G | 低于检出限脂肪酸总量 | provisional |
| Sum minerals | MG | 矿物质总量 | provisional |
| Sum monosaccharides | G | 单糖总量 | provisional |
| Amino acids, non-essential, total | G | 非必需氨基酸总量 | provisional |
| Sum organic acids | G | 有机酸总量 | provisional |
| Sum sugar alcohols | G | 糖醇总量 | provisional |
| Thiamine | MG | 硫胺素 | confirmed |
| Tin | UG | 锡 | confirmed |
| Tyramine | MG | 酪胺 | confirmed |
| Vitamin E (alpha-TE) | MG | 维生素E（α-生育酚当量） | provisional |
| Xylitol | G | 木糖醇 | confirmed |

## Food-name translation and Q2/Q3 review

- Source Danish food names (`nameDanish`) were translated into Simplified
  Chinese in `translation/foods_zh.csv` (1,390 rows): Q1=1,275, Q2=115, Q3=0.
  The pre-generated translation chunks (3 chunks, 464 + 463 + 463 rows) and
  their filled copies are preserved in `sources/DK/chunks/` and
  `sources/DK/chunks/out/`; terminology is in `sources/DK/TERMINOLOGY.md`.
- Q2/Q3 rows are listed in `translation/Q2_Q3_REVIEW.csv` (115 Q2 rows, 0 Q3).
  The Q2 review ledger is `translation/audit/Q2_REVIEW_RESOLVED.csv`
  (`keep_Q2` for all 115 rows; reasons and sources recorded), initial snapshot
  in `translation/audit/Q2_REVIEW.csv`, phrase consistency in
  `translation/audit/phrase_consistency.csv`, and the QA report in
  `translation/audit/qa_report.md`.

## Known limitations

- The original XLSX/ODS workbook and the official documentation PDF could not
  be downloaded (DOI page returned 403); the Frida API release 11 snapshot is
  used instead and matches the pre-generated chunks exactly.
- No exact publication date is given by the API (only `FCDB v6.1 - May 2026`);
  `publication_date` is therefore empty, consistent with the project's rule not
  to guess dates.
- The API contains two spellings of thiamin (`Thiamine` and
  `Thiamin (Vitamin B1)`), three lactic-acid forms, and several label-derived
  energy/protein/carbohydrate values; all are kept as distinct nutrient names
  in the mapping to avoid dropping source information (64 DK-only names).
- `cis-beta-Caroten` is kept as the mapping source name for the cis-β-carotene
  parameter; its target nutrient name is `carotene, beta, cis`.
- No household portion sizes are included in the harmonized schema; they remain
  in the source snapshot only.

## Files in this directory

- `foods.csv` - one row per food (1,390 rows).
- `food_nutrients.csv` - long format, one row per (food, nutrient) (137,763 rows, 220 pairs).
- `translation/foods_zh.csv` - Chinese food-name translation (1,390 rows).
- `translation/food_nutrients_zh.csv` - Chinese nutrient-name and unit translation (137,763 rows).
- `translation/Q2_Q3_REVIEW.csv` - Q2/Q3 review list (115 Q2 rows, 0 Q3).
- `SOURCE.md` - this attribution note.
- `LICENSE` - licence and attribution terms.