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

# 5. 双击根目录 startGame.bat，或直接运行零依赖离线本地试玩服务器
node tools/dev-server.mjs --open
```

## 工程约定

1. 所有数值只改 `data/*.csv`（关卡空间布局改 `data/levels.json`），改完执行 `node tools/build-data.mjs`。
2. `src/generated/` 为生成产物，不要手工修改。
3. 所有业务流程由 `src/core/GameOrchestrator.js` 集中调度，模块之间不随意互相调用。
4. 命名禁止缩写，注释使用中文，说明“为什么这么做”。
5. 删除文件移入 `.trash/`，临时脚本与日志放入 `tmp/`。

## 当前版本

版本 `0.1.1.0`（四大兵工流派 + 双系联动 + 4 大章 32 房战役 + 一键离线启动器）：
- 已完成：
  - **一键离线启动修复**：重写 `startGame.bat` 并新增零依赖本地服务器 `tools/dev-server.mjs`（无需联网或 `npx`，双击即自动选空闲端口并打开浏览器，完整支持 `.js`/`.glb`/`.bin`）。
  - **四大兵工流派 20 张常规卡 + 4 张双系联动传奇卡**（`data/upgrades.csv` 共 24 卡）：火控派 / 爆破派 / 铁甲冲锋派 / 红披风支援派；路线闸门按派系加权掉落，救人/精英提档稀有度数值（标准 1.0x / 精良 1.25x / 传奇 1.55x）；任意两派叠满 2 层优先解锁双系传奇卡（《弹雨榴弹协同》《高空激光校射》《移动炮垒》《红披风护卫甲》）。
  - **4 大战区 × 8 房完整战役（共 32 房）与断点续打**：青岩封锁线 → 白河断桥 → 平川地铁枢纽 → 长安钢铁外环，各有独立主题色、递增强度与专属关底 BOSS；每次进门自动写断点，支持刷新/重启后一键续打。
  - **第 3 款战车与多元获取途径**：新增 `719-烈风冲撞突击车`，支持 **0 门槛租用（结算扣 35% 合金税）**、**320 合金买断** 与 **累计营救 12 名幸存者成就自动解锁**。
  - **实机浏览器冒烟验证通过**：修复 `RoomVisualFactory.js` 模块路径 404 及右下角雷达与导弹按钮重叠问题，0 报错通过 15/15 核心逻辑单测与浏览器运行验收。
- 待续（`0.1.2.0`）：精英残破战车缴获/自建/唯一生物细胞繁殖战车、接入 `FTCommonTools/anim-texture` VAT 单 DrawCall 角色动画、以及 Tauri 2 / Capacitor 跨端打包壳。
