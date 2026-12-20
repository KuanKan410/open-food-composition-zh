# 七库翻译二次审计报告

审计日期：2026-12-19

审计范围：7 个数据库，30,871 条食物名，1,959,710 行营养素

审计模式：纯自动化全量扫描，仅报告不改数据

## 各库审计结果

| 数据库 | 发现数 | 关键问题 |
|---|---|---|
| USDA | 2 | duplicate_name_zh; latin_residue |
| AUSNUT | 1 | latin_residue |
| Ciqual | 2 | duplicate_name_zh; latin_residue |
| CoFID | 2 | duplicate_name_zh; latin_residue |
| MEXT | 1 | latin_residue |
| RDA | 1 | latin_residue |
| FSVO | 1 | latin_residue |

## 跨库术语一致性


---
*本报告由自动化审计脚本生成，不修改任何翻译数据。*