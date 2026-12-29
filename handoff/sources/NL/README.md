# NL — NEVO / Nederlands Voedingsstoffenbestand（RIVM）— 原始数据待下载

- 数据集：**NEVO-online versie 2025/9.0**（Nederlands Voedingsstoffenbestand）
- 发布机构：RIVM（荷兰国家公共卫生与环境研究所）
- 官方页面：https://www.rivm.nl/nevo
- 下载表单：https://www.rivm.nl/form/nevo-online-gegevensbestand-2 （需勾选同意版权与免责声明）
- 元数据记录：https://data.overheid.nl/dataset/nederlands-voedingsstoffenbestand3
- 许可：**CC BY 4.0**（data.overheid.nl 与 RIVM 版权页均标注）；推荐引用：`Nederlands Voedingsstoffenbestand, NEVO-online versie 2025/9.0`
- 规模（官方/门户描述）：约 2,300 条食物、130+ 营养素；每 100 g 可食部的宏量营养素、脂肪酸、维生素、矿物质；以通用食物为主、不含品牌食品；下载包为 zip（说明 PDF + XLSX + CSV）。

## 当前下载状态：**被网络阻塞，尚未取得原始数据**

- 截至 2026-12-27，`www.rivm.nl` 与 `nevo-online.rivm.nl` 在当前环境直连超时/连接被关闭；本地代理 TLS 握手失败；Google Translate HTML 代理可读取页面，但对下载表单 POST 返回 400（不能代为提交条款表单）。因此尚未下载 NEVO zip，也没有生成切片。
- 已保存的元数据快照：`_data_overheid_dataset.json`、`_data_overheid_rdf.xml`（均指向 RIVM 的下载页面；明确标注 CC BY 4.0）。
- 后续任务：在可访问 RIVM 的网络中打开 `https://www.rivm.nl/nevo` / 下载表单，同意 CC BY 4.0 条款后下载 zip 到 `sources/NL/`，核对版本 2025/9.0、食物数与 130+ 营养素（至少能量/蛋白/脂肪/碳水），再运行 `scripts/nl/build_chunks.js` 生成 `NL-chunk-*.csv` 并更新本 README 与 `CHECKSUMS.sha256`。
- 计划中已预留分支 `feat/nl-nevo`；在原始数据取得前，本目录仅作为待办占位，不进入翻译或建库。
