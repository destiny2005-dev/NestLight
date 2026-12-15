# 栖光 NestLight

> 智慧宿舍场景规则编排与交互仿真系统 · HarmonyOS ArkTS / ArkUI

**《移动应用开发基础》期末大作业 · 主题三**  
徐辅辰（20240313142）· 24物联1 · 指导教师：王旗

[GitHub 仓库](https://github.com/destinycheneric02/NestLight) · [GitHub 账号](https://github.com/destinycheneric02) · [软件需求说明书](docs/软件需求说明书.md) · [操作录屏](docs/demo/nestlight-demo.mp4) · [期末报告](docs/report/移动应用开发基础-20240313142-徐辅辰-期末大作业报告.pdf)

---

## 项目简介

栖光 NestLight 是一款完全离线运行的 HarmonyOS 智能宿舍模拟应用。它把“一间四人宿舍”抽象为可观察、可控制、可推演的状态机：温度、湿度、照度、CO₂ 与在寝状态由 Mock 模拟器或时间推演改变，灯光、空调、窗帘、加湿器与循环扇由手动、场景或规则改变。

项目围绕课程主题三“智能场景规则编排与交互仿真系统”实现，重点不在静态界面，而在真实可执行的条件判断、状态更新、规则冲突裁决和本地持久化。

- **真实规则引擎**：优先级、条件组合、时间窗、冷却、设备占用、手动/场景接管、失败日志。
- **可交互的空间模拟**：设备底部面板、场景一键联动、环境模拟器、5 分钟/1.6 秒的时间推演。
- **本地持久化**：每次状态提交后 350 ms 防抖写入 Preferences，页面隐藏立即 flush；启动时校验并恢复，损坏数据回退初始状态。
- **个人独立完成**：需求、架构、全部模块、测试、文档与提交记录均由本人负责。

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

- 视频文件：[`docs/demo/nestlight-demo.mp4`](docs/demo/nestlight-demo.mp4)
- 内容：时间推演、场景切换、设备手动控制、环境模拟器注入、规则联动与日志、规则编辑、空间洞察。
- 录制方式：运行中的 ArkUI Previewer 真实帧流，底部叠加步骤字幕，触点标记按实际 tap/swipe 指令绘制；片头、片尾和冷启动转场使用说明卡。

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
- 逻辑测试：Node.js 18.20.1、TypeScript 5.7、tsx 4.19；无第三方运行时依赖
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
├─ tools/logic-tests/               22 项核心逻辑测试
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
npm install
npm run typecheck
npm test
```

预期：TypeScript 类型检查通过，22 项测试全部通过。测试日志见 [`docs/test-evidence/logic-tests.log`](docs/test-evidence/logic-tests.log)。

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
- **逻辑测试**：22/22 通过；覆盖正常、边界、异常三类，包含规则优先级冲突、时间窗跨午夜、冷却边界、手动接管 30 分钟、场景、Mock 注入、控制器与编解码回退
- **应用验证**：在 ArkUI Previewer 中完成主页面、设备面板、环境模拟器、规则编辑、规则触发、日志审计、洞察页、重置和冷启动恢复的实际操作
- **持久化验证**：注入 31℃ 并触发规则后退出重建预览进程，启动时提示“已恢复上次的宿舍状态”，31℃ 状态被正确读回（见截图 11–12）
- **证据**：[`docs/test-evidence`](docs/test-evidence)、[`docs/screenshots`](docs/screenshots)、[操作录屏](docs/demo/nestlight-demo.mp4)

## 个人贡献与提交记录

- 作者：徐辅辰，学号 20240313142，班级 24物联1，专业 物联网工程（华为班）
- 完成方式：**独立完成全部模块**——需求分析、系统架构、数据建模、规则引擎、环境推演、ArkUI 页面与组件、持久化、测试、文档与运行验证。
- 源码提交记录直接保存在本仓库的 Git 历史中；报告第 4.3 节“Git 提交记录”列出了对应的提交哈希、提交说明和涉及文件。
- GitHub 账号：[`destinycheneric02`](https://github.com/destinycheneric02)；仓库：[`destinycheneric02/NestLight`](https://github.com/destinycheneric02/NestLight)

## 已知限制与说明

- 应用不接入真实传感器或真实设备，设备与环境数据均为本地 Mock 数据，这是课程主题三的明确要求。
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

## 独立完成声明

本作品为《移动应用开发基础》期末大作业的个人独立完成项目。本人负责全部模块，包括但不限于：需求分析、系统架构、数据建模、规则引擎、环境推演、场景与舒适度算法、ArkUI 页面与自定义组件、场景/设备/模拟器/编辑器交互、Preferences 持久化、逻辑测试、文档与运行验证。项目不包含其他成员代码，Git 提交记录与源码内容一致。
