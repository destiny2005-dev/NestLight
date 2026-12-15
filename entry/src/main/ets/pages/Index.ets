import { common } from '@kit.AbilityKit';
import { router } from '@kit.ArkUI';
import {
  absoluteMinute,
  AcMode,
  ActuatorState,
  DeviceKind,
  DevicePatch,
  LogCategory,
  LogEntry,
  MockEnvironment,
  NestState,
  Rule,
  RuleEditorParams,
  SceneSpec,
  SIMULATION_INTERVAL_MS,
  SIMULATION_STEP_MINUTES
} from '../model/Domain';
import {
  acModeLabel,
  acModeOptions,
  colorTempLabel,
  deviceAccent,
  deviceGlyph,
  deviceLabel,
  deviceRoom,
  deviceStateText,
  priorityColor,
  priorityLabel,
  sensorAccent,
  sensorGlyph,
  sensorLabel,
  sensorRangeRatio,
  sensorStatus,
  sensorUnit,
  sensorValueText
} from '../model/Catalog';
import { formatClock, formatKwh, formatWeekLabel } from '../common/Format';
import { Theme } from '../common/Theme';
import { SCENES, findScene } from '../core/Scenes';
import { ruleActionSummary, ruleConditionSummary, ruleMetaText } from '../core/RuleText';
import { comfortAdvice, comfortLabel, computeComfort } from '../core/Comfort';
import { NestController } from '../service/NestController';
import { StorageService } from '../service/StorageService';
import { EnvTile } from '../components/EnvTile';
import { SceneCard } from '../components/SceneCard';
import { DeviceRow } from '../components/DeviceRow';
import { RuleCard } from '../components/RuleCard';
import { PillChip } from '../components/PillChip';

const TAB_SPACE = 0;
const TAB_RULES = 1;
const TAB_INSIGHTS = 2;

const SHEET_NONE = '';
const SHEET_DEVICE = 'device';
const SHEET_LAB = 'lab';
const SHEET_RESET = 'reset';

@Entry
@Component
struct Index {
  @State state: NestState = NestController.reset();
  @State currentTab: number = TAB_SPACE;
  @State sheet: string = SHEET_NONE;
  @State activeDeviceId: string = '';
  @State simRunning: boolean = false;
  @State manualDirty: boolean = false;
  @State toastText: string = '';
  @State labTemperature: number = 25.4;
  @State labHumidity: number = 48;
  @State labIlluminance: number = 280;
  @State labCo2: number = 780;
  @State labPresence: boolean = true;

  private serviceContext: common.UIAbilityContext = getContext(this) as common.UIAbilityContext;
  private scroller: Scroller = new Scroller();
  private firstShow: boolean = true;
  private loading: boolean = false;
  private simTimerId: number = -1;
  private saveTimerId: number = -1;
  private toastTimerId: number = -1;
  private colorTemps: number[] = [2700, 4200, 6000];
  private levels: number[] = [1, 2, 3];
  private weekKeys: string[] = ['d0', 'd1', 'd2', 'd3', 'd4', 'd5', 'd6'];

  aboutToAppear(): void {
    this.loadState(true);
  }

  onPageShow(): void {
    if (!this.firstShow) {
      const notice = AppStorage.get<string>('nestlight_notice');
      if (notice !== undefined && notice !== '') {
        this.showToast(notice);
        AppStorage.setOrCreate<string>('nestlight_notice', '');
      }
      this.loadState(false);
    } else {
      this.firstShow = false;
    }
  }

  onPageHide(): void {
    this.stopSimulation();
    this.persistNow();
  }

  aboutToDisappear(): void {
    this.stopSimulation();
    this.clearTimers();
  }

  onBackPress(): boolean {
    if (this.sheet !== SHEET_NONE) {
      this.closeSheet();
      return true;
    }
    return false;
  }

  private async loadState(announce: boolean): Promise<void> {
    if (this.loading) {
      return;
    }
    this.loading = true;
    try {
      const outcome = await StorageService.load(this.serviceContext);
      this.state = outcome.state;
      if (outcome.message !== '') {
        this.showToast(outcome.message);
      } else if (announce && outcome.restored) {
        this.showToast('已恢复上次的宿舍状态');
      }
      if (!outcome.restored) {
        this.scheduleSave();
      }
    } finally {
      this.loading = false;
    }
  }

  private async persistNow(): Promise<void> {
    if (this.saveTimerId !== -1) {
      clearTimeout(this.saveTimerId);
      this.saveTimerId = -1;
    }
    const saved = await StorageService.save(this.serviceContext, this.state);
    if (!saved) {
      this.showToast('保存失败，请稍后重试');
    }
  }

  private scheduleSave(): void {
    if (this.saveTimerId !== -1) {
      clearTimeout(this.saveTimerId);
    }
    this.saveTimerId = setTimeout(() => {
      this.saveTimerId = -1;
      this.persistNow();
    }, 350);
  }

  private clearTimers(): void {
    if (this.simTimerId !== -1) {
      clearInterval(this.simTimerId);
      this.simTimerId = -1;
    }
    if (this.saveTimerId !== -1) {
      clearTimeout(this.saveTimerId);
      this.saveTimerId = -1;
    }
    if (this.toastTimerId !== -1) {
      clearTimeout(this.toastTimerId);
      this.toastTimerId = -1;
    }
  }

  private showToast(text: string): void {
    this.toastText = text;
    if (this.toastTimerId !== -1) {
      clearTimeout(this.toastTimerId);
    }
    this.toastTimerId = setTimeout(() => {
      this.toastText = '';
      this.toastTimerId = -1;
    }, 2400);
  }

  private commit(next: NestState): void {
    this.state = next;
    this.scheduleSave();
  }

  private greeting(): string {
    const minute = this.state.minuteOfDay;
    if (minute >= 5 * 60 && minute < 11 * 60) {
      return '早上好';
    }
    if (minute >= 11 * 60 && minute < 14 * 60) {
      return '中午好';
    }
    if (minute >= 14 * 60 && minute < 18 * 60) {
      return '下午好';
    }
    if (minute >= 18 * 60 && minute < 23 * 60) {
      return '晚上好';
    }
    return '夜深了';
  }

  private sensorValue(id: string): number {
    for (let index = 0; index < this.state.sensors.length; index += 1) {
      if (this.state.sensors[index].id === id) {
        return this.state.sensors[index].value;
      }
    }
    return 0;
  }

  private sensorReadout(id: string): string {
    const value = this.sensorValue(id);
    if (id === 'temperature') {
      return value.toFixed(1);
    }
    return `${Math.round(value)}`;
  }

  private currentSceneName(): string {
    const scene = findScene(this.state.lastSceneId);
    return scene === null ? '自由调节' : scene.name;
  }

  private enabledRuleCount(): number {
    let count = 0;
    for (let index = 0; index < this.state.rules.length; index += 1) {
      if (this.state.rules[index].enabled) {
        count += 1;
      }
    }
    return count;
  }

  private runningDeviceCount(): number {
    let count = 0;
    for (let index = 0; index < this.state.devices.length; index += 1) {
      if (this.state.devices[index].power) {
        count += 1;
      }
    }
    return count;
  }

