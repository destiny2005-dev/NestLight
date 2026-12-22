# 栖光 NestLight

> 智慧宿舍场景规则编排与交互仿真系统 · HarmonyOS ArkTS / ArkUI

**《移动应用开发基础》期末大作业 · 主题三**  
徐辅辰（20240313142）· 24物联1 · 指导教师：王旗

[GitHub 仓库](https://github.com/destiny2005-dev/NestLight) · [GitHub 账号](https://github.com/destiny2005-dev) · [软件需求说明书](docs/软件需求说明书.md) · [操作录屏](docs/demo/nestlight-demo.mp4) · [期末报告](docs/report/移动应用开发基础-20240313142-徐辅辰-期末大作业报告.pdf)

---

## 项目简介

栖光 NestLight 是一款完全离线运行的 HarmonyOS 智能宿舍模拟应用。它把“一间四人宿舍”抽象为可观察、可控制、可推演的状态机：温度、湿度、照度、CO₂ 与在寝状态由 Mock 模拟器或时间推演改变，灯光、空调、窗帘、加湿器与循环扇由手动、场景或规则改变。

例如，当室温升到 30℃、湿度降到 38%、CO₂ 达到 1100 ppm，且有人在寝时，三条规则会同时命中。“高温守护”和“闷室清风”都要控制循环扇，系统会让优先级更高的“高温守护”先执行。“闷室清风”仍能打开窗帘。最终日志中有三条规则、四个实际动作。

- **真实规则引擎**：优先级、条件组合、时间窗、冷却、设备占用、手动/场景接管、失败日志。
- **可交互的空间模拟**：设备底部面板、场景一键联动、环境模拟器、5 分钟/1.6 秒的时间推演。
- **本地持久化**：每次状态提交后 350 ms 防抖写入 Preferences，页面隐藏立即 flush；启动时校验并恢复，损坏数据回退初始状态。
- **项目分工**　个人项目，模块责任和提交范围见[个人贡献与提交记录](#个人贡献与提交记录)。

## 页面截图

| 空间总览 | 自动化规则 | 空间洞察 |
| --- | --- | --- |
| <img src="docs/screenshots/01-space-overview.jpg" width="265" alt="空间总览"> | <img src="docs/screenshots/07-rules.jpg" width="265" alt="自动化规则"> | <img src="docs/screenshots/10-insights.jpg" width="265" alt="空间洞察"> |

| 手动设备控制 | 环境模拟器 | 规则编辑器 |
| --- | --- | --- |
| <img src="docs/screenshots/03-device-sheet.jpg" width="265" alt="设备控制"> | <img src="docs/screenshots/04-mock-lab.jpg" width="265" alt="环境模拟器"> | <img src="docs/screenshots/08-rule-editor.jpg" width="265" alt="规则编辑器"> |

| 规则触发结果 | 最近联动日志 |
| --- | --- |
| <img src="docs/screenshots/05-rule-triggered.jpg" width="400" alt="规则触发结果"> | <img src="docs/screenshots/06-activity-log.jpg" width="400" alt="最近联动日志"> |

> 截图来自官方 HarmonyOS 命令行工具链构建后、在 **ArkUI Previewer（720×1560 px，320 dpi）** 中运行的真实渲染帧，未使用静态设计稿替代。更多截图见 [`docs/screenshots`](docs/screenshots)。

## 演示录屏

[查看或下载操作录屏（MP4，51.85 秒，约 28.5 MiB）](docs/demo/nestlight-demo.mp4)

录屏取自运行中的 ArkUI Previewer。底部字幕和触点标记用于说明操作，片头、片尾和重启转场为说明卡。若浏览器未显示播放器，可下载原文件观看。

| 时间 | 操作 | 可核对的结果 |
| --- | --- | --- |
| 00:03–00:09 | 打开空间页，拖动寝室灯光滑块 | 亮度变成 56%，进入 30 分钟手动接管 |
| 00:10–00:16 | 保持在寝，注入 30.0℃、38%、280 lx 和 1100 ppm | 空调 24℃、循环扇 2 档、加湿器 2 档、窗帘 70% |
| 00:17–00:22 | 编辑并保存“高温守护” | 温度阈值由 28.0℃ 改为 29.5℃ |
| 00:23–00:29 | 查看联动日志和空间洞察 | “闷室清风”只记录窗帘动作，循环扇由“高温守护”控制 |
| 00:30–00:41 | 推演两步，切换“安睡”和“专注” | 模拟时间到 20:50，温度降至 29.0℃，最后停在“专注” |
| 00:43–00:49 | 重启预览进程，再打开规则页 | 空间页恢复 29.0℃，规则卡片仍显示 29.5℃ |

另一次冷启动测试只改变室温。对比[重启前](docs/screenshots/11-persistence-before.jpg)和[重启后](docs/screenshots/12-persistence-after.jpg)，两张截图都显示 31.0℃。这是报告图 6.2 的独立用例。

## 功能一览

| 编号 | 功能 | 实现要点 |
| --- | --- | --- |
| FR-01 | 空间总览 | 三 Tab 底部导航、问候语、温度/舒适度主卡、四类环境卡片、场景和设备入口 |
| FR-02 | 环境与舒适度 | 五项传感器展示；温/湿/光/空气四维舒适度评分与等级、最多 3 条建议 |
| FR-03 | 场景联动 | 专注 / 安睡 / 离寝 / 苏醒；五台设备联动；12 分钟场景接管；离寝时在寝=0 |
| FR-04 | 手动设备控制 | 灯光、空调、窗帘、加湿器、循环扇的专属控制面板；30 分钟手动接管与“恢复自动” |
| FR-05 | 环境模拟器 | 温度/湿度/照度/CO₂/在寝注入，限幅后立即评估规则；+30 分钟模拟时间 |
| FR-06 | 规则浏览与启停 | 规则摘要、启用开关、最近触发、立即运行 |
| FR-07 | 规则编辑 | 条件 1–3、动作 1–4、全部/任一、时间窗、优先级、冷却、启用与删除；完整校验 |
| FR-08 | 规则执行引擎 | 优先级排序、冷却、设备占用、手动/场景接管、日志、实际动作计数 |
| FR-09 | 时间推演 | 每 1.6 秒推进 5 分钟；先环境推演再规则评估；进入面板/离开页面自动暂停 |
| FR-10 | 日志审计 | 规则、手动、场景、环境模拟、系统五类；最新在前；最多保留 60 条 |
| FR-11 | 空间洞察 | 本周累计能耗、自动化/手动/场景次数、近 7 天柱状图、节能建议 |
| FR-12 | 本地持久化 | Preferences JSON 快照；版本/结构/范围/规则校验；启动恢复与损坏回退 |
| FR-13 | 重置演示数据 | 二次确认后恢复初始数据并落盘 |
| FR-14 | 页面导航 | 规则页 ↔ 编辑页，`ruleId` 参数、创建/更新/删除提示 |
| FR-15 | 初始数据 | 6 条内置规则、5 台设备、5 项传感器，开箱即可推演 |

完整的 15 项功能需求、9 项非功能需求和业务规则见 [`docs/软件需求说明书.md`](docs/软件需求说明书.md)。

## 架构

![系统架构](docs/images/architecture.png)

图中 22 项为初版核心逻辑测试。后续新增 3 项存档恢复测试，完整结果见[第 5 章对应的复测日志](docs/test-evidence/regression-20261222.log)。

系统采用单向依赖的分层结构：

- **表现层**：`pages/Index.ets`、`pages/RuleEditor.ets`、`components/*.ets`，使用 ArkUI 声明式 UI、自定义组件、@State/@Prop、底部面板和 Router 页面跳转。
- **控制层**：`service/NestController.ts` 统一处理手动、场景、Mock、时间推演与规则 CRUD；页面负责加载、提交、防抖保存和反馈。
- **领域层**：`core/RuleEngine.ts`、`core/Environment.ts`、`core/Scenes.ts`、`core/Comfort.ts` 均为可独立测试的纯函数。
- **数据层**：`model/Domain.ts`、`model/Catalog.ts`、`core/StateCodec.ts`、`service/StorageService.ets` 负责类型、初始数据、校验编解码和 Preferences 读写。
- **平台能力**：Ability Kit（UIAbility / WindowStage）、ArkData（Preferences）、Router、hilog。

更详细的模块连线版见 [`docs/images/architecture-detailed.png`](docs/images/architecture-detailed.png)。

## 技术栈

- 语言 / 框架：ArkTS、ArkUI（Stage 模型）
- 设备能力：`@kit.ArkData` Preferences、`@kit.AbilityKit` UIAbility、`@ohos.router`、`@kit.PerformanceAnalysisKit` hilog
- 工程：HarmonyOS SDK 5.0.1 Beta3，API 13，hvigor 5.10.3
- 构建验证：Windows 11 + JDK 17 + Node.js 18.20.1 + HarmonyOS Command Line Tools + ArkUI Previewer
- 逻辑测试：Node.js 18.20.1、TypeScript 5.9.3、tsx 4.23.16（按锁文件安装）；无第三方运行时依赖
- 数据：Preferences 中的 JSON 字符串快照（`nestlight_preferences` / `nest_state`）

## 工程结构

```text
NestLight/
├─ AppScope/                        应用级配置与图标
├─ entry/
│  └─ src/main/
│     ├─ ets/
│     │  ├─ entryability/EntryAbility.ets
│     │  ├─ pages/Index.ets         空间 / 规则 / 洞察主页面
│     │  ├─ pages/RuleEditor.ets    规则新建、编辑、校验
│     │  ├─ components/             环境卡片、场景卡片、设备行、规则卡片、芯片
│     │  ├─ core/                   规则引擎、环境、场景、舒适度、编解码、快照
│     │  ├─ service/                控制器、Preferences 持久化
│     │  ├─ model/                  数据模型与展示元数据
│     │  └─ common/                 主题与格式工具
│     └─ resources/                 字体、颜色、图标与页面清单
├─ docs/
│  ├─ 软件需求说明书.md
│  ├─ images/                       架构图与业务流程图
│  ├─ screenshots/                  真实运行截图
│  ├─ test-evidence/                逻辑测试日志
│  ├─ demo/                         操作录屏
│  └─ report/                       期末报告（DOCX / PDF）
├─ tools/logic-tests/               22 项核心逻辑测试与 3 项恢复测试
├─ build-profile.json5
├─ oh-package.json5
└─ README.md
```

## 运行方法

### 方式一：DevEco Studio（推荐）

1. 安装 **DevEco Studio 5.x** 和 **HarmonyOS SDK API 13**。
2. 打开 DevEco Studio，选择 `File > Open`，打开本仓库根目录。
3. 等待 Sync 完成；工程会自动识别 `entry` 模块和 `com.xufuchen.nestlight`。
4. 选择 Previewer 或已连接的模拟器/真机，运行 `entry`。
5. 首次运行如提示未配置签名，按 IDE 指引自动签名即可。仓库内的 `build-profile.json5` 未包含签名凭据，正式构建产物在 `entry/build/default/outputs/default/` 下生成。

### 方式二：官方命令行工具链

本作品在开发环境中的实际验证方式：

```powershell
# 以 HarmonyOS Command Line Tools 5.0.1 为例；路径请按本机安装位置调整
$env:DEVECO_SDK_HOME = "C:\HarmonyOS\tools\command-line-tools\command-line-tools\sdk"
$env:JAVA_HOME      = "C:\HarmonyOS\jdk\jdk-17.0.21.1+2"

& "C:\HarmonyOS\tools\command-line-tools\command-line-tools\bin\hvigorw.bat" `
  assembleHap --mode module -p product=default -p module=entry@default `
  -p buildMode=debug --no-daemon
```

- 构建输出：`entry/build/default/outputs/default/entry-default-unsigned.hap`
- 未配置签名时输出 unsigned HAP；可用 DevEco Studio 的自动签名后再装机。
- 本次运行截图与录屏在 **ArkUI Previewer** 中验证；Previewer 与 DevEco Studio 使用同一套 ArkUI 渲染链路。

### 逻辑测试

```powershell
cd tools/logic-tests
npm ci
npm run typecheck
npm test
```

测试脚本显式列出两个文件，兼容 Windows 的文件名处理。报告第 5 章汇总[原有 22 项核心测试](docs/test-evidence/logic-tests.log)和 3 项恢复测试，共计 25 项。见[完整复测日志](docs/test-evidence/regression-20261222.log)。

## 数据与持久化

- Preferences 存储名：`nestlight_preferences`
- 状态键：`nest_state`
- 值：`NestState` 的 JSON 字符串，`version = 1`
- 初始数据：第 0 天 20:40；温度 25.4℃、湿度 48%、照度 280 lx、CO₂ 900 ppm、在寝=1；6 条内置规则；5 台设备
- 保存：状态提交后延迟 350 ms；页面隐藏时立即 flush；启动时读取
- 恢复：版本、数组长度、传感器与设备 ID、范围、规则结构全部校验；损坏或不兼容数据回退初始状态并提示原因
- 重置：洞察页 → 数据与存储 → 重置演示数据（二次确认）

运行时数据完全在本地；“环境模拟器”和“时间推演”产生的读数只用于演示规则逻辑，不会写入任何真实传感器。

## 测试与验证

- **类型检查**：`npx tsc --noEmit` 通过
- **核心逻辑**　原有 22/22 通过；覆盖正常、边界、异常三类，包含规则优先级冲突、时间窗跨午夜、冷却边界、手动接管 30 分钟、场景、Mock 注入、控制器与编解码回退
- **恢复测试**　[新增 3 项](tools/logic-tests/tests/recovery.test.ts)均通过。正常用例按录屏顺序调用控制器并核对整份 JSON 快照。边界用例保留关闭的窗帘和空规则、空日志列表。异常用例检查空日志项、日志字段类型错误、亮度越界、非布尔开关和重复规则编号。
- **应用验证**：在 ArkUI Previewer 中完成主页面、设备面板、环境模拟器、规则编辑、规则触发、日志审计、洞察页、重置和冷启动恢复的实际操作
- **持久化验证**：注入 31℃ 并触发规则后退出重建预览进程，启动时提示“已恢复上次的宿舍状态”，31℃ 状态被正确读回（见截图 11–12）
- **验证范围**　12 月 22 日重新完成了[未签名 HAP 构建](docs/test-evidence/build-20261222.log)和 [25 项逻辑测试](docs/test-evidence/regression-20261222.log)。截图与录屏来自 12 月 15 日的 Previewer 操作。自动化测试验证了 JSON 编解码，Preferences 的跨进程恢复由上述截图和视频展示。

## 个人贡献与提交记录

徐辅辰（20240313142），24物联1，物联网工程（华为班）。项目按个人方式完成，无其他组员。GitHub 账号为 [destiny2005-dev](https://github.com/destiny2005-dev)。本仓库保留账号变更之前的原始提交、作者邮箱和时间。

| 提交 | 主要变更 | 核对位置 |
| --- | --- | --- |
| `4d3da41`、`132103f` | Stage 工程、领域模型与初始数据 | `AppScope/`、`model/`、`core/StateFactory.ts` |
| `abbb666` | 规则执行、环境推演、场景、控制器及持久化 | `core/`、`service/` |
| `d184ba7` | 主页面、规则编辑器、自定义组件 | `pages/`、`components/` |
| `a06b221` | 22 项正常、边界及异常用例 | `tools/logic-tests/tests/core.test.ts` |
| `6a5da25`、`7178e10` | 需求、架构图、运行证据、课程报告及 README | `docs/`、`README.md` |
| `ab08e09` | 补充存档校验，修正 Windows 测试入口并增加 3 项恢复用例 | `core/StateCodec.ts`、`tools/logic-tests/tests/recovery.test.ts` |
| `5584172` | 录屏索引、验收用例与复测证据 | `README.md`、`docs/test-evidence/` |

以上应用源码路径以 `entry/src/main/ets/` 为起点。报告表 4.1 列出本次账号更新前的九个提交，初版报告收录于 `7178e10`。12 月 22 日的修复、补测和交付材料整理使用了 Codex 辅助。可用 `git log --oneline` 查看完整历史，用 `git show ab08e09` 查看修复差异。

## 已知限制与说明

- 应用不接入真实传感器或真实设备，设备与环境数据均为本地 Mock 数据，符合主题三允许使用 Mock 数据的要求。
- 运行时环境为 HarmonyOS API 13；未请求网络、传感器、账号等权限。
- 未包含签名凭据；构建产物为 unsigned HAP，仅用于验证工程可构建，未提交到仓库；如需真机安装，请在 DevEco Studio 中配置自动签名后重新构建。
- 本次实际验证使用官方命令行工具链构建和 ArkUI Previewer 运行，未使用完整 IDE 的调试器/真机；工程保持标准 Stage 工程结构，可在 DevEco Studio 中打开。
- 录屏为无配音的 Previewer 帧流，叠加底部步骤字幕与触点标记；片头、片尾和冷启动转场为说明卡，操作内容为真实交互，不是预先编排的静态页面。

## 文档索引

| 文档 | 链接 |
| --- | --- |
| 软件需求说明书 | [`docs/软件需求说明书.md`](docs/软件需求说明书.md) |
| 期末大作业报告 | [`docs/report/移动应用开发基础-20240313142-徐辅辰-期末大作业报告.pdf`](docs/report/移动应用开发基础-20240313142-徐辅辰-期末大作业报告.pdf) |
| 期末大作业报告（Word） | [`docs/report/移动应用开发基础-20240313142-徐辅辰-期末大作业报告.docx`](docs/report/移动应用开发基础-20240313142-徐辅辰-期末大作业报告.docx) |
| 架构图 | [`docs/images/architecture.png`](docs/images/architecture.png) |
| 业务流程图 | [`docs/images/rule-flow.png`](docs/images/rule-flow.png) |
| 运行截图 | [`docs/screenshots`](docs/screenshots) |
| 操作录屏 | [`docs/demo/nestlight-demo.mp4`](docs/demo/nestlight-demo.mp4) |
| 测试日志 | [`docs/test-evidence/logic-tests.log`](docs/test-evidence/logic-tests.log) |
| 最新复测与构建 | [25 项测试](docs/test-evidence/regression-20261222.log) · [未签名 HAP 构建](docs/test-evidence/build-20261222.log) |
