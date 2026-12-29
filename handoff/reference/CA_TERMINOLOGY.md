# CA 英文食物名中文化 — 术语与风格指南（TERMINOLOGY）

本表配合 [../TRANSLATION_HANDOFF.md](../TRANSLATION_HANDOFF.md)、[README.md](README.md) 和 [CH/TERMINOLOGY.md](../CH/TERMINOLOGY.md) 使用，约束 `sources/CA/chunks/CA-chunk-01..12.csv`（Canadian Nutrient File 2026，5,993 条）的简体中文译名。目标：**英文原文语义完整、中文食品名自然、跨切片用词一致、不添加原文没有的信息**。

## 0. 使用规则（必读）

1. **只填三列**：只写 `food_name_zh`、`quality_grade`、`note`；前 12 列（`seq`…`scientific_name`）逐字符不变；不改输入文件、不增删行、不改行序。
2. **主翻译列**：以 `food_name_en` 为翻译原文；`food_name_fr`、`alternate_name_en`、`food_group_en`、`food_source_en`、`scientific_name` 只作判断语境参考，不修改。
3. **标点与格式**：中文名内部使用全角逗号 `，` 连接原文的描述成分；括号用全角 `（）`；斜杠 `/` 可保留为半角斜杠；原文中的数字、百分比、尺寸、等级、酒精度、乳脂率（`M.F.`）等数值与符号原样保留（如 `2% 乳脂`、`30 vol%`）。`trim` 表示修整脂肪厚度，统一写为全角括号形式：`3mm (1/8) trim` → `3mm（1/8）修整`，`0mm (0)` → `0mm（0）`；不得输出半角括号。食品安全国家标准或化学名称中的半角符号（如 `β-`、`n-3`、`18:1`）按惯用写法保留。
4. **顺序**：按英文原名从左到右翻译，避免随意重排。原文括号内的说明译为全角括号并放在对应位置之后。
5. **不增不减**：不要补充原文没有的品牌、产地、加工方式、营养声称或品种名；不要把分类说明（如 `alternate_name_en`）并入中文名。
6. **同名禁止**：库内 5,993 条 `food_name_zh` 必须唯一（允许与其他库重复）。不同英文名若直译后相同，须加最小必要的限定词区分（部位、状态、规格、括号内原名等），并在 `note` 说明；不要靠改动原文语义来避免重名。
7. **末尾/关键状态词优先按第 1 节统一译法**。原文没有状态词时不要强行添加。
8. **Q1/Q2/Q3**：
   - `Q1`：可直接确定规范中文名，包括常规加工/状态描述、广泛通行的中文名或已确立音译。`note` 可留空；若保留专名/缩写或采用特定惯例，可在 `note` 简短说明。
   - `Q2`：品牌/专有商品名、保留原文或未通行音译、无通行中文名的物种/地方食品、描述性意译、原文歧义或疑似笔误。**每条必须写简短中文 `note`**，说明原因或处理方式。
   - `Q3`：无法确定、必须人工核定；尽量避免，每条必须写 `note` 说明待决问题。
   - 不确定就 `Q2` + `note`，不要硬猜；品牌名即使其余部分完全可译，整条也记 `Q2`。
9. **品牌与专名**：品牌/产品系列名保留原文（如 `Kellogg's`、`Special K`、`M&M's`、`President's Choice`、`Nature's Path`、`Quaker`、`General Mills`、`Post`；餐厅/产品名同理），其余成分照常翻译，整条记 `Q2` 并写 `note`。不要给品牌生造不通行的中文名。物种拉丁名无需写入中文名（除非原文中文名使用该名或确需区分）。
10. **原文笔误/多语残留**：按语义纠正翻译，不照抄错拼，必要时在 `note` 记「原文 X 疑为 Y 的笔误」。常见：`yogourt`=yogurt（酸奶）、broiler=肉鸡、`M.F.`=milk fat（乳脂）、`flesh and skin`=薯肉和薯皮、`sulphured`=硫处理、`solids and liquid`=固液均含、`all classes`=所有类别。
11. **参考既有译名**：可参考 `repo/USDA/translation/foods_zh.csv`、`repo/SwissFoodCompositionDatabase（7.1）/translation/foods_zh.csv` 等既有译法，但以本术语表和最终 QA 为准；不要照搬不一致的旧译（如「熟的」「炸的」）。
12. **术语示例与最终数据一致**：第 4 节示例是锁定译名，必须逐字符采用；若 QA 后续修订，将同步更新本表与测试。