  private activeDevice(): ActuatorState {
    for (let index = 0; index < this.state.devices.length; index += 1) {
      if (this.state.devices[index].id === this.activeDeviceId) {
        return this.state.devices[index];
      }
    }
    return this.state.devices[0];
  }

  private overrideMinutes(device: ActuatorState): number {
    return Math.max(0, Math.ceil(device.overrideUntil - absoluteMinute(this.state)));
  }

  private switchTab(index: number): void {
    if (index === this.currentTab) {
      return;
    }
    this.currentTab = index;
    this.scroller.scrollEdge(Edge.Top);
  }

  private stopSimulation(): void {
    if (this.simTimerId !== -1) {
      clearInterval(this.simTimerId);
      this.simTimerId = -1;
    }
    this.simRunning = false;
  }

  private toggleSimulation(): void {
    if (this.sheet !== SHEET_NONE) {
      return;
    }
    if (this.simRunning) {
      this.stopSimulation();
      this.showToast('模拟已暂停');
      return;
    }
    this.simRunning = true;
    this.simTimerId = setInterval(() => {
      this.tickSimulation();
    }, SIMULATION_INTERVAL_MS);
    this.showToast('实时推演开始 · 每 1.6 秒推进 5 分钟');
  }

  private tickSimulation(): void {
    if (!this.simRunning) {
      return;
    }
    const outcome = NestController.tick(this.state, SIMULATION_STEP_MINUTES);
    this.state = outcome.state;
    this.scheduleSave();
    if (outcome.firedRuleNames.length > 0) {
      this.showToast(`自动执行 · ${outcome.firedRuleNames.join('、')}`);
    }
  }

  private openDeviceSheet(deviceId: string): void {
    this.stopSimulation();
    this.activeDeviceId = deviceId;
    this.manualDirty = false;
    this.sheet = SHEET_DEVICE;
  }

  private openLab(): void {
    this.stopSimulation();
    this.labTemperature = this.sensorValue('temperature');
    this.labHumidity = this.sensorValue('humidity');
    this.labIlluminance = this.sensorValue('illuminance');
    this.labCo2 = this.sensorValue('co2');
    this.labPresence = this.sensorValue('presence') >= 0.5;
    this.sheet = SHEET_LAB;
  }

  private openResetSheet(): void {
    this.stopSimulation();
    this.sheet = SHEET_RESET;
  }

  private closeSheet(): void {
    const closing = this.sheet;
    const closingDevice = this.activeDeviceId;
    const dirty = this.manualDirty;
    this.sheet = SHEET_NONE;
    this.activeDeviceId = '';
    this.manualDirty = false;
    if (closing === SHEET_DEVICE && dirty) {
      let next = NestController.recordManualSession(this.state, closingDevice);
      const outcome = NestController.runRules(next);
      this.commit(outcome.state);
      if (outcome.firedRuleNames.length > 0) {
        this.showToast(`自动执行 · ${outcome.firedRuleNames.join('、')}`);
      }
    }
  }

  private applyPreset(sceneId: string): void {
    const scene = findScene(sceneId);
    if (scene === null) {
      return;
    }
    this.stopSimulation();
    this.commit(NestController.applyScene(this.state, sceneId));
    this.showToast(`${scene.name}模式已就位`);
  }

  private manualUpdate(deviceId: string, patch: DevicePatch): void {
    this.manualDirty = true;
    this.commit(NestController.manualSet(this.state, deviceId, patch));
  }

  private togglePower(device: ActuatorState, isOn: boolean): void {
    this.manualUpdate(device.id, { power: isOn });
  }

  private releaseOverride(deviceId: string): void {
    this.commit(NestController.clearOverride(this.state, deviceId));
    this.showToast('已恢复自动控制');
  }

  private applyLabEnvironment(): void {
    const environment: MockEnvironment = {
      temperature: this.labTemperature,
      humidity: this.labHumidity,
      illuminance: this.labIlluminance,
      co2: this.labCo2,
      presence: this.labPresence
    };
    const outcome = NestController.applyMockEnvironment(this.state, environment);
    this.state = outcome.state;
    this.sheet = SHEET_NONE;
    this.activeDeviceId = '';
    this.scheduleSave();
    if (outcome.firedRuleNames.length > 0) {
      this.showToast(`规则已响应 · ${outcome.firedRuleNames.join('、')}`);
    } else {
      this.showToast('环境读数已注入，暂未触发规则');
    }
  }

  private advanceTimeFromLab(): void {
    const outcome = NestController.tick(this.state, 30);
    this.state = outcome.state;
    this.sheet = SHEET_NONE;
    this.activeDeviceId = '';
    this.scheduleSave();
    if (outcome.firedRuleNames.length > 0) {
      this.showToast(`推演 30 分钟 · 自动执行 ${outcome.firedRuleNames.join('、')}`);
    } else {
      this.showToast('模拟时间已推进 30 分钟');
    }
  }

  private confirmReset(): void {
    this.stopSimulation();
    this.state = NestController.reset();
    this.sheet = SHEET_NONE;
    this.activeDeviceId = '';
    this.scheduleSave();
    this.showToast('演示数据已恢复初始状态');
  }

  private toggleRule(ruleId: string, enabled: boolean): void {
    this.commit(NestController.setRuleEnabled(this.state, ruleId, enabled));
    this.showToast(enabled ? '规则已启用' : '规则已停用');
  }

  private runRulesNow(): void {
    const outcome = NestController.runRules(this.state);
    this.commit(outcome.state);
    if (outcome.firedRuleNames.length > 0) {
      this.showToast(`已执行 · ${outcome.firedRuleNames.join('、')}`);
    } else {
      this.showToast('当前没有满足条件的规则');
    }
  }

  private async openRuleEditor(ruleId: string): Promise<void> {
    this.stopSimulation();
    this.sheet = SHEET_NONE;
    await this.persistNow();
    const params: RuleEditorParams = { ruleId: ruleId };
    try {
      await router.pushUrl({ url: 'pages/RuleEditor', params: params });
    } catch (error) {
      this.showToast('无法打开规则编辑器');
    }
  }

  private lastFiredText(rule: Rule): string {
    if (rule.lastFiredAt < 0) {
      return '尚未触发';
    }
    return `最近触发 ${formatClock(rule.lastFiredAt % 1440)}`;
  }

  private logColor(log: LogEntry): string {
    if (log.category === LogCategory.Rule) {
      return log.success ? Theme.GOLD : Theme.DANGER;
    }
    if (log.category === LogCategory.Manual) {
      return Theme.BLUE;
    }
    if (log.category === LogCategory.Scene) {
      return Theme.TERRACOTTA;
    }
    if (log.category === LogCategory.Mock) {
      return Theme.AQUA;
    }
    return Theme.MUTED;
  }

  private logCategoryName(log: LogEntry): string {
    if (log.category === LogCategory.Rule) {
      return '自动化';
    }
    if (log.category === LogCategory.Manual) {
      return '手动';
    }
    if (log.category === LogCategory.Scene) {
      return '场景';
    }
    if (log.category === LogCategory.Mock) {
      return '模拟';
    }
    return '系统';
  }

