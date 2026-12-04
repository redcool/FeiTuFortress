# AGENTS.md — 《废土要塞》（`FeiTuFortress`）工程协作与纪律指南

> **主工作目录基准**：`openGamePrj`（所有跨仓引用均以相对路径书写，便于整体迁移）。
> **项目归属**：由 Antigravity **`agent1`**（主 Agent）维护（对应 `../SimpleFileBrain/废土宇宙工程目录架构.txt`）。

---

## 一、必须遵守的上级纪律与共享记忆

每次开工或重大变更前，优先查阅以下相对路径文档：

1. **工作纪律**：`../SimpleFileBrain/docsRules/Agent工作纪律.md`（ASD-ST100 简洁中文、不脑补、删除进 `.trash/`、不覆盖同名文件、夜班记录 `夜班-日期.md`、四段版本号 `x.y.z.w`、`tmp/` 存放临时产物、代码开发四问）
2. **代码工程纪律**：`../SimpleFileBrain/docsRules/Agent代码工程纪律.md`（严格模块化、KISS 单一职责、单一操作方法、唯一流程编排器 `src/core/GameOrchestrator.js`、命名零缩写、先读后写、中文“为什么”注释、JSDoc 类型注解、结构化日志）
3. **废土宇宙目录架构与共享信息**：
   - `../SimpleFileBrain/废土宇宙工程目录架构.txt`
   - `../SimpleFileBrain/人机共享.txt`
   - `../SimpleFileBrain/Human_AI_Sync_Info/通用构建工具手册-FTCommonTools.md`
   - `../SimpleFileBrain/Human_AI_Sync_Info/Agent同步状态-废土要塞.md`（本项目同步档）
4. **共享通用底座**：`../FTCommonTools`（通过 `node tools/sync-common-tools.mjs` 单向同步至 `vendor/FTCommonTools/`，运行期严禁直接跨目录 `import`）

---

## 二、技术栈与架构红线

- **技术栈**：原生 ES Module（JavaScript + JSDoc 类型注解）+ 本地化 `vendor/three.module.min.js`（r170）+ `vendor/VisualKit.js` / `vendor/VfxKit.js` / `vendor/GameFeel.js` + `vendor/FTCommonTools/`，零第三方 npm 运行时依赖，纯离线可运行。
- **数据唯一真源**：
  - 数值平衡表全部以 Excel UTF-8 BOM CSV 存放于 `data/*.csv`（经 `FTCommonTools/csv-binary-table` 编译为 `data/bin/*.bin` 与 `src/generated/*.js`）。
  - 房间与战区空间布局存放于 `data/room_templates.json` 与 `data/levels.json`。
  - 严禁手改 `src/generated/` 内自动生成的文件。
- **商业资产与安全红线**：
  - 本地已购 Synty Polygon 转换产出的 `.glb` 模型存放于 `assets/models/`，受 `.gitignore` 严格隔离，**严禁提交到公开 GitHub 仓库**；缺失时 `MeshFactory` 自动回退至程序化 3D 网格。
  - 删除文件一律移入 `.trash/`；临时脚本、打包导出物（`dist-web-*`）与运行日志一律放入 `tmp/`。
  - 引入或更新任何第三方依赖前必须获得人类显式批准。

---

## 三、提交前必跑验证命令

```powershell
# 1. 同步最新 FTCommonTools 运行期通用模块
node tools/sync-common-tools.mjs

# 2. 编译全部 Excel CSV → FTBT 二进制表与运行期模块
node tools/build-data.mjs

# 3. 运行全量核心逻辑自动化单元测试（必须 100% 绿灯）
node --test tests/simulation.test.mjs

# 4. 导出纯净离线发布目录到 tmp/dist-web-v<版本>/
node tools/package-web.mjs

# 5. 启动零依赖本地离线试玩服务器（或直接双击 startGame.bat）
node tools/dev-server.mjs --open
```

---

## 四、交付输出格式

每次任务结束的最终回复必须严格包含三段：
1. **修改清单**（列出改动文件与主要变更，带可点击 `file:///` 链接）
2. **验证结果**（附上实际执行的命令与真实终端结果）
3. **遗留问题与建议**（明确风险、待决事项或下一步路线）
