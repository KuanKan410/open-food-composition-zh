# DK 食物名中文化 — 术语与本地模型草稿校订指南

本表配合 `sources/TRANSLATION_HANDOFF.md`、`sources/DK/README.md` 和 `docs/superpowers/plans/2026-12-27-dk-fcdb.md` 使用。源语言为丹麦语（`food_name_da`），切片同时保留英文名 `food_name_en`、丹麦语/英语同义词、食物组和科学名。

**本地 Hy-MT2-1.8B 试点约定**：官方语言列表不含丹麦语，机器草稿对北欧语言直接翻译会严重误译；因此模型只以 `food_name_en` 生成 `food_name_zh` 草稿，Agent 必须对照 `food_name_da`（及同义词、组名、学名）逐条校订，不能把草稿直接当最终译文。

## 0. 通用规则

1. 只改 `food_name_zh`、`quality_grade`、`note`；保护列逐字符不变，不改行序、`food_id`。
2. 主核对依据：`food_name_da` 与 `food_name_en` 必须语义一致；若英文名与丹麦语名含义不同，以丹麦语/同义词/组名/学名为准，并在 `note` 说明。
3. 中文名使用全角 `，` 连接成分、全角 `（）` 括注；不添加原文没有的信息；数字、百分比、`fidm`、级别等保留原数值。
4. 同一库内 `food_name_zh` 必须唯一；冲突时用最小必要限定词区分并在 `note` 说明。
5. Q1=可确定规范中文名；Q2=品牌/专有商品名、保留原文/未通行音译、无通行中文名、描述性意译、歧义或疑似笔误（必须写单行 `note`）；Q3=无法确定（必须 `note`，尽量避免）。

## 1. 锁定状态/加工词

| English（模型输入） | 中文 | 丹麦语参考 |
|---|---|---|
| `raw` | 生的 | `rå`、`råt` |
| `cooked` | 熟制 | `kogt`、`tilberedt`（按英文列优先） |
| `roasted` | 烤制 | `stegt`、`ovnstegt`（按英文列） |
| `baked` | 烘焙 | `bagt`、`ovnbagt` |
| `broiled` / `grilled` | 炙烤 | `grillet` |
| `fried` | 油炸 | `friturestegt` / `stegt`（以英文列为准） |
| `pan-fried` | 煎制 | `pandestegt` |
| `boiled` | 水煮 | `kogt` |
| `steamed` | 蒸制 | `dampet` |
| `braised` | 炖制 | `braiseret` / `langtidsstegt` |
| `stewed` | 炖煮 | `stuvet` |
| `heated` | 加热 | `opvarmet` |
| `smoked` | 熏制 | `røget` |
| `pickled` | 腌渍 | `syltet` |
| `dried` | 干制 | `tørret` |
| `frozen` | 冷冻 | `frossen` / `dybfrost` |
| `canned` | 罐头 | `konserves` / `hermetisk` |
| `unprepared` | 未调制 | `utilberedt` |
| `prepared` | 调制 | `tilberedt` |
| `homemade` | 自制 | `hjemmelavet` |
| `commercial` | 市售 | `industrielt` / `handelsvare` |
| `plain` | 原味 | `naturel` |
| `with salt` / `salt added` | 加盐 | `tilsat salt` |
| `unsalted` | 无盐添加 | `uden salt` |
| `reduced fat` / `low fat` | 减脂 / 低脂 | `fedtfattig` |
| `fat free` | 无脂 | `fedtfri` |
| `reduced sodium` / `low sodium` | 减钠 / 低钠 | `mindre natrium` / `natriumfattig` |
| `sweetened` / `unsweetened` | 加糖 / 无糖 | `sødet` / `usødet` |
| `no added sugar` | 无添加糖 | `uden tilsat sukker` |
| `ready to eat` / `ready-to-eat` / `ready-to-serve` | 即食 | `spiseklar` / `serveringsklar` |
| `ready-to-drink` | 即饮 | `drikkeklar` |
| `all varieties` / `unspecified` / `uspec.` | 所有品种 / 未指定 / 平均值 | `uspec.`、`uspecificeret`；按英文列语境译（如 average values → 平均值） |
| `conventional` | 常规 | `konventionel` |
| `organic` | 有机 | `økologisk` |
| `fidm` | 保留 `fidm` | 干物质脂肪，如 `50 % fidm` → `50% fidm` |