  private weeklyTotal(): number {
    let total = 0;
    for (let index = 0; index < this.state.weeklyKwh.length; index += 1) {
      total += this.state.weeklyKwh[index];
    }
    return total;
  }

  private weeklyMax(): number {
    let max = 0.1;
    for (let index = 0; index < this.state.weeklyKwh.length; index += 1) {
      if (this.state.weeklyKwh[index] > max) {
        max = this.state.weeklyKwh[index];
      }
    }
    return max;
  }

  private barHeight(value: number): number {
    return 14 + value / this.weeklyMax() * 76;
  }

  private sceneKey(scene: SceneSpec): string {
    return `${scene.id}-${this.state.lastSceneId === scene.id}`;
  }

  private deviceRowKey(device: ActuatorState): string {
    return JSON.stringify(device);
  }

  private ruleCardKey(rule: Rule): string {
    return JSON.stringify(rule);
  }

  @Builder
  header() {
    Row() {
      Row() {
        Text('栖')
          .fontSize(17)
          .fontWeight(FontWeight.Bold)
          .fontColor(Theme.LIME)
          .textAlign(TextAlign.Center)
          .width(36)
          .height(36)
          .backgroundColor(Theme.FOREST)
          .borderRadius(12)
        Column() {
          Text('栖光')
            .fontSize(20)
            .fontWeight(FontWeight.Bold)
            .fontColor(Theme.INK)
          Text(this.simRunning ? '实时推演 · 5 MIN/TICK' : 'ROOM 402 · NESTLIGHT')
            .fontSize(8)
            .fontColor(Theme.MUTED)
            .letterSpacing(1.2)
            .margin({ top: 2 })
        }
        .alignItems(HorizontalAlign.Start)
        .margin({ left: 9 })
      }
      .alignItems(VerticalAlign.Center)

      Blank()

      Row({ space: 8 }) {
        Row() {
          Text(this.simRunning ? '暂停' : '运行')
            .fontSize(10)
            .fontWeight(FontWeight.Medium)
            .fontColor(this.simRunning ? Theme.LIME : Theme.INK)
        }
        .width(34)
        .height(34)
        .justifyContent(FlexAlign.Center)
        .backgroundColor(this.simRunning ? Theme.FOREST : Theme.SURFACE)
        .borderRadius(17)
        .onClick(() => {
          this.toggleSimulation();
        })

        Text('模拟器')
          .fontSize(11)
          .fontWeight(FontWeight.Medium)
          .fontColor(Theme.INK)
          .padding({ left: 12, right: 12, top: 9, bottom: 9 })
          .backgroundColor(Theme.LIME)
          .borderRadius(19)
          .onClick(() => {
            this.openLab();
          })
      }
      .alignItems(VerticalAlign.Center)
    }
    .width('100%')
    .padding({ left: 20, right: 20, top: 22, bottom: 8 })
    .alignItems(VerticalAlign.Center)
  }

  @Builder
  homeContent() {
    Text(this.greeting())
      .fontSize(25)
      .fontWeight(FontWeight.Bold)
      .fontColor(Theme.INK)
      .margin({ top: 10 })
    Text(this.simRunning ? '空间正在自主推演，规则会随时间与环境持续评估。' : '让宿舍，跟着你的节奏呼吸。')
      .fontSize(12)
      .fontColor(Theme.MUTED)
      .margin({ top: 5 })

    this.heroCard()

    Row({ space: 10 }) {
      this.envCell('temperature')
      this.envCell('humidity')
    }
    .width('100%')
    .margin({ top: 12 })

    Row({ space: 10 }) {
      this.envCell('illuminance')
      this.envCell('co2')
    }
    .width('100%')
    .margin({ top: 10 })

    Row() {
      Column() {
        Text('场景节奏')
          .fontSize(17)
          .fontWeight(FontWeight.Bold)
          .fontColor(Theme.INK)
        Text('SCENES')
          .fontSize(8)
          .fontColor(Theme.MUTED)
          .letterSpacing(1.4)
          .margin({ top: 2 })
      }
      .alignItems(HorizontalAlign.Start)

      Blank()

      Text('一键切换')
        .fontSize(10)
        .fontColor(Theme.MUTED)
    }
    .width('100%')
    .margin({ top: 24 })
    .alignItems(VerticalAlign.Bottom)

    Scroll() {
      Row() {
        ForEach(SCENES, (scene: SceneSpec) => {
          SceneCard({
            name: scene.name,
            subtitle: scene.subtitle,
            glyph: scene.glyph,
            accent: scene.accent,
            ink: scene.ink,
            active: this.state.lastSceneId === scene.id,
            onTap: () => {
              this.applyPreset(scene.id);
            }
          })
        }, (scene: SceneSpec) => this.sceneKey(scene))
      }
    }
    .width('100%')
    .height(148)
    .scrollable(ScrollDirection.Horizontal)
    .scrollBar(BarState.Off)
    .margin({ top: 10 })

    Row() {
      Column() {
        Text('设备')
          .fontSize(17)
          .fontWeight(FontWeight.Bold)
          .fontColor(Theme.INK)
        Text('DEVICES')
          .fontSize(8)
          .fontColor(Theme.MUTED)
          .letterSpacing(1.4)
          .margin({ top: 2 })
      }
      .alignItems(HorizontalAlign.Start)

      Blank()

      Text(`${this.runningDeviceCount()} 台运行中`)
        .fontSize(10)
        .fontColor(Theme.MUTED)
    }
    .width('100%')
    .margin({ top: 22, bottom: 12 })
    .alignItems(VerticalAlign.Bottom)

    ForEach(this.state.devices, (device: ActuatorState) => {
      DeviceRow({
        glyph: deviceGlyph(device.kind),
        name: deviceLabel(device.kind),
        room: deviceRoom(device.kind),
        summary: deviceStateText(device),
        accent: deviceAccent(device.kind),
        isOn: device.power,
        onTap: () => {
          this.openDeviceSheet(device.id);
        }
      })
    }, (device: ActuatorState) => this.deviceRowKey(device))

    Row() {
      Text('本地优先 · 数据自动保存')
        .fontSize(10)
        .fontColor(Theme.MUTED)
    }
    .width('100%')
    .justifyContent(FlexAlign.Center)
    .margin({ top: 8, bottom: 4 })
  }

