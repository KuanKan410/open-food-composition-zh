# 七库 Q2 翻译二次复核修复报告

**日期：** 2026-12-20  
**基线：** `origin/main` @ `f025028`  
**分支：** `fix/q2-translation-fixes`  

## 目标

以 `origin/main`（f025028，Q2 剩余 3,729 条）为基线，对七库全部 Q2 食物名逐条复核，**实际修复错译与未译的中文译名**（修改 `food_name_zh` 内容），而非简单改标签增加 Q1 数量。

## 方法

每条 Q2 给出四类决策之一（逐条写入 `FIX_LOG.csv` 的 `decision` / `fix_basis` 列）：

| decision | 含义 | 结果 |
|---|---|---|
| `fix_untranslated` | 补译未译的源语言术语（`food_name_zh` 实际改写） | 升 Q1，note 写修订依据 |
| `fix_mistranslation` | 纠正错译（`food_name_zh` 实际改写） | 升 Q1，note 写修订依据 |
| `verify_ok` | 逐条对照原文核验现有译名准确 | 升 Q1（fix_basis 记核验依据） |
| `keep_q2` | 品牌名、无通行中文名、品种名等合理保留原文 | 维持 Q2 |

## 结果总览

| 数据库 | Q1 前 | Q2 前 | Q1 后 | Q2 后 | Q1 占比 |
|---|---:|---:|---:|---:|---:|
| USDA | 12,212 | 1,446 | 13,557 | 101 | 99.3% |
| AUSNUT | 3,551 | 184 | 3,667 | 68 | 98.2% |
| Ciqual | 2,320 | 1,122 | 3,330 | 112 | 96.7% |
| CoFID | 2,750 | 136 | 2,886 | 0 | 100.0% |
| MEXT | 2,500 | 38 | 2,514 | 24 | 99.1% |
| RDA | 2,678 | 688 | 2,689 | 677 | 79.9% |
| FSVO | 1,131 | 115 | 1,157 | 89 | 92.9% |
| **合计** | **27,142** | **3,729** | **29,800** | **1,071** | **96.5%** |

## 决策分布

| 数据库 | fix_untranslated | fix_mistranslation | verify_ok | keep_q2 | 合计 |
|---|---:|---:|---:|---:|---:|
| USDA | 62 | 27 | 1256 | 101 | 1446 |
| AUSNUT | 0 | 0 | 116 | 68 | 184 |
| Ciqual | 6 | 0 | 1004 | 112 | 1122 |
| CoFID | 0 | 0 | 136 | 0 | 136 |
| MEXT | 0 | 0 | 14 | 24 | 38 |
| RDA | 0 | 0 | 11 | 677 | 688 |
| FSVO | 0 | 0 | 26 | 89 | 115 |
| **合计** | **68** | **27** | **2563** | **1071** | **3729** |

## 实际改译（95 条）

`fix_untranslated` + `fix_mistranslation` 共 95 条，均实际改写了 `food_name_zh`：