## 1. 锁定高频状态/加工词

| English | 中文 | 说明/示例 |
|---|---|---|
| `raw` | 生的 | 最高频状态词；`Rhubarb, raw` → 大黄，生的 |
| `cooked` | 熟制 | 不译「熟的」；`Chicken, ..., cooked` → 鸡肉，…，熟制 |
| `roasted` | 烤制 | `Game meat, ..., roasted` → 野味，…，烤制 |
| `baked` | 烘焙 | `Potato, ..., baked` → 马铃薯，…，烘焙 |
| `broiled` | 炙烤 | 明火/上火烤；`Fish, ..., broiled` → 鱼，…，炙烤 |
| `baked or broiled` | 烘焙或炙烤 | 原文并列时保留两种做法 |
| `toasted` | 烤制 | 面包/谷物烤制语境；`Bread, ..., toasted` → 面包，…，烤制 |
| `fried` | 油炸 | 一般 `fried`；`Chicken, ..., fried` → 鸡肉，…，油炸 |
| `pan-fried` | 煎制 | 平底锅煎；与 `fried` 区分 |
| `breaded and fried` | 裹面包屑油炸 | 顺序对应原文 |
| `boiled` | 水煮 | `Broccoli, boiled, drained` → 西兰花，水煮，沥干 |
| `steamed` | 蒸制 | `Sweet potato leaves, steamed` → 甘薯叶，蒸制 |
| `boiled or steamed` | 水煮或蒸制 | 原文并列 |
| `braised` | 炖制 | 肉类焖炖；`Beef, ..., braised` → 牛肉，…，炖制 |
| `stewed` | 炖煮 | 与 `braised` 区分；`Chicken, ..., stewed` → 鸡肉，…，炖煮 |
| `simmered` | 文火炖煮 | 小火慢煮；`Turkey, ..., simmered` → 火鸡肉，…，文火炖煮 |
| `heated` | 加热 | `Frozen entree, ..., heated` → 冷冻主菜，…，加热 |
| `microwaved` | 微波加热 | |
| `smoked` | 熏制 | |
| `cured` | 腌制 | 肉制品语境 |
| `pickled` | 腌渍 | `Eggplant, pickled` → 茄子，腌渍 |
| `dried` | 干制 | 水果/蔬菜/肉干等；`dried` 与 `dehydrated` 区分 |
| `dehydrated` | 脱水 | |
| `frozen` | 冷冻 | `Frozen entree` 中的 `Frozen` 也译「冷冻」 |
| `canned` | 罐头 | 放在对应成分后；`canned, drained` → 罐头，沥干 |
| `unprepared` | 未调制 | 冷冻/干制食品未制备状态 |
| `prepared` | 调制 | 复合/冲调语境；`prepared with whole milk` → 以全脂牛奶调制 |
| `ready-to-serve` | 即食 | |
| `ready to eat` | 即食 | `Cereal, ready to eat` → 即食谷物 |
| `ready-to-drink` | 即饮 | |
| `homemade` | 自制 | |
| `commercial` | 市售 | |
| `restaurant prepared` | 餐厅制作 | |
| `all stages` | 各阶段 | 婴儿食品 |
| `commercial` / `restaurant prepared` | 市售 / 餐厅制作 | 两者不同，不互换 |

## 2. 高频描述词与结构