  @Builder
  heroCard() {
    Stack({ alignContent: Alignment.TopStart }) {
      Row()
        .width(190)
        .height(190)
        .borderRadius(95)
        .backgroundColor('#FFFFFF')
        .opacity(0.045)
        .position({ x: 188, y: -92 })
      Row()
        .width(110)
        .height(110)
        .borderRadius(55)
        .backgroundColor('#D7F36B')
        .opacity(0.08)
        .position({ x: -40, y: 140 })

      Column() {
        Row() {
          Text('LIVING CLIMATE')
            .fontSize(9)
            .fontColor('#BFD0C3')
            .letterSpacing(1.3)
          Blank()
          Text(this.simRunning ? `LIVE · ${formatClock(this.state.minuteOfDay)}` : `${formatClock(this.state.minuteOfDay)} · 模拟`)
            .fontSize(10)
            .fontColor(this.simRunning ? Theme.LIME : '#D8E2DA')
        }
        .width('100%')

        Row() {
          Column() {
            Row() {
              Text(this.sensorValue('temperature').toFixed(1))
                .fontSize(50)
                .fontWeight(FontWeight.Bold)
                .fontColor(Theme.CREAM)
              Text('℃')
                .fontSize(17)
                .fontColor('#D8E2DA')
                .margin({ left: 4, bottom: 8 })
            }
            .alignItems(VerticalAlign.Bottom)

            Text(`体感${sensorStatus('temperature', this.sensorValue('temperature'))} · 湿度 ${Math.round(this.sensorValue('humidity'))}%`)
              .fontSize(11)
              .fontColor('#CFDAD2')
              .margin({ top: 4 })
          }
          .alignItems(HorizontalAlign.Start)
          .layoutWeight(1)

          Stack() {
            Progress({ value: computeComfort(this.state.sensors), total: 100, type: ProgressType.Ring })
              .width(88)
              .height(88)
              .color(Theme.LIME)
              .backgroundColor('#2AFFFFFF')
              .style({ strokeWidth: 8 })
            Column() {
              Text(`${computeComfort(this.state.sensors)}`)
                .fontSize(25)
                .fontWeight(FontWeight.Bold)
                .fontColor(Theme.CREAM)
              Text('舒适度')
                .fontSize(9)
                .fontColor('#CDD9D1')
                .margin({ top: 1 })
            }
          }
        }
        .width('100%')
        .alignItems(VerticalAlign.Center)
        .margin({ top: 2 })

        Row() {
          Text('当前节奏')
            .fontSize(10)
            .fontColor('#B9CABF')
          Text(this.currentSceneName())
            .fontSize(12)
            .fontWeight(FontWeight.Medium)
            .fontColor(Theme.LIME)
            .margin({ left: 6 })
          Blank()
          Text(comfortLabel(computeComfort(this.state.sensors)))
            .fontSize(10)
            .fontColor('#D8E2DA')
        }
        .width('100%')
        .margin({ top: 10 })
      }
      .width('100%')
      .padding(20)
      .alignItems(HorizontalAlign.Start)
    }
    .width('100%')
    .height(184)
    .margin({ top: 19 })
    .borderRadius(30)
    .clip(true)
    .linearGradient({
      angle: 135,
      colors: [['#173B2E', 0.0], ['#244C3B', 0.52], ['#3A634D', 1.0]]
    })
    .shadow({ radius: 24, color: '#26101F19', offsetX: 0, offsetY: 12 })
  }

  @Builder
  envCell(id: string) {
    Column() {
      EnvTile({
        glyph: sensorGlyph(id),
        label: sensorLabel(id),
        value: this.sensorReadout(id),
        unit: sensorUnit(id),
        status: sensorStatus(id, this.sensorValue(id)),
        accent: sensorAccent(id),
        ratio: sensorRangeRatio(id, this.sensorValue(id))
      })
    }
    .layoutWeight(1)
  }

  @Builder
  rulesContent() {
    Text('自动化规则')
      .fontSize(25)
      .fontWeight(FontWeight.Bold)
      .fontColor(Theme.INK)
      .margin({ top: 10 })
    Text('让空间自己思考，把重复的决定交给规则。')
      .fontSize(12)
      .fontColor(Theme.MUTED)
      .margin({ top: 5 })

    Row() {
      Column() {
        Text('AUTOMATION LAB')
          .fontSize(9)
          .fontColor('#BFD0C3')
          .letterSpacing(1.3)
        Row() {
          Text(`${this.enabledRuleCount()}`)
            .fontSize(42)
            .fontWeight(FontWeight.Bold)
            .fontColor(Theme.CREAM)
          Text(' 条规则在线')
            .fontSize(12)
            .fontColor('#D8E2DA')
            .margin({ left: 3, bottom: 8 })
        }
        .alignItems(VerticalAlign.Bottom)
        .margin({ top: 2 })
        Text('按优先级、冷却时间与手动接管协同执行')
          .fontSize(10)
          .fontColor('#C6D4C9')
          .margin({ top: 2 })
      }
      .alignItems(HorizontalAlign.Start)
      .layoutWeight(1)

      Button('＋ 新建规则')
        .fontSize(12)
        .fontWeight(FontWeight.Medium)
        .fontColor(Theme.INK)
        .backgroundColor(Theme.LIME)
        .height(42)
        .padding({ left: 14, right: 14 })
        .onClick(() => {
          this.openRuleEditor('');
        })
    }
    .width('100%')
    .padding(18)
    .margin({ top: 18 })
    .alignItems(VerticalAlign.Center)
    .borderRadius(26)
    .linearGradient({
      angle: 135,
      colors: [['#193C2F', 0.0], ['#244B3A', 0.55], ['#365D48', 1.0]]
    })
    .shadow({ radius: 18, color: '#1F101F19', offsetX: 0, offsetY: 8 })

    Row() {
      Text('规则列表')
        .fontSize(17)
        .fontWeight(FontWeight.Bold)
        .fontColor(Theme.INK)
      Blank()
      Text('立即运行')
        .fontSize(11)
        .fontWeight(FontWeight.Medium)
        .fontColor(Theme.FOREST)
        .padding({ left: 10, right: 10, top: 6, bottom: 6 })
        .backgroundColor('#E5EBD8')
        .borderRadius(14)
        .onClick(() => {
          this.runRulesNow();
        })
    }
    .width('100%')
    .margin({ top: 22, bottom: 12 })
    .alignItems(VerticalAlign.Center)

    if (this.state.rules.length === 0) {
      Column() {
        Text('还没有自动化规则')
          .fontSize(15)
          .fontWeight(FontWeight.Medium)
          .fontColor(Theme.INK)
        Text('创建一条规则，让空间在你忙碌时也保持舒服。')
          .fontSize(11)
          .fontColor(Theme.MUTED)
          .margin({ top: 6 })
          .textAlign(TextAlign.Center)
        Button('＋ 新建规则')
          .fontSize(12)
          .fontColor(Theme.CREAM)
          .backgroundColor(Theme.FOREST)
          .height(40)
          .margin({ top: 14 })
          .onClick(() => {
            this.openRuleEditor('');
          })
      }
      .width('100%')
      .padding(24)
      .backgroundColor(Theme.SURFACE)
      .borderRadius(24)
      .margin({ bottom: 12 })
    } else {
      ForEach(this.state.rules, (rule: Rule) => {
        RuleCard({
          name: rule.name,
          ruleEnabled: rule.enabled,
          priorityText: priorityLabel(rule.priority),
          priorityColor: priorityColor(rule.priority),
          conditionText: ruleConditionSummary(rule),
          actionText: ruleActionSummary(rule, 2),
          metaText: ruleMetaText(rule),
          lastFiredText: this.lastFiredText(rule),
          onToggle: (enabled: boolean) => {
            this.toggleRule(rule.id, enabled);
          },
          onEdit: () => {
            this.openRuleEditor(rule.id);
          }
        })
      }, (rule: Rule) => this.ruleCardKey(rule))
    }

    Row() {
      Text('最近联动')
        .fontSize(17)
        .fontWeight(FontWeight.Bold)
        .fontColor(Theme.INK)
      Blank()
      Text('实时审计')
        .fontSize(10)
        .fontColor(Theme.MUTED)
    }
    .width('100%')
    .margin({ top: 14, bottom: 10 })
    .alignItems(VerticalAlign.Bottom)

    if (this.state.logs.length === 0) {
      Row() {
        Text('还没有联动记录，打开模拟器试试。')
          .fontSize(11)
          .fontColor(Theme.MUTED)
      }
      .width('100%')
      .padding(18)
      .backgroundColor(Theme.SURFACE)
      .borderRadius(20)
    } else {
      Column() {
        ForEach(this.state.logs.slice(0, 6), (log: LogEntry) => {
          Column() {
            Row() {
              Row()
                .width(6)
                .height(6)
                .borderRadius(3)
                .backgroundColor(this.logColor(log))
              Text(log.title)
                .fontSize(12)
                .fontWeight(FontWeight.Medium)
                .fontColor(Theme.INK)
                .margin({ left: 8 })
                .layoutWeight(1)
                .maxLines(1)
                .textOverflow({ overflow: TextOverflow.Ellipsis })
              Text(formatClock(log.at % 1440))
                .fontSize(10)
                .fontColor(Theme.MUTED)
            }
            .width('100%')
            .alignItems(VerticalAlign.Center)
            Row() {
              Text(this.logCategoryName(log))
                .fontSize(9)
                .fontColor(this.logColor(log))
                .margin({ right: 7 })
              Text(log.detail)
                .fontSize(10)
                .fontColor(Theme.MUTED)
                .layoutWeight(1)
                .maxLines(2)
                .textOverflow({ overflow: TextOverflow.Ellipsis })
            }
            .width('100%')
            .alignItems(VerticalAlign.Top)
            .margin({ top: 5 })
          }
          .width('100%')
          .padding(12)
          .backgroundColor(Theme.SURFACE_ALT)
          .borderRadius(16)
          .margin({ bottom: 8 })
        }, (log: LogEntry) => log.id)
      }
      .width('100%')
      .padding(8)
      .backgroundColor(Theme.SURFACE)
      .borderRadius(24)
    }

    Text('每次环境变化都会先判断时间窗、阈值、冷却和手动接管，再按优先级写入设备。')
      .fontSize(10)
      .fontColor(Theme.MUTED)
      .lineHeight(16)
      .margin({ top: 12 })
  }