- 英文尾词为 `raw`、`cooked`、`fried` 等时，中文名必须包含对应锁定词，不译「生食」「生品」「炸食」「烹制而成」等。
- 模型草稿中的「土耳其」等明显误译必须按丹麦语/食物组纠正。

## 2. 常见食物词（模型校订对照）

- 水果：jordbær 草莓、æble 苹果、banan 香蕉、pære 梨、rabarber 大黄、solbær 黑醋栗、ribs 红醋栗、blåbær 蓝莓、hindbær 覆盆子、jordbær 草莓、kirsebær 樱桃、appelsin 橙、citron 柠檬、vindrue 葡萄、figen 无花果、daddel 椰枣、kiwi 猕猴桃、mango 芒果、ananas 菠萝、melon 甜瓜、vandmelon 西瓜。
- 蔬菜：kartoffel 马铃薯、tomat 番茄、agurk 黄瓜、løg 洋葱、hvidløg 大蒜、gulerod 胡萝卜、persille 欧芹、selleri 芹菜、blomkål 花椰菜、broccoli 西兰花、grønkål 羽衣甘蓝、kinakål 大白菜、rødkål 紫甘蓝、hvidkål 卷心菜、spinat 菠菜、salat 生菜、peberfrugt 甜椒、squash 南瓜/西葫芦（按丹麦语及组名）、majs 玉米、majskolbe 玉米棒、rødbede 甜菜根、ærter 豌豆、bønner 豆类、voksbønner 蜡豆、spidskål 尖头卷心菜、rosenkål 抱子甘蓝、porre 韭葱、champignon 蘑菇、asparges 芦笋。
- 谷物/面包/烘焙：hvede 小麦、rug 黑麦、havre 燕麦、byg 大麦、ris 大米、majs 玉米、mel 面粉、fuldkorn 全谷物、grahamsmel 全麦粉、rugbrød 黑麦面包、hvedebrød 小麦面包、wienerbrød 丹麦糕点、kanelsnegl 肉桂卷、kage 蛋糕、småkager 曲奇/小饼干、knækbrød 脆面包、cornflakes 玉米片、müsli 什锦燕麦片、pasta 意大利面、nudler 面条。
- 乳品/蛋：mælk 牛奶、sødmælk 全脂牛奶、letmælk 低脂牛奶、skummetmælk 脱脂牛奶、fløde 奶油、piskefløde 搅打奶油、yoghurt 酸奶、ymer 丹麦酸奶（ymer）、ost 奶酪、smør 黄油、margarine 人造黄油、æg 鸡蛋、æggehvide 蛋清、æggeblomme 蛋黄。
- 肉/鱼/水产：kød 肉、oksekød 牛肉、svinekød 猪肉、kylling 鸡肉、kalkun 火鸡肉、lam 羊肉、kalv 犊牛肉、medister 猪肉香肠（medister）、pølse 香肠、salami 萨拉米香肠、skinke 火腿、lever 肝、kråse 鸡胗、torsk 鳕鱼、laks 三文鱼、makrel 鲭鱼、sild 鲱鱼、tun 金枪鱼、rødspætte 鲽鱼、fiskefilet 鱼柳、rejer 虾、muslinger 贻贝、krabbe 蟹、hummer 龙虾、kaviar 鱼子酱。
- 其他：olie 油、sukker 糖、honning 蜂蜜、sirup 糖浆、eddike 醋、soja 酱油、salt 盐、krydderi 香料/调味料、kaffe 咖啡、te 茶、vin 葡萄酒、øl 啤酒、sodavand 汽水、vand 水、chokolade 巧克力、nødder 坚果、mandler 杏仁、valnødder 核桃、sesamfrø 芝麻、hasselnødder 榛子、jordnødder 花生、kokos 椰子。

