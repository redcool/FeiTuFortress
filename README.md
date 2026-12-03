# 废土要塞 FeiTuFortress

废土题材的 3D 俯视角载具营救射击游戏，玩法致敬红白机经典《赤色要塞》（Jackal）。

世界观锚定长篇《废土中的正义》——故事发生于**大寂灭后第 50 年（林川时期前 100 年）**。玩家扮演 719 机构外勤突击队成员，驾驶武装吉普或重装装甲车深入天启机械封锁区，炸开拘押所营救幸存者、护送至 719 撤离坪，并击毁天启的杀人机械据点与 BOSS。

## 目录结构

```text
FeiTuFortress/
├─ data/                 游戏数值（Excel CSV）与关卡布局（唯一真源）
│  ├─ tuning.csv         全局战斗、镜头、冷却、营救与积分参数（UTF-8 BOM，Excel 直开）
│  ├─ explosive_levels.csv 副武器三级成长数值表
│  ├─ vehicles.csv       719 载具数值表（轻骑突击吉普 / 铁盾装甲车）
│  ├─ enemies.csv        天启猎杀机械与关底 BOSS 数值表
│  ├─ upgrades.csv       局内三选一战术强化卡数值表（6 张词条卡）
│  ├─ levels.json        5 个递进战区空间布局（掩体、油桶、拘押所、撤离坪与敌群坐标）
│  └─ bin/               由 FTCommonTools/csv-binary-table 编译生成的 FTBT 二进制表（*.bin）
├─ docs/                 策划与世界观文档
│  ├─ 01-总体策划.md
│  ├─ 02-世界观锚定.md
│  ├─ 03-关卡与数值设计.md
│  ├─ 04-跨端发布方案.md
│  └─ 05-Roguelite游戏流程策划.md
├─ art/                  美术配色与风格基准
│  ├─ README.md
│  └─ palette.json
├─ src/                  程序源码（严格模块化，由 GameOrchestrator 统一编排）
│  ├─ core/              状态工厂与唯一流程编排器
│  ├─ world/             战区地图、障碍物、油桶、拘押所与撤离坪
│  ├─ vehicle/           719 载具驾驶、转向与护甲状态
│  ├─ combat/            机枪、抛物线破甲榴弹/导弹与爆炸结算
│  ├─ rescue/            幸存者释放、奔跑登车与撤离交付
│  ├─ enemies/           天启猎杀机械与关底据点 BOSS 行为
│  ├─ render/            Three.js 3D 场景渲染与程序化模型工厂
│  ├─ ui/                选车面板、战中 HUD 与结算界面
│  ├─ input/             键盘、鼠标与触屏输入采样
│  ├─ audio/             WebAudio 程序化音效合成
│  ├─ logging/           结构化日志输出
│  └─ generated/         由 tools/build-data.mjs 生成，请勿手改
├─ vendor/               Three.js 离线构建与 VisualKit / GameFeel 套件
├─ tools/
│  ├─ build-data.mjs          data/*.csv → data/bin/*.bin + src/generated/*.js
│  ├─ sync-common-tools.mjs   同步 FTCommonTools → vendor/FTCommonTools
│  ├─ package-web.mjs         导出纯净离线运行目录到 tmp/dist-web-v<版本>/
│  ├─ convert-synty-to-glb.py 从本地已购 Synty .unitypackage 批量转 GLB 到 assets/models/（不入库）
│  └─ blender-fbx-to-glb.py   Blender 无头 FBX → GLB 转换工作脚本
├─ tests/
│  └─ simulation.test.mjs   核心玩法逻辑自动化单元测试
├─ tmp/                     临时脚本、打包产物与运行日志
└─ .trash/                  废弃文件回收目录（不直接物理删除）
```

## 常用命令

```powershell
# 1. 同步跨项目通用模块库 FTCommonTools
node tools/sync-common-tools.mjs

# 2. 修改 data/*.csv 或 data/levels.json 后，编译二进制表并生成运行时模块
node tools/build-data.mjs

# 3. 运行核心逻辑单元测试
node --test tests/simulation.test.mjs

# 4. 导出离线发布目录（供 Tauri 2 / Electron / Capacitor / TapTap H5 使用）
node tools/package-web.mjs

# 5. 本地启动静态服务器试玩（基于 FTCommonTools 横竖屏自适应）
npx serve .
```

## 工程约定

1. 所有数值只改 `data/*.csv`（关卡空间布局改 `data/levels.json`），改完执行 `node tools/build-data.mjs`。
2. `src/generated/` 为生成产物，不要手工修改。
3. 所有业务流程由 `src/core/GameOrchestrator.js` 集中调度，模块之间不随意互相调用。
4. 命名禁止缩写，注释使用中文，说明“为什么这么做”。
5. 删除文件移入 `.trash/`，临时脚本与日志放入 `tmp/`。

## 当前版本

版本 `0.1.0.0`（《赤色要塞》×《重装机兵》×《哈迪斯》Roguelite 里程碑）：
- 已完成：
  - **单大章 8 房零弹窗 Roguelite 闯关（默认模式，保留经典 5 战区模式切换）**：`Room 1` 前哨对称热身 → `Room 2~6` 五连三选路推进 → `Room 7` 战前整备安全站 → `Room 8` 首尾地形呼应的关底要塞 BOSS 房。
  - **全程纯驾驶零弹窗推进**：清房后地面空投 3 座 3D 强化底座（`0.6s` 落地保护防误触 + `0.35s` 悬停读条吸收 + 醒目世界标牌），拾取后北侧开启 3 道战区闸门，直接开车撞入目标闸门切房。
  - **直观双货币与《重装机兵》战车系统**：**合金（金属）** + **能量核心燃料（按当前装备的核心类型自适应掉落）**；支持 719 地下基地三线改装（车载武器 / 车载装备 / 车辆动力）、四阶能量核心科技树（T1 液体燃料 → T2 高能电池 → T3 四代核裂变 → T4 可控核聚变，统一掌控总负载吨位与车速）、外挂装甲板 + 车体耐久双层防御、**大炮槽与近战电锯撞矛槽互斥**，以及生存优先锁定最危敌军的**追踪导弹齐射槽（支持手动 `Space`/按钮与自动托管切换）**。
  - **8 张 Excel UTF-8 BOM CSV → `FTBT` 二进制数值表** + 14 个本地 Synty 1K JPEG GLB（7.21 MB，受 `.gitignore` 严格隔离）。
- 待续（`0.1.1.0` / `0.1.2.0`）：四大兵工流派 20 卡与双系联动传奇卡、第 2~4 章专属对称地形与差异化 BOSS、残破精英战车缴获/自建/生物细胞战车、接入 `FTCommonTools/anim-texture` VAT 骨骼动画。