  @Builder
  insightsContent() {
    Text('空间洞察')
      .fontSize(25)
      .fontWeight(FontWeight.Bold)
      .fontColor(Theme.INK)
      .margin({ top: 10 })
    Text('把每一度电，都用在舒服的地方。')
      .fontSize(12)
      .fontColor(Theme.MUTED)
      .margin({ top: 5 })

    Row({ space: 10 }) {
      this.statCard('本周耗电', formatKwh(this.weeklyTotal()), 'kWh', '近 7 天累计')
      this.statCard('自动化动作', `${this.state.autoActionsToday}`, '次', '今日')
    }
    .width('100%')
    .margin({ top: 18 })

    Row({ space: 10 }) {
      this.statCard('手动接管', `${this.state.manualActionsToday}`, '次', '今日')
      this.statCard('场景联动', `${this.state.scenesAppliedToday}`, '次', '今日')
    }
    .width('100%')
    .margin({ top: 10 })

    Column() {
      Row() {
        Column() {
          Text('近 7 天耗电')
            .fontSize(14)
            .fontWeight(FontWeight.Medium)
            .fontColor(Theme.INK)
          Text('WEEKLY ENERGY')
            .fontSize(8)
            .fontColor(Theme.MUTED)
            .letterSpacing(1.2)
            .margin({ top: 2 })
        }
        .alignItems(HorizontalAlign.Start)

        Blank()

        Text('kWh')
          .fontSize(10)
          .fontColor(Theme.MUTED)
      }
      .width('100%')

      Row() {
        ForEach(this.state.weeklyKwh, (value: number, index: number) => {
          Column() {
            Text(value.toFixed(1))
              .fontSize(8)
              .fontColor(index === 6 ? Theme.FOREST : Theme.MUTED)
            Blank()
            Row()
              .width(16)
              .height(this.barHeight(value))
              .borderRadius(8)
              .backgroundColor(index === 6 ? Theme.FOREST : '#DCE7D8')
            Text(formatWeekLabel(index))
              .fontSize(9)
              .fontColor(index === 6 ? Theme.INK : Theme.MUTED)
              .margin({ top: 6 })
          }
          .height(126)
          .layoutWeight(1)
          .justifyContent(FlexAlign.End)
          .alignItems(HorizontalAlign.Center)
        }, (value: number, index: number) => `${this.weekKeys[index]}-${value.toFixed(4)}`)
      }
      .width('100%')
      .margin({ top: 16 })
      .alignItems(VerticalAlign.Bottom)
    }
    .width('100%')
    .padding(18)
    .margin({ top: 16 })
    .backgroundColor(Theme.SURFACE)
    .borderRadius(24)
    .alignItems(HorizontalAlign.Start)
    .shadow({ radius: 14, color: '#0C1B2B25', offsetX: 0, offsetY: 6 })

    Column() {
      Text('节能建议')
        .fontSize(14)
        .fontWeight(FontWeight.Medium)
        .fontColor(Theme.INK)
      ForEach(comfortAdvice(this.state), (advice: string, index: number) => {
        Row() {
          Text('0' + `${index + 1}`)
            .fontSize(9)
            .fontWeight(FontWeight.Bold)
            .fontColor(Theme.FOREST)
            .letterSpacing(0.5)
            .margin({ right: 10 })
          Text(advice)
            .fontSize(11)
            .fontColor(Theme.INK_SOFT)
            .lineHeight(17)
            .layoutWeight(1)
        }
        .width('100%')
        .margin({ top: index === 0 ? 12 : 10 })
        .alignItems(VerticalAlign.Top)
      }, (advice: string, index: number) => `${index}-${advice}`)
    }
    .width('100%')
    .padding(18)
    .margin({ top: 14 })
    .backgroundColor('#E9EED7')
    .borderRadius(24)
    .alignItems(HorizontalAlign.Start)

    Column() {
      Row() {
        Row() {
          Text('栖')
            .fontSize(14)
            .fontWeight(FontWeight.Bold)
            .fontColor(Theme.LIME)
            .textAlign(TextAlign.Center)
            .width(34)
            .height(34)
            .backgroundColor(Theme.FOREST)
            .borderRadius(12)
        }
        Column() {
          Text('想验证规则如何联动？')
            .fontSize(14)
            .fontWeight(FontWeight.Medium)
            .fontColor(Theme.CREAM)
          Text('打开环境模拟器，注入温度、光照与人员状态。')
            .fontSize(10)
            .fontColor('#C9D8CD')
            .margin({ top: 3 })
        }
        .alignItems(HorizontalAlign.Start)
        .margin({ left: 10 })
        .layoutWeight(1)
      }
      .width('100%')
      .alignItems(VerticalAlign.Center)

      Button('打开模拟器')
        .fontSize(12)
        .fontWeight(FontWeight.Medium)
        .fontColor(Theme.INK)
        .backgroundColor(Theme.LIME)
        .height(40)
        .margin({ top: 14 })
        .onClick(() => {
          this.openLab();
        })
    }
    .width('100%')
    .padding(18)
    .margin({ top: 14 })
    .alignItems(HorizontalAlign.Start)
    .borderRadius(24)
    .linearGradient({
      angle: 135,
      colors: [['#173A2D', 0.0], ['#264D3C', 0.6], ['#395F49', 1.0]]
    })

    Column() {
      Row() {
        Text('数据与存储')
          .fontSize(14)
          .fontWeight(FontWeight.Medium)
          .fontColor(Theme.INK)
        Blank()
        Text('重置演示数据')
          .fontSize(11)
          .fontColor(Theme.DANGER)
          .onClick(() => {
            this.openResetSheet();
          })
      }
      .width('100%')
      Text(`Preferences 本地自动保存 · ${this.state.rules.length} 条规则 · 5 台设备`)
        .fontSize(10)
        .fontColor(Theme.MUTED)
        .margin({ top: 8 })
      Text('本作品使用真实的条件判断与状态更新，设备与环境读数由 Mock 数据驱动。')
        .fontSize(10)
        .fontColor(Theme.MUTED)
        .lineHeight(15)
        .margin({ top: 6 })
    }
    .width('100%')
    .padding(18)
    .margin({ top: 14 })
    .backgroundColor(Theme.SURFACE)
    .borderRadius(24)
    .alignItems(HorizontalAlign.Start)

    Text('NestLight 1.0.0 · 栖光')
      .fontSize(10)
      .fontColor(Theme.MUTED)
      .width('100%')
      .textAlign(TextAlign.Center)
      .margin({ top: 18, bottom: 4 })
  }