| English | 中文 | 备注 |
|---|---|---|
| `plain` | 原味 | 风味语境；配方语境可按语义用「无添加」 |
| `regular` | 常规 | 如常规配方/常规浓度 |
| `light` | 清淡/低脂/低热量（按语境） | 若明确 `light syrup` 则「淡糖浆」；若为低脂/低热量产品按语境译并在 `note` 说明（如不确定记 Q2） |
| `fat free` | 无脂 | |
| `low fat` | 低脂 | |
| `reduced fat` | 减脂 | |
| `low sodium` | 低钠 | |
| `reduced sodium` | 减钠 | |
| `unsalted` | 无盐添加 | |
| `with salt` / `salt added` | 加盐 | |
| `water added` | 加水 | |
| `sweetened` | 加糖 | |
| `unsweetened` | 无糖 | |
| `no added sugar` | 无添加糖 | |
| `all flavours` | 所有口味 | |
| `all classes` | 所有类别 | 不是「所有等级」 |
| `lean` | 瘦 | 肉/禽语境 |
| `lean and fat` | 瘦肉和脂肪 | |
| `meat only` | 仅肉 | |
| `meat and skin` | 肉和皮 | |
| `separable lean only` | 可分离纯瘦肉 | |
| `separable lean and fat` | 可分离瘦肉和脂肪 | |
| `boneless` | 去骨 | |
| `bone-in` | 带骨 | |
| `with skin` | 带皮 | |
| `without skin` / `skinless` | 去皮 | |
| `whole` | 整只/整粒/全脂（按语境） | 禽类「整只」，谷物籽实「整粒」，`whole milk`「全脂牛奶」 |
| `sliced` | 切片 | |
| `ground` / `minced` | 绞碎 | |
| `chopped` | 切碎 | |
| `mashed` | 捣碎/泥（按语境） | `mashed potatoes` → 马铃薯泥 |
| `composite cuts` | 复合部位 | |
| `mixed species` | 混合品种 | |
| `flesh and skin` | 薯肉和薯皮 | 马铃薯语境 |
| `solids and liquid` | 固液均含 | 罐头糖水/果汁语境；`drained solids` → 沥干固形物 |
| `drained` | 沥干 | `drained and rinsed` → 沥干并冲洗 |
| `heavy syrup pack` | 浓糖浆装 | `extra heavy syrup` → 特浓糖浆；`light syrup pack` → 淡糖浆装；`water pack` → 水装；`juice pack` → 果汁装 |
| `mature seeds` | 成熟籽粒 | 豆类 |
| `sprouted` | 发芽 | |
| `dry mix` | 干粉混合物 | 按原文配方语境 |
| `powder` | 粉 | `instant` → 速溶 |
| `condensed` | 浓缩 | |
| `dehydrated` | 脱水 | |
| `instant` | 速溶/即食（按语境） | 饮料/咖啡「速溶」，马铃薯泥等「即食」 |
| `fortified` | 强化 | `added` / `with added` 按原文「添加」；`with added fibre` → 添加纤维 |
| `vitamin C added` | 添加维生素C | 维生素字母大写与原文一致 |
| `with artificial sweetener` | 含人工甜味剂 | |
| `gluten-free` | 无麸质 | |
| `reduced calorie` / `low calorie` / `calorie-reduced` | 减热量/低热量/减热量 | 按原文区分；`low calorie` → 低热量 |
| `Indigenous` | 原住民 | 加拿大原住民传统食物语境；`Game meat, Indigenous, moose, roasted` → 野味，原住民，驼鹿，烤制 |
| `M.F.` | 乳脂 | 表示 milk fat（乳脂）；中文名统一写「数字% 乳脂」，见下一行 |
| `2% M.F. milk` | 2% 乳脂牛奶 | 保留数值；原文 `2% M.F. milk` 译为「2% 乳脂牛奶」；`4% to 8% M.F.` → 4% 至 8% 乳脂 |
| `partly skimmed` | 部分脱脂 | `Milk, fluid, partly skimmed, 2% M.F.` → 牛奶，液态，部分脱脂，2% 乳脂 |
| `skim` / `skimmed` | 脱脂 | `Milk, dry, skim, powder, instant` → 牛奶，脱脂，干粉，速溶 |
| `whole milk` | 全脂牛奶 | |
| `buttermilk` | 酪乳 | |
| `evaporated milk` | 淡奶 | |
| `sweetened condensed milk` | 加糖炼乳 | |
| `cream` | 奶油 | 按语境 `sour cream` 酸奶油、`whipping cream` 搅打奶油 |
| `cheese` | 奶酪 | 具体品种按通行译名，如 cheddar 切达、mozzarella 马苏里拉 |
| `yogourt (yogurt)` | 酸奶 | 原文括号的拼写变体不重复写入中文；统一「酸奶」 |
| `egg` | 鸡蛋 | `egg white` 蛋清、`egg yolk` 蛋黄 |
| `broiler` | 肉鸡 | 禽类语境；`Chicken, broiler, breast, meat, fried` → 鸡肉，肉鸡，胸肉，油炸 |
| `hen` | 母鸡 | |
| `turkey` | 火鸡肉 | |
| `veal` | 犊牛肉 | |
| `game meat` | 野味 | 按具体动物译，如 moose 驼鹿、caribou 驯鹿、seal 海豹 |
| `finfish` | 鱼类 | 原文 `Fish` 直接译「鱼」 |
| `mollusks` | 软体动物 | |
| `crustaceans` | 甲壳类 | |
| `salmon` | 三文鱼 | 统一三文鱼；`Atlantic` 作大西洋，`wild` 野生 |
| `tuna` | 金枪鱼 | |
| `cod` | 鳕鱼 | |
| `shrimp` | 虾 | |
| `crab` | 蟹 | |
| `lobster` | 龙虾 | |
| `scallop` | 扇贝 | |
| `mussel` | 贻贝 | |
| `clam` | 蛤 | |
| `oyster` | 牡蛎 | |
| `squid` | 鱿鱼 | |
| `octopus` | 章鱼 | |

