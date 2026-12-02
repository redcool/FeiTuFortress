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
│  ├─ levels.json        战区空间布局（掩体、油桶、拘押所、撤离坪与敌群坐标）
│  └─ bin/               由 FTCommonTools/csv-binary-table 编译生成的 FTBT 二进制表（*.bin）
├─ docs/                 策划与世界观文档
│  ├─ 01-总体策划.md
│  ├─ 02-世界观锚定.md
│  ├─ 03-关卡与数值设计.md
│  └─ 04-跨端发布方案.md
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

# 2. 修改 data/*.json 后，生成运行时模块
node tools/build-data.mjs

# 3. 运行核心逻辑单元测试
node --test tests/simulation.test.mjs

# 4. 导出离线发布目录（供 Tauri 2 / Electron / Capacitor / TapTap H5 使用）
node tools/package-web.mjs

# 5. 本地启动静态服务器试玩（基于 FTCommonTools 横竖屏自适应）
npx serve .
```

## 工程约定

1. 所有数值只改 `data/*.json`，改完执行 `node tools/build-data.mjs`。
2. `src/generated/` 为生成产物，不要手工修改。
3. 所有业务流程由 `src/core/GameOrchestrator.js` 集中调度，模块之间不随意互相调用。
4. 命名禁止缩写，注释使用中文，说明“为什么这么做”。
5. 删除文件移入 `.trash/`，临时脚本与日志放入 `tmp/`。

## 当前版本

版本 `0.0.3.0`：
- 已完成：接入 `vendor/VfxKit.js` 战场 GPU 粒子与曳光特效系统（枪口焰、金橙机枪曳光束、重炮火球/黑烟/冲击波、轮胎尾尘、营救金光）、《僵尸围城》同款暗钢蓝风暴天光 + 要塞动态探照灯 + 随车暖黄照明 + 车底蓄力金环 + 敌军/拘押所头顶 3D 血条；Synty 10 个核心 GLB 贴图 1K JPEG 瘦身；Excel UTF-8 BOM CSV → FTBT 二进制数值表；`FTCommonTools` 全部 5 个通用模块接入。
- 待续（`0.0.4`）：更多战区、Synty 角色骨骼动画替换、OpenGame Studio 同步脚本及 Tauri 2 / Capacitor 跨端打包壳。