  @Builder
  statCard(label: string, value: string, unit: string, caption: string) {
    Column() {
      Text(label)
        .fontSize(10)
        .fontColor(Theme.MUTED)
      Row() {
        Text(value)
          .fontSize(26)
          .fontWeight(FontWeight.Bold)
          .fontColor(Theme.INK)
        Text(unit)
          .fontSize(10)
          .fontColor(Theme.MUTED)
          .margin({ left: 3, bottom: 4 })
      }
      .alignItems(VerticalAlign.Bottom)
      .margin({ top: 4 })
      Text(caption)
        .fontSize(9)
        .fontColor(Theme.MUTED)
        .margin({ top: 2 })
    }
    .width('100%')
    .padding(14)
    .alignItems(HorizontalAlign.Start)
    .backgroundColor(Theme.SURFACE)
    .borderRadius(22)
    .shadow({ radius: 12, color: '#081B2B25', offsetX: 0, offsetY: 5 })
    .layoutWeight(1)
  }

  @Builder
  bottomNav() {
    Row() {
      this.navItem(TAB_SPACE, '空间')
      this.navItem(TAB_RULES, '规则')
      this.navItem(TAB_INSIGHTS, '洞察')
    }
    .width('100%')
    .height(60)
    .padding(5)
    .margin({ left: 20, right: 20, bottom: 12 })
    .backgroundColor(Theme.SURFACE)
    .borderRadius(30)
    .shadow({ radius: 20, color: '#1A1B2B25', offsetX: 0, offsetY: 10 })
  }

  @Builder
  navItem(index: number, label: string) {
    Row() {
      if (this.currentTab === index) {
        Text('●')
          .fontSize(6)
          .fontColor(Theme.LIME)
          .margin({ right: 5 })
      }
      Text(label)
        .fontSize(13)
        .fontWeight(this.currentTab === index ? FontWeight.Medium : FontWeight.Regular)
        .fontColor(this.currentTab === index ? Theme.CREAM : Theme.MUTED)
    }
    .layoutWeight(1)
    .height(50)
    .justifyContent(FlexAlign.Center)
    .alignItems(VerticalAlign.Center)
    .backgroundColor(this.currentTab === index ? Theme.FOREST : '#00FFFFFF')
    .borderRadius(25)
    .onClick(() => {
      this.switchTab(index);
    })
  }

  @Builder
  toast() {
    Row() {
      Row()
        .width(6)
        .height(6)
        .borderRadius(3)
        .backgroundColor(Theme.LIME)
      Text(this.toastText)
        .fontSize(11)
        .fontColor(Theme.CREAM)
        .margin({ left: 8 })
        .maxLines(2)
        .textOverflow({ overflow: TextOverflow.Ellipsis })
    }
    .padding({ left: 14, right: 16, top: 10, bottom: 10 })
    .margin({ top: 74, left: 20, right: 20 })
    .backgroundColor('#F21A2A24')
    .borderRadius(22)
    .shadow({ radius: 16, color: '#301A2A24', offsetX: 0, offsetY: 8 })
  }

  @Builder
  sheetLayer() {
    Stack({ alignContent: Alignment.Bottom }) {
      Row()
        .width('100%')
        .height('100%')
        .backgroundColor('#99121B17')
        .onClick(() => {
          this.closeSheet();
        })

      if (this.sheet === SHEET_DEVICE) {
        this.deviceSheet()
      } else if (this.sheet === SHEET_LAB) {
        this.labSheet()
      } else if (this.sheet === SHEET_RESET) {
        this.resetSheet()
      }
    }
    .width('100%')
    .height('100%')
  }

  @Builder
  sheetHandle() {
    Row()
      .width(38)
      .height(4)
      .borderRadius(2)
      .backgroundColor('#D4CCBD')
      .margin({ bottom: 14 })
  }

  @Builder
  closeButton() {
    Text('×')
      .fontSize(20)
      .fontColor(Theme.INK_SOFT)
      .textAlign(TextAlign.Center)
      .width(34)
      .height(34)
      .backgroundColor('#EEE7DA')
      .borderRadius(17)
      .onClick(() => {
        this.closeSheet();
      })
  }