> **`M.F.` 统一说明**：中文名采用「数字% 乳脂」形式（如 `2% 乳脂牛奶`、`4% 至 8% 乳脂`），不把 `M.F.` 原样塞入中文名；`note` 可留空。若原文同时有 `water` 百分比，按原文顺序保留，如 `48% 水分，25% 乳脂`。

## 3. 常用类别/食材词

### 3.1 食物类别词（位于名称开头）

| English | 中文 | 示例 |
|---|---|---|
| `Fish` | 鱼 | `Fish, salmon, atlantic, wild, raw` → 鱼，三文鱼，大西洋，野生，生的 |
| `Cereal` | 谷物 | `Cereal, ready to eat` → 即食谷物 |
| `Pork` | 猪肉 | |
| `Beef` | 牛肉 | |
| `Chicken` | 鸡肉 | |
| `Turkey` | 火鸡肉 | |
| `Game meat` | 野味 | |
| `Lamb` | 羊肉 | |
| `Veal` | 犊牛肉 | |
| `Duck` | 鸭肉 | |
| `Goose` | 鹅肉 | |
| `Ostrich` | 鸵鸟肉 | |
| `Emu` | 鸸鹋肉 | |
| `Beans` | 豆类 | |
| `Peas` | 豌豆 | |
| `Lentils` | 小扁豆 | |
| `Nuts` | 坚果 | |
| `Seeds` | 籽粒 | 按具体种子译，如 sesame seeds 芝麻 |
| `Grains` | 谷物 | |
| `Vegetables` | 蔬菜 | |
| `Fruit` | 水果 | |
| `Soup` | 汤 | |
| `Sauce` | 酱汁 | |
| `Gravy` | 肉汁 | |
| `Salad dressing` | 沙拉调味汁 | |
| `Spices` | 香料 | |
| `Pizza` | 披萨 | |
| `Pasta` | 意大利面 | |
| `Bread` | 面包 | |
| `Roll` | 面包卷 | |
| `Muffin` | 松饼 | |
| `Cake` | 蛋糕 | |
| `Pie` | 派 | |
| `Pie crust` | 派皮 | |
| `Cookie` | 曲奇 | |
| `Cracker` | 饼干 | |
| `Dessert` | 甜点 | |
| `Candies` | 糖果 | |
| `Sweets` | 甜食 | |
| `Snacks` | 零食 | |
| `Granola bar` | 格兰诺拉麦片棒 | |
| `Energy bar` | 能量棒 | |
| `Fast foods` | 快餐 | |
| `Frozen entree` | 冷冻主菜 | |
| `Babyfood` | 婴儿食品 | |
| `Deli-meat` | 熟食肉 | |
| `Sausage` | 香肠 | |
| `Wiener (frankfurter)` | 维也纳香肠（法兰克福香肠） | 括号内为别名，可只译「维也纳香肠」并在 note 保留括号唯一次要信息？推荐：`维也纳香肠（法兰克福香肠）` |
| `Cheese` | 奶酪 | |
| `Milk` | 牛奶 | 羊奶/豆奶等按原文 |
| `Cream` | 奶油 | |
| `Egg` | 鸡蛋 | |
| `Mushroom` | 蘑菇 | |
| `Potato` | 马铃薯 | 统一「马铃薯」 |
| `Sweet potato` | 甘薯 | |
| `Squash` | 南瓜 | 具体品种按原文，如 butternut squash → 奶油南瓜 |
| `Corn` | 玉米 | |
| `Tomato` | 番茄 | |
| `Tomato products` | 番茄制品 | |
| `Onion` | 洋葱 | |
| `Pepper` | 甜椒/辣椒（按语境） | `Pepper, sweet, green` → 甜椒，绿色 |
| `Cabbage` | 卷心菜 | |
| `Broccoli` | 西兰花 | |
| `Cauliflower` | 花椰菜 | |
| `Carrot` | 胡萝卜 | |
| `Celery` | 芹菜 | |
| `Spinach` | 菠菜 | |
| `Asparagus` | 芦笋 | |
| `Eggplant` | 茄子 | |
| `Mushrooms` | 蘑菇 | |
| `Seaweed` | 海藻 | |
| `Tofu` | 豆腐 | |
| `Soybeans` | 大豆 | |
| `Plant-based beverage` | 植物饮品 | 后接 soy beverage → 大豆饮品；oat beverage 燕麦饮品；almond beverage 杏仁饮品 |
| `Beverage` | 饮料 | |
| `Drink` | 饮品 | |
| `Juice` | 果汁 | |
| `Juice drink` | 果汁饮料 | |
| `Carbonated drinks` | 碳酸饮料 | |
| `Coffee` | 咖啡 | |
| `Tea` | 茶 | `brewed` → 冲泡 |
| `Alcohol` | 酒精饮料 | 具体酒类按原文；`Alcohol, gin` → 酒精饮料，杜松子酒 |
| `Meatless` | 素食 | 作类别/修饰时译「素食」 |
| `Chinese dish` | 中式菜肴 | |
| `Frozen entree` | 冷冻主菜 | |