| 库 | food_id | 原译 | 改译 | 依据 |
|---|---|---|---|---|
| USDA | 840-USDA-167526 | 面包，萨尔瓦多甜奶酪（quesadilla salvadorena） | 面包，萨尔瓦多甜奶酪（萨尔瓦多甜奶酪饼） | 补译 quesadilla salvadorena（萨尔瓦多甜奶酪饼） |
| USDA | 840-USDA-167527 | 面包，磅蛋糕型，pan de torta salvadoran | 面包，磅蛋糕型，萨尔瓦多磅蛋糕面包 | 补译西班牙语面包名 pan de torta salvadoran |
| USDA | 840-USDA-167620 | 茶，苔原，香草和 laborador 混合（阿拉斯加原住民） | 茶，苔原，香草和 拉布拉多 混合（阿拉斯加原住民） | 补译 laborador（拉布拉多茶） |
| USDA | 840-USDA-167790 | Naranjilla（lulo）果肉，冷冻，未加糖的 | 露露果（Naranjilla）果肉，冷冻，未加糖的 | 补译 Naranjilla/lulo（露露果） |
| USDA | 840-USDA-167935 | 面包，pan dulce，甜酵母面包 | 面包，墨西哥甜面包，甜酵母面包 | 补译 pan dulce（墨西哥甜面包） |
| USDA | 840-USDA-167972 | 糖果，奶油苏打糖 | 糖果，黄油太妃糖 | butterscotch 应为黄油太妃糖 |
| USDA | 840-USDA-167980 | 糖果，糖果涂层，奶油苏打糖 | 糖果，糖果涂层，黄油太妃糖 | butterscotch 应为黄油太妃糖 |
| USDA | 840-USDA-168523 | 芥蓝，熟的，煮的，沥干的，加盐 | 羽衣甘蓝，熟的，煮的，沥干的，加盐 | collards 应为羽衣甘蓝（非芥蓝） |
| USDA | 840-USDA-168524 | 芥蓝，冷冻，切碎，熟的，煮的，沥干的，加盐 | 羽衣甘蓝，冷冻，切碎，熟的，煮的，沥干的，加盐 | collards 应为羽衣甘蓝（非芥蓝） |
| USDA | 840-USDA-168566 | 墨西哥番茄，生的 | 墨西哥酸浆，生的 | tomatillo 为墨西哥酸浆 |
| USDA | 840-USDA-168572 | 卷心菜，纳帕，熟的 | 大白菜，熟的 | napa 为 napa cabbage（大白菜） |
| USDA | 840-USDA-168604 | 种子，芝麻酱，tahini，籽粒类型未指定 | 种子，芝麻酱，籽粒类型未指定 | 删去已由芝麻酱对译的重复外文 tahini |
| USDA | 840-USDA-168841 | 浇头，奶油苏打糖或焦糖 | 浇头，黄油太妃糖或焦糖 | butterscotch 应为黄油太妃糖 |
| USDA | 840-USDA-168863 | 零食，玉米片，低脂，用 olestra 制成，纳乔芝士 | 零食，玉米片，低脂，用 奥利斯特拉 制成，纳乔芝士 | 补译 olestra（奥利斯特拉） |
| USDA | 840-USDA-168864 | 零食，薯片，由干土豆制成，无脂，用 olestra 制成 | 零食，薯片，由干土豆制成，无脂，用 奥利斯特拉 制成 | 补译 olestra（奥利斯特拉） |
| USDA | 840-USDA-169406 | 种子，芝麻酱，tahini，由未烘烤籽粒制成（非化学法去种皮） | 种子，芝麻酱，由未烘烤籽粒制成（非化学法去种皮） | 删去已由芝麻酱对译的重复外文 tahini |
| USDA | 840-USDA-169410 | 种子，芝麻酱，tahini，由生籽粒和石磨制成 | 种子，芝麻酱，由生籽粒和石磨制成 | 删去已由芝麻酱对译的重复外文 tahini |
| USDA | 840-USDA-169684 | 零食，薯片，无脂，用 olestra 制成 | 零食，薯片，无脂，用 奥利斯特拉 制成 | 补译 olestra（奥利斯特拉） |
| USDA | 840-USDA-169694 | 玉米粉，masa，强化，白 | 玉米粉，玉米面，强化，白 | 补译 masa（玉米面/玉米粉） |
| USDA | 840-USDA-169696 | 玉米粉，masa，未强化，白 | 玉米粉，玉米面，未强化，白 | 补译 masa（玉米面/玉米粉） |
| USDA | 840-USDA-169749 | 玉米粉，黄，masa，强化 | 玉米粉，黄，玉米面，强化 | 补译 masa（玉米面/玉米粉） |
| USDA | 840-USDA-169996 | 芥蓝，冷冻，切碎，熟的，煮的，沥干的，无盐 | 羽衣甘蓝，冷冻，切碎，熟的，煮的，沥干的，无盐 | collards 应为羽衣甘蓝（非芥蓝） |
| USDA | 840-USDA-170189 | 种子，芝麻酱，tahini，由烘烤籽粒制成（最常见类型） | 种子，芝麻酱，由烘烤籽粒制成（最常见类型） | 删去已由芝麻酱对译的重复外文 tahini |
| USDA | 840-USDA-170245 | 零食，玉米基，挤压膨化，脆片，烧烤味，用强化 masa 粉制成 | 零食，玉米基，挤压膨化，脆片，烧烤味，用强化 玉米面 粉制成 | 补译 masa（玉米面） |
| USDA | 840-USDA-170256 | 零食，玉米片，纳乔味，用强化 masa 粉制成 | 零食，玉米片，纳乔味，用强化 玉米面 粉制成 | 补译 masa（玉米面） |
| USDA | 840-USDA-170404 | 菊苣，witloof，生的 | 比利时菊苣，生的 | 补译 witloof（比利时菊苣） |
| USDA | 840-USDA-170406 | 芥蓝，生的 | 羽衣甘蓝，生的 | collards 应为羽衣甘蓝（非芥蓝） |
| USDA | 840-USDA-170407 | 芥蓝，熟的，煮的，沥干的，无盐 | 羽衣甘蓝，熟的，煮的，沥干的，无盐 | collards 应为羽衣甘蓝（非芥蓝） |
| USDA | 840-USDA-170408 | 芥蓝，冷冻，切碎，未制备 | 羽衣甘蓝，冷冻，切碎，未制备 | collards 应为羽衣甘蓝（非芥蓝） |
| USDA | 840-USDA-170592 | 坚果，松子，pinyon，干的 | 坚果，松子，矮松籽，干的 | 补译 pinyon（矮松籽） |

（完整 95 条改译与 3,729 条全部决策见同目录 `FIX_LOG.csv`。）

## 校验

- 行数不变：七库 `foods_zh.csv` 行数均未变化（USDA 13,658 / AUSNUT 3,735 / Ciqual 3,442 / CoFID 2,886 / MEXT 2,538 / RDA 3,366 / FSVO 1,246）。
- 数值保真：amount_per_100g 与 unit 0 差异；未改 `food_nutrients_zh.csv`。
- 跨库术语一致：0 不一致。
- `Q2_Q3_REVIEW.csv` 已按 `foods_zh.csv` 的 Q2 行重生成，七库逐一 1:1 一致。
- 二次审计（`audit/reports/audit_details.csv`）：行数一致；latin_residue 由复查前下降（USDA 1,184→1,178；Ciqual 91→85）。

## 文件

- 分支 `fix/q2-translation-fixes`（基于 `f025028`）只含纯净文件：
  七库 `translation/foods_zh.csv` + `translation/Q2_Q3_REVIEW.csv`、`README.md`、`DATA_DICTIONARY.md`、韩/瑞 `SOURCE.md`。
- 过程文件在审计分支 `secondary-audit` 的 `q2-fix-process/`（工作台账、决策脚本、`FIX_LOG.csv` 等）。

## 复现

审计分支工作树 `secondary-audit/q2-fix-process/` 下有：`extract_q2_working.py` → 各 `decide_*.py` → `apply_q2_working.py` / `regen_review.py` / `check_decisions.py`。