  @Builder
  deviceSheet() {
    Column() {
      this.sheetHandle()
      Row() {
        Text(deviceGlyph(this.activeDevice().kind))
          .fontSize(18)
          .fontWeight(FontWeight.Medium)
          .fontColor(deviceAccent(this.activeDevice().kind))
          .textAlign(TextAlign.Center)
          .width(46)
          .height(46)
          .backgroundColor('#F3EBDD')
          .borderRadius(23)
        Column() {
          Text(deviceLabel(this.activeDevice().kind))
            .fontSize(19)
            .fontWeight(FontWeight.Bold)
            .fontColor(Theme.INK)
          Text(deviceRoom(this.activeDevice().kind))
            .fontSize(10)
            .fontColor(Theme.MUTED)
            .margin({ top: 3 })
        }
        .alignItems(HorizontalAlign.Start)
        .margin({ left: 12 })
        .layoutWeight(1)
        this.closeButton()
      }
      .width('100%')
      .alignItems(VerticalAlign.Center)

      Row() {
        Column() {
          Text('当前状态')
            .fontSize(9)
            .fontColor(Theme.MUTED)
            .letterSpacing(1)
          Text(deviceStateText(this.activeDevice()))
            .fontSize(20)
            .fontWeight(FontWeight.Bold)
            .fontColor(Theme.INK)
            .margin({ top: 4 })
        }
        .alignItems(HorizontalAlign.Start)
        .layoutWeight(1)

        if (this.activeDevice().kind !== DeviceKind.Curtain) {
          Toggle({ type: ToggleType.Switch, isOn: this.activeDevice().power })
            .selectedColor(Theme.FOREST)
            .width(46)
            .height(28)
            .onChange((isOn: boolean) => {
              this.togglePower(this.activeDevice(), isOn);
            })
        }
      }
      .width('100%')
      .margin({ top: 18 })
      .alignItems(VerticalAlign.Center)

      if (this.overrideMinutes(this.activeDevice()) > 0) {
        Row() {
          Text('自动暂缓')
            .fontSize(10)
            .fontColor(Theme.FOREST)
          Text(`${this.overrideMinutes(this.activeDevice())} 分钟`)
            .fontSize(10)
            .fontWeight(FontWeight.Medium)
            .fontColor(Theme.INK)
            .margin({ left: 8 })
          Blank()
          Text('恢复自动 ›')
            .fontSize(10)
            .fontWeight(FontWeight.Medium)
            .fontColor(Theme.FOREST)
            .onClick(() => {
              this.releaseOverride(this.activeDevice().id);
            })
        }
        .width('100%')
        .padding({ left: 12, right: 12, top: 9, bottom: 9 })
        .backgroundColor('#E7EEDB')
        .borderRadius(16)
        .margin({ top: 12 })
        .alignItems(VerticalAlign.Center)
      }

      if (this.activeDevice().kind === DeviceKind.Light) {
        Row() {
          Text('亮度')
            .fontSize(11)
            .fontColor(Theme.MUTED)
          Blank()
          Text(`${Math.round(this.activeDevice().level)}%`)
            .fontSize(12)
            .fontWeight(FontWeight.Medium)
            .fontColor(Theme.INK)
        }
        .width('100%')
        .margin({ top: 18 })
        Slider({ value: this.activeDevice().level, min: 10, max: 100, step: 1 })
          .selectedColor(Theme.FOREST)
          .trackColor('#E8E0D2')
          .blockColor(Theme.SURFACE)
          .width('100%')
          .onChange((value: number) => {
            this.manualUpdate(this.activeDevice().id, { level: value });
          })

        Row() {
          Text('色温')
            .fontSize(11)
            .fontColor(Theme.MUTED)
          Blank()
          Text(`${this.activeDevice().colorTemp}K · ${colorTempLabel(this.activeDevice().colorTemp)}`)
            .fontSize(11)
            .fontColor(Theme.INK_SOFT)
        }
        .width('100%')
        .margin({ top: 8 })

        Row() {
          ForEach(this.colorTemps, (value: number) => {
            PillChip({
              label: colorTempLabel(value),
              selected: Math.abs(this.activeDevice().colorTemp - value) < 500,
              onTap: () => {
                this.manualUpdate(this.activeDevice().id, { colorTemp: value });
              }
            })
          }, (value: number) => `${value}-${Math.abs(this.activeDevice().colorTemp - value) < 500}`)
        }
        .width('100%')
        .margin({ top: 8 })
      } else if (this.activeDevice().kind === DeviceKind.Ac) {
        Row() {
          Text('目标温度')
            .fontSize(11)
            .fontColor(Theme.MUTED)
          Blank()
          Text(`${this.activeDevice().targetTemp}℃`)
            .fontSize(12)
            .fontWeight(FontWeight.Medium)
            .fontColor(Theme.INK)
        }
        .width('100%')
        .margin({ top: 18 })
        Slider({ value: this.activeDevice().targetTemp, min: 16, max: 30, step: 1 })
          .selectedColor(Theme.FOREST)
          .trackColor('#E8E0D2')
          .blockColor(Theme.SURFACE)
          .width('100%')
          .onChange((value: number) => {
            this.manualUpdate(this.activeDevice().id, { targetTemp: value });
          })

        Row() {
          Text('运行模式')
            .fontSize(11)
            .fontColor(Theme.MUTED)
          Blank()
          Text(acModeLabel(this.activeDevice().acMode))
            .fontSize(11)
            .fontColor(Theme.INK_SOFT)
        }
        .width('100%')
        .margin({ top: 8 })

        Row() {
          ForEach(acModeOptions(), (mode: AcMode) => {
            PillChip({
              label: acModeLabel(mode),
              selected: this.activeDevice().acMode === mode,
              onTap: () => {
                this.manualUpdate(this.activeDevice().id, { acMode: mode });
              }
            })
          }, (mode: AcMode) => `${mode}-${this.activeDevice().acMode === mode}`)
        }
        .width('100%')
        .margin({ top: 8 })
      } else if (this.activeDevice().kind === DeviceKind.Curtain) {
        Row() {
          Text('开合度')
            .fontSize(11)
            .fontColor(Theme.MUTED)
          Blank()
          Text(`${Math.round(this.activeDevice().level)}%`)
            .fontSize(12)
            .fontWeight(FontWeight.Medium)
            .fontColor(Theme.INK)
        }
        .width('100%')
        .margin({ top: 18 })
        Slider({ value: this.activeDevice().level, min: 0, max: 100, step: 1 })
          .selectedColor(Theme.FOREST)
          .trackColor('#E8E0D2')
          .blockColor(Theme.SURFACE)
          .width('100%')
          .onChange((value: number) => {
            this.manualUpdate(this.activeDevice().id, { level: value });
          })
        Text('0% 为完全收起，100% 为完全展开。')
          .fontSize(10)
          .fontColor(Theme.MUTED)
          .margin({ top: 4 })
      } else {
        Row() {
          Text(this.activeDevice().kind === DeviceKind.Humidifier ? '雾量' : '风速')
            .fontSize(11)
            .fontColor(Theme.MUTED)
          Blank()
          Text(`${Math.round(this.activeDevice().level)} 档`)
            .fontSize(12)
            .fontWeight(FontWeight.Medium)
            .fontColor(Theme.INK)
        }
        .width('100%')
        .margin({ top: 18 })

        Row() {
          ForEach(this.levels, (level: number) => {
            PillChip({
              label: `${level} 档`,
              selected: this.activeDevice().level === level,
              onTap: () => {
                this.manualUpdate(this.activeDevice().id, { level: level });
              }
            })
          }, (level: number) => `${level}-${this.activeDevice().level === level}`)
        }
        .width('100%')
        .margin({ top: 8 })
      }

      Text('手势完成后，设备会进入 30 分钟的手动接管；自动规则仍会继续评估其他设备。')
        .fontSize(10)
        .fontColor(Theme.MUTED)
        .lineHeight(15)
        .margin({ top: 16 })
    }
    .width('100%')
    .padding({ left: 22, right: 22, top: 14, bottom: 26 })
    .backgroundColor('#FBF8F1')
    .borderRadius({ topLeft: 32, topRight: 32 })
    .onClick(() => {
    })
  }