### 3.2 常见食材与描述

- 水果：apple 苹果、apricot 杏、banana 香蕉、cherry 樱桃、grape 葡萄、peach 桃、pear 梨、pineapple 菠萝、plum 李子、strawberry 草莓、blueberry 蓝莓、raspberry 覆盆子、cranberry 蔓越莓、fig 无花果、date 椰枣、prune 西梅干、raisin 葡萄干、rhubarb 大黄、mango 芒果、papaya 木瓜、coconut 椰子、avocado 牛油果、lemon 柠檬、lime 青柠、orange 橙、grapefruit 葡萄柚、melon 甜瓜、watermelon 西瓜、cantaloupe 哈密瓜、peach 桃、nectarine 油桃、persimmon 柿子、pomegranate 石榴、guava 番石榴、kiwi 猕猴桃、passion fruit 百香果、soursop 刺果番荔枝、sapodilla 人心果、sapote 蛋黄果（mamey 马米果）、rose-apple 莲雾、roselle 洛神葵。
- 蔬菜：asparagus 芦笋、beet 甜菜根、broccoli 西兰花、brussels sprouts 抱子甘蓝、cabbage 卷心菜、carrot 胡萝卜、cauliflower 花椰菜、celery 芹菜、corn 玉米、cucumber 黄瓜、eggplant 茄子、garlic 大蒜、ginger 姜、kale 羽衣甘蓝、leek 韭葱、lettuce 生菜、mushroom 蘑菇、okra 秋葵、onion 洋葱、parsnip 欧防风、pea 豌豆、pepper 甜椒、potato 马铃薯、pumpkin 南瓜、radish 萝卜、rutabaga 芜菁甘蓝、spinach 菠菜、squash 南瓜、sweet potato 甘薯、tomato 番茄、turnip 芜菁、zucchini 西葫芦、bamboo shoot 竹笋、bean sprout 豆芽、water chestnut 荸荠、lotus root 莲藕、bitter melon 苦瓜、taro 芋头、yam 山药、cassava 木薯、plantain 大蕉。
- 肉类部位/加工：loin 里脊、tenderloin 里脊、sirloin 西冷、rib 肋排、chuck 肩肉、shoulder 肩肉、round 后腿肉、brisket 牛胸肉、flank 腹肉、plate 胸腹肉、short rib 牛小排、shank 腱子肉、foreshank 前腱、hindshank 后腱、leg 腿肉、breast 胸肉、wing 翅、drumstick 小腿、thigh 大腿、back 背肉、neck 颈肉、heart 心脏、liver 肝、kidney 肾、tongue 舌、stomach 胃、tripe 肚、brain 脑、sweetbread 胸腺、gizzard 肌胃、skin 皮、fat 脂肪、backfat 背膘、blubber 鲸脂/海兽脂（按语境）、bone 骨、bone-in 带骨、boneless 去骨、steak 肉排、roast 烤肉、chop 肉排、cutlet 肉排、ground 绞碎、patty 肉饼、cured 腌制、smoked 熏制、bacon 培根、ham 火腿、sausage 香肠、salami 萨拉米香肠、pepperoni 意式辣香肠、bologna 博洛尼亚香肠、frankfurter 法兰克福香肠、mortadella 摩塔德拉香肠、prosciutto 帕尔马火腿、pastrami 烟熏牛肉、corned beef 咸牛肉、jerky 肉干、pâté 肉酱/肝酱（按语境）。
- 水产：fish 鱼、salmon 三文鱼、tuna 金枪鱼、cod 鳕鱼、halibut 大比目鱼、haddock 黑线鳕、pollock 狭鳕、tilapia 罗非鱼、trout 鳟鱼、mackerel 鲭鱼、sardine 沙丁鱼、anchovy 凤尾鱼、herring 鲱鱼、whitefish 白鲑、pickerel 梭鲈、perch 河鲈、pike 狗鱼、burbot 江鳕、catfish 鲶鱼、flounder 比目鱼、sole 鳎鱼、snapper 笛鲷、grouper 石斑鱼、sea bass 海鲈、swordfish 剑鱼、shark 鲨鱼、eel 鳗鱼、carp 鲤鱼、smelt 胡瓜鱼、capelin 毛鳞鱼、whitebait 银鱼、lingcod 长蛇齿单线鱼（lingcod 无通行中文名，可保留原文 Q2）; shrimp 虾、prawn 对虾、crab 蟹、lobster 龙虾、crayfish 小龙虾、scallop 扇贝、mussel 贻贝、clam 蛤、oyster 牡蛎、squid 鱿鱼、octopus 章鱼、snail 蜗牛、sea urchin 海胆。
- 乳品：milk 牛奶、skim milk 脱脂牛奶、whole milk 全脂牛奶、partly skimmed milk 部分脱脂牛奶、cream 奶油、sour cream 酸奶油、yogurt 酸奶、cottage cheese 茅屋奶酪、cream cheese 奶油奶酪、cheddar 切达、mozzarella 马苏里拉、parmesan 帕玛森、ricotta 里科塔、feta 菲达、brie 布里、camembert 卡芒贝尔、swiss 瑞士奶酪、edam 艾达、gouda 高达、blue cheese 蓝纹奶酪、processed cheese 再制奶酪、butter 黄油、margarine 人造黄油、ice cream 冰淇淋、gelato 意式冰淇淋、sorbet 雪葩、frozen yogurt 冷冻酸奶。
- 谷物/豆类：wheat 小麦、whole wheat 全麦、oats 燕麦、oatmeal 燕麦片、barley 大麦、rye 黑麦、rice 大米、brown rice 糙米、wild rice 菰米、cornmeal 玉米粉、quinoa 藜麦、millet 小米、buckwheat 荞麦、spelt 斯佩尔特小麦、semolina 粗粒小麦粉、couscous 库斯库斯、pasta 意大利面、noodle 面条、macaroni 通心粉、spaghetti 意大利细面、lasagna 千层面、ravioli 意式方饺、tortellini 意式馄饨、cannelloni 意式面卷、bread 面包、bagel 贝果、baguette 法棍、croissant 可颂、muffin 松饼、pancake 煎饼、waffle 华夫饼、tortilla 托尔蒂亚薄饼、taco 塔可、burrito 卷饼、quesadilla 墨西哥芝士饼、enchilada 墨西哥辣酱卷饼、tamale 玉米粽、falafel 炸鹰嘴豆丸、hummus 鹰嘴豆泥、beans 豆类、kidney beans 红腰豆、navy beans 白豆、pinto beans 斑豆、black beans 黑豆、chickpeas 鹰嘴豆、lentils 小扁豆、peas 豌豆、soybeans 大豆、tofu 豆腐、tempeh 天贝、seitan 面筋、textured vegetable protein 组织化植物蛋白。
- 坚果/籽粒：almond 杏仁、walnut 核桃、pecan 碧根果、cashew 腰果、pistachio 开心果、hazelnut 榛子、macadamia 夏威夷果、Brazil nut 巴西坚果、pine nut 松子、chestnut 栗子、peanut 花生、coconut 椰子、sesame 芝麻、sunflower seed 葵花籽、pumpkin seed 南瓜籽、flaxseed 亚麻籽、chia seed 奇亚籽、hemp seed 火麻仁、poppy seed 罂粟籽、caraway seed 葛缕子、cumin 孜然、coriander 芫荽、fennel 茴香、mustard seed 芥末籽。
- 调味/其他：salt 盐、sugar 糖、honey 蜂蜜、maple syrup 枫糖浆、molasses 糖蜜、corn syrup 玉米糖浆、vinegar 醋、soy sauce 酱油、fish sauce 鱼露、ketchup 番茄酱、mustard 芥末酱、mayonnaise 蛋黄酱、salad dressing 沙拉调味汁、oil 油、olive oil 橄榄油、canola oil 芥花籽油、vegetable oil 植物油、coconut oil 椰子油、lard 猪油、tallow 牛脂、shortening 起酥油、chocolate 巧克力、cocoa 可可、carob 角豆、coffee 咖啡、tea 茶、wine 葡萄酒、beer 啤酒、liquor 烈酒、liqueur 利口酒、spices 香料、herbs 香草、baking powder 发酵粉、baking soda 小苏打、yeast 酵母、gelatin 明胶、agar 琼脂、pectin 果胶、starch 淀粉、flour 面粉、breadcrumbs 面包屑、batter 面糊、dough 面团、pastry 酥皮/糕点、crust 派皮/外壳、fillings 馅料、icing 糖霜、frosting 糖霜、topping 浇头/顶料、syrup 糖浆、jam 果酱、jelly 果冻、preserves 果酱、marmalade 柑橘果酱、peanut butter 花生酱、hummus 鹰嘴豆泥、salsa 莎莎酱、guacamole 鳄梨酱、soup 汤、broth 清汤、stock 高汤、gravy 肉汁、sauce 酱汁、condiment 调味品、seasoning 调味料。

