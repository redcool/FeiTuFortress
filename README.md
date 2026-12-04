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

## 工程约定与上级纪律

1. 本项目隶属主工作目录 `openGamePrj`，由 Antigravity **`agent1`** 维护，完整纪律与跨项目路径约定详见 [AGENTS.md](./AGENTS.md)、`../SimpleFileBrain/docsRules/` 与 `../SimpleFileBrain/废土宇宙工程目录架构.txt`。
2. 所有数值只改 `data/*.csv`（关卡与房间空间布局改 `data/room_templates.json` / `data/levels.json`），改完执行 `node tools/build-data.mjs`。
3. `src/generated/` 与 `vendor/FTCommonTools/` 为自动生成/同步产物，不要手工修改（同步通用底座请运行 `node tools/sync-common-tools.mjs`）。
4. 所有业务流程由 `src/core/GameOrchestrator.js` 集中调度，模块之间不随意互相调用；命名禁止缩写，注释使用中文说明“为什么”。
5. 删除文件移入 `.trash/`，临时脚本、打包产物与日志放入 `tmp/`；本地 Synty `.glb` 仅存 `assets/models/`（受 `.gitignore` 严格隔离，严禁入库）。

## 当前版本

版本 `0.1.2.0`（全五类战车获取闭环 + FTCommonTools 三总线混音 + BOSS 二阶段调优 + 相对路径规范）：
- 已完成：
  - **纪律与目录架构对齐**：新增 [AGENTS.md](./AGENTS.md)，升级 `tools/sync-common-tools.mjs` 通过相对路径调用 `../FTCommonTools/module-sync`，同步全部 9 个运行期模块。
  - **接入 `FTCommonTools/audio-mixer` 三总线混音**：重构 `AudioSynthesizer.js` 为 `WebAudioMixer` 动态压限 + 带通白噪声/频率包络双层合成，并在暂停菜单新增主音量 / 背景音乐 / 战场音效三滑条（本地持久化）。
  - **完整五类战车底盘获取途径（`data/vehicles.csv` 共 5 款战车）**：除初始 2 车与「租用/买断/救人成就」的烈风突击车外，新增**精英赏金房缴获残破战车回基地合金修复**（`719-劫掠重型炮艇车`）与**收集 6 枚粘结细胞培育唯一自愈生物战车**（`719-活体黏结生物战车`）。
  - **BOSS 战硬度与二阶段调优（`v0.1.1.1` 合入）**：关底 BOSS 基础血量升至 `2200`（第 8 房 `2970 HP`）+ 两侧重炮塔存活 35% 联动重甲减伤 + 50% 血量二阶段 10 向环形弹幕，确保成型战车全力集火下稳健撑过 10 秒以上。
- 待续（`0.1.3.0`）：复用 `FTCommonTools/anim-texture` 为奔跑幸存者与天启士兵接入单 DrawCall Synty 骨骼动画、从 `F:\Assets\Assets\audio` 提取轻量本地废土 BGM 与真实爆炸音效、以及 Tauri 2 / Capacitor 跨端打包壳。