  @Builder
  labSheet() {
    Column() {
      this.sheetHandle()
      Row() {
        Column() {
          Text('环境模拟器')
            .fontSize(20)
            .fontWeight(FontWeight.Bold)
            .fontColor(Theme.INK)
          Text('MOCK LAB · 注入读数会触发真实规则')
            .fontSize(9)
            .fontColor(Theme.MUTED)
            .letterSpacing(1.1)
            .margin({ top: 3 })
        }
        .alignItems(HorizontalAlign.Start)
        .layoutWeight(1)
        this.closeButton()
      }
      .width('100%')
      .alignItems(VerticalAlign.Center)

      Column() {
        Column() {
          Row() {
            Text('在寝状态')
              .fontSize(11)
              .fontColor(Theme.MUTED)
            Blank()
            PillChip({
              label: '在寝',
              selected: this.labPresence,
              onTap: () => {
                this.labPresence = true;
              }
            })
            PillChip({
              label: '离寝',
              selected: !this.labPresence,
              onTap: () => {
                this.labPresence = false;
              }
            })
          }
          .width('100%')
          .margin({ top: 16 })
          .alignItems(VerticalAlign.Center)

          Row() {
            Text('温度')
              .fontSize(11)
              .fontColor(Theme.MUTED)
            Blank()
            Text(`${this.labTemperature.toFixed(1)}℃`)
              .fontSize(12)
              .fontWeight(FontWeight.Medium)
              .fontColor(Theme.INK)
          }
          .width('100%')
          .margin({ top: 12 })
          Slider({ value: this.labTemperature, min: 10, max: 40, step: 0.5 })
            .selectedColor(Theme.TERRACOTTA)
            .trackColor('#E8E0D2')
            .blockColor(Theme.SURFACE)
            .width('100%')
            .onChange((value: number) => {
              this.labTemperature = value;
            })

          Row() {
            Text('湿度')
              .fontSize(11)
              .fontColor(Theme.MUTED)
            Blank()
            Text(`${Math.round(this.labHumidity)}%`)
              .fontSize(12)
              .fontWeight(FontWeight.Medium)
              .fontColor(Theme.INK)
          }
          .width('100%')
          .margin({ top: 8 })
          Slider({ value: this.labHumidity, min: 20, max: 90, step: 1 })
            .selectedColor(Theme.AQUA)
            .trackColor('#E8E0D2')
            .blockColor(Theme.SURFACE)
            .width('100%')
            .onChange((value: number) => {
              this.labHumidity = value;
            })

          Row() {
            Text('照度')
              .fontSize(11)
              .fontColor(Theme.MUTED)
            Blank()
            Text(`${Math.round(this.labIlluminance)} lx`)
              .fontSize(12)
              .fontWeight(FontWeight.Medium)
              .fontColor(Theme.INK)
          }
          .width('100%')
          .margin({ top: 8 })
          Slider({ value: this.labIlluminance, min: 0, max: 1000, step: 10 })
            .selectedColor(Theme.GOLD)
            .trackColor('#E8E0D2')
            .blockColor(Theme.SURFACE)
            .width('100%')
            .onChange((value: number) => {
              this.labIlluminance = value;
            })

          Row() {
            Text('CO₂')
              .fontSize(11)
              .fontColor(Theme.MUTED)
            Blank()
            Text(`${Math.round(this.labCo2)} ppm`)
              .fontSize(12)
              .fontWeight(FontWeight.Medium)
              .fontColor(Theme.INK)
          }
          .width('100%')
          .margin({ top: 8 })
          Slider({ value: this.labCo2, min: 400, max: 2000, step: 50 })
            .selectedColor(Theme.SAGE)
            .trackColor('#E8E0D2')
            .blockColor(Theme.SURFACE)
            .width('100%')
            .onChange((value: number) => {
              this.labCo2 = value;
            })

          Button('注入读数并运行规则')
            .fontSize(13)
            .fontWeight(FontWeight.Medium)
            .fontColor(Theme.CREAM)
            .backgroundColor(Theme.FOREST)
            .height(48)
            .width('100%')
            .margin({ top: 18 })
            .onClick(() => {
              this.applyLabEnvironment();
            })

          Button('模拟时间 +30 分钟')
            .fontSize(12)
            .fontWeight(FontWeight.Medium)
            .fontColor(Theme.INK)
            .backgroundColor('#EAE3D6')
            .height(44)
            .width('100%')
            .margin({ top: 10, bottom: 8 })
            .onClick(() => {
              this.advanceTimeFromLab();
            })

          Text('模拟读数只用于触发规则和演示逻辑；真机环境下不会写入真实传感器数据。')
            .fontSize(9)
            .fontColor(Theme.MUTED)
            .lineHeight(14)
            .margin({ top: 2 })
        }
        .width('100%')
        .alignItems(HorizontalAlign.Start)
      }
      .width('100%')
    }
    .width('100%')
    .padding({ left: 22, right: 22, top: 14, bottom: 10 })
    .backgroundColor('#FBF8F1')
    .borderRadius({ topLeft: 32, topRight: 32 })
    .onClick(() => {
    })
  }

  @Builder
  resetSheet() {
    Column() {
      this.sheetHandle()
      Text('重置演示数据')
        .fontSize(20)
        .fontWeight(FontWeight.Bold)
        .fontColor(Theme.INK)
        .width('100%')
      Text('设备状态、规则、日志与场景节奏将回到初始状态。这个操作不可撤销。')
        .fontSize(12)
        .fontColor(Theme.MUTED)
        .lineHeight(19)
        .margin({ top: 8 })
        .width('100%')
      Row() {
        Button('取消')
          .fontSize(12)
          .fontColor(Theme.INK)
          .backgroundColor('#EAE3D6')
          .height(44)
          .layoutWeight(1)
          .onClick(() => {
            this.closeSheet();
          })
        Button('确认重置')
          .fontSize(12)
          .fontColor(Theme.CREAM)
          .backgroundColor(Theme.DANGER)
          .height(44)
          .layoutWeight(1)
          .margin({ left: 10 })
          .onClick(() => {
            this.confirmReset();
          })
      }
      .width('100%')
      .margin({ top: 18 })
    }
    .width('100%')
    .padding({ left: 22, right: 22, top: 14, bottom: 26 })
    .backgroundColor('#FBF8F1')
    .borderRadius({ topLeft: 32, topRight: 32 })
    .onClick(() => {
    })
  }

  build() {
    Stack({ alignContent: Alignment.TopStart }) {
      Column() {
        this.header()
        Scroll(this.scroller) {
          Column() {
            if (this.currentTab === TAB_SPACE) {
              this.homeContent()
            } else if (this.currentTab === TAB_RULES) {
              this.rulesContent()
            } else {
              this.insightsContent()
            }
          }
          .width('100%')
          .padding({ left: 20, right: 20, bottom: 20 })
          .alignItems(HorizontalAlign.Start)
        }
        .width('100%')
        .layoutWeight(1)
        .scrollBar(BarState.Off)
        .edgeEffect(EdgeEffect.Spring)

        this.bottomNav()
      }
      .width('100%')
      .height('100%')
      .backgroundColor(Theme.BG)

      if (this.toastText !== '') {
        this.toast()
      }

      if (this.sheet !== SHEET_NONE) {
        this.sheetLayer()
      }
    }
    .width('100%')
    .height('100%')
    .backgroundColor(Theme.BG)
  }
}