## 4. 锁定示例（必须逐字符采用）

| food_id | English | 锁定中文名 | grade | note |
|---|---|---|---|---|
| 124-CNF-2 | Cheese souffle | 奶酪舒芙蕾 | Q1 | |
| 124-CNF-4 | Chop suey, with meat, canned | 炒杂碎，含肉，罐头 | Q1 | |
| 124-CNF-5 | Chinese dish, chow mein, chicken | 中式菜肴，炒面，鸡肉 | Q1 | |
| 124-CNF-6 | Corn fritter | 玉米油炸饼 | Q1 | |
| 124-CNF-7 | Frozen entree, beef pot roast with potatoes and vegetables, heated | 冷冻主菜，土豆蔬菜炖牛肉，加热 | Q1 | |
| 124-CNF-115 | Milk, dry, skim, powder, instant | 牛奶，脱脂，干粉，速溶 | Q1 | |
| 124-CNF-603 | Chicken, broiler, breast, meat, fried | 鸡肉，肉鸡，胸肉，油炸 | Q1 | |
| 124-CNF-1748 | Rhubarb, raw | 大黄，生的 | Q1 | |
| 124-CNF-3049 | Fish, salmon, atlantic, wild, raw | 鱼，三文鱼，大西洋，野生，生的 | Q1 | |
| 124-CNF-3697 | Bread, French or Vienna, (also sourdough), toasted | 面包，法式或维也纳式（亦可用酸面团），烤制 | Q1 | |
| 124-CNF-3845 | Cookie, butter, shortbread, plain, commercial | 曲奇，黄油酥饼，原味，市售 | Q1 | |
| 124-CNF-6510 | Potato, flesh and skin, baked, with salt | 马铃薯，薯肉和薯皮，烘焙，加盐 | Q1 | |
| 124-CNF-7085 | Beans, kidney, red, canned, drained and rinsed | 豆类，红腰豆，罐头，沥干并冲洗 | Q1 | |
| 124-CNF-5550 | Eggplant, pickled | 茄子，腌渍 | Q1 | |
| 124-CNF-6280 | Broccoli, leaves, raw | 西兰花，叶片，生的 | Q1 | |
| 124-CNF-7731 | Crêpe, plain, homemade | 可丽饼，原味，自制 | Q1 | |
| 124-CNF-1853 | Pork, stomach, raw | 猪肉，胃，生的 | Q1 | |
| 124-CNF-2909 | Tea, brewed | 茶，冲泡 | Q1 | |