## 3. 锁定示例（必须逐字符采用）

| food_id | 丹麦语 / English | 锁定中文名 | grade |
|---|---|---|---|
| 208-FCDB-1 | Jordbær, rå / Strawberry, raw | 草莓，生的 | Q1 |
| 208-FCDB-2 | Æble, uspec., råt / Apple, raw, all varieties | 苹果，生的，所有品种 | Q1 |
| 208-FCDB-3 | Banan, rå / Banana, raw | 香蕉，生的 | Q1 |
| 208-FCDB-4 | Kartoffel, uspec., rå / Potato, raw | 马铃薯，生的 | Q1 |
| 208-FCDB-6 | Sødmælk, konventionel (ikke-økologisk) / Milk, whole, konventional (not organic), 3.5 % fat | 牛奶，全脂，常规（非有机），3.5% 乳脂 | Q1 |
| 208-FCDB-8 | Persille, rå / Parsley, raw | 欧芹，生的 | Q1 |
| 208-FCDB-10 | Rabarber, rå / Rhubarb, raw | 大黄，生的 | Q1 |
| 208-FCDB-11 | Solbær, rå / Currant, black, raw | 黑醋栗，生的 | Q1 |
| 208-FCDB-12 | Yoghurt naturel, sødmælk / Yogurt plain, whole milk | 酸奶，原味，全脂牛奶 | Q1 |
| 208-FCDB-14 | Blomkål, uspecificeret, rå / Cauliflower, all varieties, raw | 花椰菜，所有品种，生的 | Q1 |
| 208-FCDB-20 | Voksbønner, rå / Beans, wax, raw | 豆类，蜡豆，生的 | Q1 |
| 208-FCDB-23 | Grønkål, rå / Kale, raw | 羽衣甘蓝，生的 | Q1 |
| 208-FCDB-31 | Majskolbe, rå / Sweetcorn, on-the-cob, raw | 甜玉米，带棒，生的 | Q1 |
| 208-FCDB-38 | Peberfrugt, rød, rå / Pepper, sweet, red, raw | 甜椒，红色，生的 | Q1 |
| 208-FCDB-56 | Squash, rå / Squash, raw | 南瓜，生的 | Q1 |
| 208-FCDB-61 | Grahamsmel, fuldkornshvedemel / Wheat, flour, wholemeal | 全麦小麦粉 | Q1 |
| 208-FCDB-72 | Torsk, filet, rå / Cod, fillet, raw | 鳕鱼，鱼柳，生的 | Q1 |
| 208-FCDB-279 | Wienerbrød, kanelsnegl / Danish pastry, cinnamon roll | 丹麦糕点，肉桂卷 | Q1 |
| 208-FCDB-474 | Knude, rå / Burbot, raw | 江鳕，生的 | Q1 |
| 208-FCDB-573 | Kinakål, rå / Cabbage, Chinese, raw | 大白菜，生的 | Q1 |
| 208-FCDB-682 | Kråse, kylling, rå / Gizzard, chicken, raw | 鸡胗，生的 | Q1 |

## 4. 模型草稿校订流程

1. 读取 `sources/DK/translation/mt_drafts/DK-chunk-NN.draft.csv`（模型按 `food_name_en` 生成草稿，`quality_grade`/`note` 为空）。
2. 对照输入切片和本术语表逐条检查：
   - 语义错误/误译（如 `Turkey`→土耳其、`Squash`→壁球、`Currant`→葡萄干）；
   - 锁定状态词（`raw`→生的等）；
   - 标点（改用全角 `，`、`（ ）`，不要用 `、` 连接原文成分）；
   - 数字、`%`、`fidm`、品种/等级保留；
   - 品牌/专名保留原文并记 Q2；
   - 全库重名（`food_name_zh` 唯一）。
3. 填写 `quality_grade` 与 `note`，将最终行写回对应 `sources/DK/chunks/out/DK-chunk-NN.csv`。
4. 草稿是起点，不是最终译文；Q1/Q2/Q3 和 `note` 必须由 Agent 复核决定。
