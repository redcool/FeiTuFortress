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

版本 `0.0.4.0`：
- 已完成：
  - **局内三选一战术空投强化**：每向 719 撤离坪累计交付 3 名幸存者触发暂停三选一（支持点击与快捷键 `1/2/3`），6 张词条卡由 `data/upgrades.csv` → `data/bin/upgrades.bin` 驱动（双联机枪、速装重炮、红披风信标增幅、719 复合装甲、击杀回转过载、高能破甲弹头）。
  - **5 战区完整战役**：新增第四战区（平川地铁枢纽）与第五战区（长安钢铁外环），覆盖青岩→铁壳→白河→平川→长安五段递进推进路线。
  - **HUD 战术雷达小地图与本地战绩持久化**：右上角 Canvas 2D 战术雷达实时标示拘押所脉冲、撤离坪、幸存者、敌军与 BOSS 方位；`ProgressStorage` 自动记录最高战功与已解放战区（选关按钮显示 `✓` 徽章）。
  - **14 个 Synty 高精 3D GLB 模型管线**：在原有 10 个模型基础上新增钢牙猎犬、轻机枪猎头、要塞副炮塔与混凝土掩体，全部 1K JPEG 压缩存放在本地 `assets/models/`（受 `.gitignore` 保护，无本地包时自动回退至程序化 3D 网格）。
- 待续（`0.0.5`）：真机竖屏触控手感打磨、Synty 角色骨骼动画接入、OpenGame Studio 同步脚本及 Tauri 2 / Capacitor 跨端打包壳。