> 说明：示例中的 `Cheese souffle`、`Chop suey` 等顺序与写法是锁定值；如果 QA 后续发现更准确译名，必须同时更新本表、`scripts/ca/tests/docs.test.js` 与最终数据。

## 5. Q2/Q3 判定示例

- **品牌**：`Cereal, ready to eat, Corn Flakes, Kellogg's` → `即食谷物，玉米片，Kellogg's`，Q2，note `品牌名 Kellogg's 保留原文`。若 `Corn Flakes` 已在加拿大/中文市场有通行名「家乐氏玉米片」，也不要把品牌译成中文；保留 `Kellogg's`。
- **无通行中文名的鱼/地方食品**：`Fish, lingcod, baked or broiled` → `鱼，lingcod，烘焙或炙烤`，Q2，note `lingcod 无通行中文名，保留原文`。若采用描述性译名，Q2 并注明「描述性译名」。
- **描述性意译**：`Fish, burbot (loche), Indigenous, raw` → `鱼，江鳕（loche），原住民，生的`，Q2? `burbot` 有通行名江鳕，loche 为别名，可 Q1 并在 note 说明 `loche 为别名`；不确定时 Q2。
- **疑似笔误**：`Swamp cabbage (skunk cabbage, water convulvolus), raw` → 按 `water convolvulus` 理解，译 `空心菜（臭菘，水蕹菜），生的`，Q2，note `原文 convulvolus 疑为 convolvulus 的笔误`。
- **歧义**：`Butter of choice` → `自选黄油`，Q2，note `原文未指明黄油类型`。
- **Q3**：若某条完全无法判断物种且无别名/学名线索，才写 `Q3` 并说明；优先通过 `alternate_name_en`/`scientific_name` 判断。

## 6. 自检清单

- 输出文件：`sources/CA/chunks/out/CA-chunk-NN.csv`；表头与输入一致；行数一致；行序/`seq`/`food_id` 一致；前 12 列逐字符一致。
- `food_name_zh` 非空、简体中文、全角标点；`quality_grade ∈ {Q1,Q2,Q3}`；`note` 无换行；Q2/Q3 的 note 非空。
- 块内 `food_name_zh` 不重复；跨块重复由合并后审计处理，但应尽量用最小必要限定词避免可预见的重名。
- 保留数值、百分比、`M.F.` 数值（换算为「数字% 乳脂」）、尺寸、等级、品牌原文；不添加原文没有的信息。
- 输出编码为 UTF-8 带 BOM + CRLF。
