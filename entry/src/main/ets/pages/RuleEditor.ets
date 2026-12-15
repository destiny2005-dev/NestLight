import { common } from '@kit.AbilityKit';
import { router } from '@kit.ArkUI';
import {
  absoluteMinute,
  AcMode,
  CompareOp,
  DeviceKind,
  NestState,
  Rule,
  RuleAction,
  RuleCondition,
  RuleEditorParams,
  RuleLogic
} from '../model/Domain';
import {
  deviceDefaultValue,
  deviceKindFromId,
  deviceLabel,
  deviceValueCaption,
  deviceValueMax,
  deviceValueMin,
  deviceValueStep,
  deviceValueText,
  operatorOptions,
  operatorSymbol,
  priorityLabel,
  sensorDefaultOperator,
  sensorDefaultThreshold,
  sensorLabel,
  sensorMax,
  sensorMin,
  sensorStep,
  sensorThresholdText
} from '../model/Catalog';
import { formatClock } from '../common/Format';
import { Theme } from '../common/Theme';
import { cloneRule } from '../core/Cloning';
import { validateRule } from '../core/RuleEngine';
import { NestController } from '../service/NestController';
import { StorageService } from '../service/StorageService';
import { PillChip } from '../components/PillChip';

function createDraftRule(): Rule {
  const now = Date.now();
  return {
    id: `rule-${now}-${Math.floor(Math.random() * 100000)}`,
    name: '我的规则',
    enabled: true,
    priority: 2,
    logic: RuleLogic.All,
    conditions: [
      { sensorId: 'temperature', operator: CompareOp.Gt, threshold: 28 }
    ],
    actions: [
      { deviceId: 'ac', power: true, value: 25 }
    ],
    cooldownMin: 10,
    timeEnabled: false,
    timeFrom: 22 * 60,
    timeTo: 7 * 60,
    lastFiredAt: -1,
    createdAt: now
  };
}

@Entry
@Component
struct RuleEditor {
  @State state: NestState = NestController.reset();
  @State rule: Rule = createDraftRule();
  @State ruleName: string = '我的规则';
  @State isEditing: boolean = false;
  @State loaded: boolean = false;
  @State saving: boolean = false;
  @State errorText: string = '';
  @State deleteArmed: boolean = false;

  private sensorIds: string[] = ['temperature', 'humidity', 'illuminance', 'co2', 'presence'];
  private deviceIds: string[] = ['light', 'ac', 'curtain', 'humidifier', 'fan'];
  private priorityValues: number[] = [1, 2, 3];
  private timeSteps: number[] = [0, 15, 30, 45];

  aboutToAppear(): void {
    this.loadDraft();
  }

  private abilityContext(): common.UIAbilityContext {
    return getContext(this) as common.UIAbilityContext;
  }

  private async loadDraft(): Promise<void> {
    try {
      const outcome = await StorageService.load(this.abilityContext());
      this.state = outcome.state;
    } catch (error) {
      this.errorText = '读取本地规则失败，已使用初始数据';
    }
    let ruleId = '';
    try {
      const params = router.getParams() as RuleEditorParams;
      if (params !== undefined && params !== null) {
        ruleId = params.ruleId;
      }
    } catch (error) {
      ruleId = '';
    }
    if (ruleId !== '' && ruleId !== undefined && ruleId !== null) {
      let found: Rule | null = null;
      for (let index = 0; index < this.state.rules.length; index += 1) {
        if (this.state.rules[index].id === ruleId) {
          found = this.state.rules[index];
          break;
        }
      }
      if (found !== null) {
        this.rule = cloneRule(found);
        this.ruleName = found.name;
        this.isEditing = true;
        this.loaded = true;
        return;
      }
      this.errorText = '未找到指定规则，已切换到新建规则';
    }
    this.rule = createDraftRule();
    this.ruleName = this.rule.name;
    this.isEditing = false;
    this.loaded = true;
  }

  private setDraft(next: Rule): void {
    this.rule = next;
    this.errorText = '';
  }

  private normalizeThreshold(sensorId: string, value: number): number {
    if (sensorId === 'temperature') {
      return Math.round(value * 2) / 2;
    }
    if (sensorId === 'presence') {
      return value >= 0.5 ? 1 : 0;
    }
    return Math.round(value);
  }

  private normalizeActionValue(deviceId: string, value: number): number {
    const kind = deviceKindFromId(deviceId);
    return Math.max(deviceValueMin(kind), Math.min(deviceValueMax(kind), Math.round(value)));
  }

  private defaultConditionFor(sensorId: string): RuleCondition {
    return {
      sensorId: sensorId,
      operator: sensorDefaultOperator(sensorId),
      threshold: sensorDefaultThreshold(sensorId)
    };
  }

  private defaultActionFor(deviceId: string): RuleAction {
    const kind = deviceKindFromId(deviceId);
    return {
      deviceId: deviceId,
      power: true,
      value: deviceDefaultValue(kind)
    };
  }

  private addCondition(): void {
    if (this.rule.conditions.length >= 3) {
      return;
    }
    const next = cloneRule(this.rule);
    let sensorId = 'temperature';
    for (let index = 0; index < this.sensorIds.length; index += 1) {
      const candidate = this.sensorIds[index];
      let used = false;
      for (let j = 0; j < next.conditions.length; j += 1) {
        if (next.conditions[j].sensorId === candidate) {
          used = true;
          break;
        }
      }
      if (!used) {
        sensorId = candidate;
        break;
      }
    }
    next.conditions.push(this.defaultConditionFor(sensorId));
    this.setDraft(next);
  }

  private removeCondition(index: number): void {
    if (this.rule.conditions.length <= 1) {
      return;
    }
    const next = cloneRule(this.rule);
    next.conditions.splice(index, 1);
    this.setDraft(next);
  }

  private changeConditionSensor(index: number, sensorId: string): void {
    const next = cloneRule(this.rule);
    next.conditions[index] = this.defaultConditionFor(sensorId);
    this.setDraft(next);
  }

  private changeConditionOperator(index: number, operator: CompareOp): void {
    const next = cloneRule(this.rule);
    next.conditions[index].operator = operator;
    this.setDraft(next);
  }

  private changeConditionThreshold(index: number, value: number): void {
    const next = cloneRule(this.rule);
    const sensorId = next.conditions[index].sensorId;
    next.conditions[index].threshold = this.normalizeThreshold(sensorId, value);
    this.setDraft(next);
  }

  private changeLogic(logic: RuleLogic): void {
    const next = cloneRule(this.rule);
    next.logic = logic;
    this.setDraft(next);
  }

  private changeTimeEnabled(isOn: boolean): void {
    const next = cloneRule(this.rule);
    next.timeEnabled = isOn;
    if (isOn && next.timeFrom === next.timeTo) {
      next.timeTo = (next.timeFrom + 60) % 1440;
    }
    this.setDraft(next);
  }

  private changeTimeFrom(value: number): void {
    const next = cloneRule(this.rule);
    next.timeFrom = Math.round(value / 15) * 15 % 1440;
    this.setDraft(next);
  }

  private changeTimeTo(value: number): void {
    const next = cloneRule(this.rule);
    next.timeTo = Math.round(value / 15) * 15 % 1440;
    this.setDraft(next);
  }

  private addAction(): void {
    if (this.rule.actions.length >= 4) {
      return;
    }
    const next = cloneRule(this.rule);
    let deviceId = 'light';
    for (let index = 0; index < this.deviceIds.length; index += 1) {
      const candidate = this.deviceIds[index];
      let used = false;
      for (let j = 0; j < next.actions.length; j += 1) {
        if (next.actions[j].deviceId === candidate) {
          used = true;
          break;
        }
      }
      if (!used) {
        deviceId = candidate;
        break;
      }
    }
    next.actions.push(this.defaultActionFor(deviceId));
    this.setDraft(next);
  }

  private removeAction(index: number): void {
    if (this.rule.actions.length <= 1) {
      return;
    }
    const next = cloneRule(this.rule);
    next.actions.splice(index, 1);
    this.setDraft(next);
  }

  private changeActionDevice(index: number, deviceId: string): void {
    const next = cloneRule(this.rule);
    next.actions[index] = this.defaultActionFor(deviceId);
    this.setDraft(next);
  }

  private changeActionPower(index: number, power: boolean): void {
    const next = cloneRule(this.rule);
    const action = next.actions[index];
    if (power) {
      const kind = deviceKindFromId(action.deviceId);
      if (action.value < deviceValueMin(kind) || action.value > deviceValueMax(kind)) {
        action.value = deviceDefaultValue(kind);
      }
    }
    action.power = power;
    this.setDraft(next);
  }

  private changeActionValue(index: number, value: number): void {
    const next = cloneRule(this.rule);
    const action = next.actions[index];
    action.value = this.normalizeActionValue(action.deviceId, value);
    this.setDraft(next);
  }

  private changePriority(priority: number): void {
    const next = cloneRule(this.rule);
    next.priority = priority;
    this.setDraft(next);
  }

  private changeCooldown(value: number): void {
    const next = cloneRule(this.rule);
    next.cooldownMin = Math.round(value);
    this.setDraft(next);
  }

  private changeEnabled(isOn: boolean): void {
    const next = cloneRule(this.rule);
    next.enabled = isOn;
    this.setDraft(next);
  }

  private async saveRule(): Promise<void> {
    if (!this.loaded || this.saving) {
      return;
    }
    const finalRule = cloneRule(this.rule);
    finalRule.name = this.ruleName.trim();
    const message = validateRule(finalRule);
    if (message !== '') {
      this.errorText = message;
      return;
    }
    this.errorText = '';
    this.saving = true;
    try {
      this.state = NestController.saveRule(this.state, finalRule, !this.isEditing);
      const saved = await StorageService.save(this.abilityContext(), this.state);
      if (!saved) {
        this.errorText = '保存失败，请检查本地存储后重试';
        this.saving = false;
        return;
      }
      AppStorage.setOrCreate<string>('nestlight_notice', this.isEditing ? '规则已更新' : '规则已创建');
      router.back();
    } catch (error) {
      this.errorText = '保存失败，请重试';
      this.saving = false;
    }
  }

  private async deleteRule(): Promise<void> {
    if (!this.isEditing) {
      return;
    }
    this.state = NestController.deleteRule(this.state, this.rule.id);
    try {
      const saved = await StorageService.save(this.abilityContext(), this.state);
      if (!saved) {
        this.errorText = '删除失败，请检查本地存储后重试';
        return;
      }
      AppStorage.setOrCreate<string>('nestlight_notice', '规则已删除');
      router.back();
    } catch (error) {
      this.errorText = '删除失败，请重试';
    }
  }

  @Builder
  sectionTitle(order: string, title: string, hint: string) {
    Row() {
      Text(order)
        .fontSize(10)
        .fontColor(Theme.MUTED)
        .letterSpacing(1.2)
        .width(30)
      Column() {
        Text(title)
          .fontSize(18)
          .fontWeight(FontWeight.Bold)
          .fontColor(Theme.INK)
        Text(hint)
          .fontSize(10)
          .fontColor(Theme.MUTED)
          .margin({ top: 3 })
      }
      .alignItems(HorizontalAlign.Start)
      .layoutWeight(1)
    }
    .width('100%')
    .margin({ top: 22, bottom: 10 })
    .alignItems(VerticalAlign.Top)
  }

  @Builder
  conditionEditor(index: number) {
    Column() {
      Row() {
        Text(`条件 ${index + 1 < 10 ? '0' : ''}${index + 1}`)
          .fontSize(11)
          .fontWeight(FontWeight.Medium)
          .fontColor(Theme.FOREST)
        Blank()
        if (this.rule.conditions.length > 1) {
          Text('移除')
            .fontSize(11)
            .fontColor(Theme.DANGER)
            .onClick(() => {
              this.removeCondition(index);
            })
        }
      }
      .width('100%')
      .alignItems(VerticalAlign.Center)

      Text('监测项')
        .fontSize(10)
        .fontColor(Theme.MUTED)
        .width('100%')
        .margin({ top: 12, bottom: 5 })
      Flex({ wrap: FlexWrap.Wrap }) {
        ForEach(this.sensorIds, (sensorId: string) => {
          PillChip({
            label: sensorLabel(sensorId),
            selected: this.rule.conditions[index].sensorId === sensorId,
            compact: true,
            onTap: () => {
              this.changeConditionSensor(index, sensorId);
            }
          })
        }, (sensorId: string) => `${sensorId}-${this.rule.conditions[index].sensorId === sensorId}`)
      }
      .width('100%')

      Text('判断关系')
        .fontSize(10)
        .fontColor(Theme.MUTED)
        .width('100%')
        .margin({ top: 6, bottom: 5 })
      Flex({ wrap: FlexWrap.Wrap }) {
        ForEach(operatorOptions(this.rule.conditions[index].sensorId), (operator: CompareOp) => {
          PillChip({
            label: operatorSymbol(operator),
            selected: this.rule.conditions[index].operator === operator,
            compact: true,
            onTap: () => {
              this.changeConditionOperator(index, operator);
            }
          })
        }, (operator: CompareOp) => `${operator}-${this.rule.conditions[index].operator === operator}`)
      }
      .width('100%')

      if (this.rule.conditions[index].sensorId === 'presence') {
        Row() {
          Text('状态')
            .fontSize(10)
            .fontColor(Theme.MUTED)
          Blank()
          PillChip({
            label: '有人',
            selected: this.rule.conditions[index].threshold >= 0.5,
            compact: true,
            onTap: () => {
              this.changeConditionThreshold(index, 1);
            }
          })
          PillChip({
            label: '无人',
            selected: this.rule.conditions[index].threshold < 0.5,
            compact: true,
            onTap: () => {
              this.changeConditionThreshold(index, 0);
            }
          })
        }
        .width('100%')
        .margin({ top: 8 })
        .alignItems(VerticalAlign.Center)
      } else {
        Row() {
          Text('阈值')
            .fontSize(10)
            .fontColor(Theme.MUTED)
          Blank()
          Text(sensorThresholdText(this.rule.conditions[index].sensorId, this.rule.conditions[index].threshold))
            .fontSize(13)
            .fontWeight(FontWeight.Medium)
            .fontColor(Theme.INK)
        }
        .width('100%')
        .margin({ top: 10 })
        Slider({
          value: this.rule.conditions[index].threshold,
          min: sensorMin(this.rule.conditions[index].sensorId),
          max: sensorMax(this.rule.conditions[index].sensorId),
          step: sensorStep(this.rule.conditions[index].sensorId)
        })
          .selectedColor(Theme.FOREST)
          .trackColor('#E8E0D2')
          .blockColor(Theme.SURFACE)
          .width('100%')
          .onChange((value: number) => {
            this.changeConditionThreshold(index, value);
          })
      }
    }
    .width('100%')
    .padding(15)
    .backgroundColor(Theme.SURFACE)
    .borderRadius(22)
    .margin({ bottom: 12 })
    .alignItems(HorizontalAlign.Start)
    .shadow({ radius: 10, color: '#081B2B25', offsetX: 0, offsetY: 4 })
  }

  @Builder
  actionEditor(index: number) {
    Column() {
      Row() {
        Text(`动作 ${index + 1 < 10 ? '0' : ''}${index + 1}`)
          .fontSize(11)
          .fontWeight(FontWeight.Medium)
          .fontColor(Theme.FOREST)
        Blank()
        if (this.rule.actions.length > 1) {
          Text('移除')
            .fontSize(11)
            .fontColor(Theme.DANGER)
            .onClick(() => {
              this.removeAction(index);
            })
        }
      }
      .width('100%')
      .alignItems(VerticalAlign.Center)

      Text('控制设备')
        .fontSize(10)
        .fontColor(Theme.MUTED)
        .width('100%')
        .margin({ top: 12, bottom: 5 })
      Flex({ wrap: FlexWrap.Wrap }) {
        ForEach(this.deviceIds, (deviceId: string) => {
          PillChip({
            label: deviceLabel(deviceKindFromId(deviceId)),
            selected: this.rule.actions[index].deviceId === deviceId,
            compact: true,
            onTap: () => {
              this.changeActionDevice(index, deviceId);
            }
          })
        }, (deviceId: string) => `${deviceId}-${this.rule.actions[index].deviceId === deviceId}`)
      }
      .width('100%')

      Text('执行方式')
        .fontSize(10)
        .fontColor(Theme.MUTED)
        .width('100%')
        .margin({ top: 6, bottom: 5 })
      Row() {
        PillChip({
          label: '开启',
          selected: this.rule.actions[index].power,
          compact: true,
          onTap: () => {
            this.changeActionPower(index, true);
          }
        })
        PillChip({
          label: '关闭',
          selected: !this.rule.actions[index].power,
          compact: true,
          onTap: () => {
            this.changeActionPower(index, false);
          }
        })
      }

      if (this.rule.actions[index].power) {
        Row() {
          Text(deviceValueCaption(deviceKindFromId(this.rule.actions[index].deviceId)))
            .fontSize(10)
            .fontColor(Theme.MUTED)
          Blank()
          Text(deviceValueText(deviceKindFromId(this.rule.actions[index].deviceId), this.rule.actions[index].value))
            .fontSize(13)
            .fontWeight(FontWeight.Medium)
            .fontColor(Theme.INK)
        }
        .width('100%')
        .margin({ top: 10 })
        Slider({
          value: this.rule.actions[index].value,
          min: deviceValueMin(deviceKindFromId(this.rule.actions[index].deviceId)),
          max: deviceValueMax(deviceKindFromId(this.rule.actions[index].deviceId)),
          step: deviceValueStep(deviceKindFromId(this.rule.actions[index].deviceId))
        })
          .selectedColor(Theme.FOREST)
          .trackColor('#E8E0D2')
          .blockColor(Theme.SURFACE)
          .width('100%')
          .onChange((value: number) => {
            this.changeActionValue(index, value);
          })
      }
    }
    .width('100%')
    .padding(15)
    .backgroundColor(Theme.SURFACE)
    .borderRadius(22)
    .margin({ bottom: 12 })
    .alignItems(HorizontalAlign.Start)
    .shadow({ radius: 10, color: '#081B2B25', offsetX: 0, offsetY: 4 })
  }

  @Builder
  timeControls() {
    Column() {
      Row() {
        Column() {
          Text('限定生效时段')
            .fontSize(14)
            .fontWeight(FontWeight.Medium)
            .fontColor(Theme.INK)
          Text('关闭时全天生效，开启后可设置跨午夜时段')
            .fontSize(10)
            .fontColor(Theme.MUTED)
            .margin({ top: 3 })
        }
        .alignItems(HorizontalAlign.Start)
        .layoutWeight(1)
        Toggle({ type: ToggleType.Switch, isOn: this.rule.timeEnabled })
          .selectedColor(Theme.FOREST)
          .width(44)
          .height(26)
          .onChange((isOn: boolean) => {
            this.changeTimeEnabled(isOn);
          })
      }
      .width('100%')
      .alignItems(VerticalAlign.Center)

      if (this.rule.timeEnabled) {
        Row() {
          Text('开始')
            .fontSize(10)
            .fontColor(Theme.MUTED)
          Text(formatClock(this.rule.timeFrom))
            .fontSize(12)
            .fontWeight(FontWeight.Medium)
            .fontColor(Theme.INK)
            .margin({ left: 6 })
          Blank()
          Text('结束')
            .fontSize(10)
            .fontColor(Theme.MUTED)
          Text(formatClock(this.rule.timeTo))
            .fontSize(12)
            .fontWeight(FontWeight.Medium)
            .fontColor(Theme.INK)
            .margin({ left: 6 })
        }
        .width('100%')
        .margin({ top: 14 })

        Slider({ value: this.rule.timeFrom, min: 0, max: 1425, step: 15 })
          .selectedColor(Theme.FOREST_MID)
          .trackColor('#E8E0D2')
          .blockColor(Theme.SURFACE)
          .width('100%')
          .onChange((value: number) => {
            this.changeTimeFrom(value);
          })
        Slider({ value: this.rule.timeTo, min: 0, max: 1425, step: 15 })
          .selectedColor(Theme.FOREST_MID)
          .trackColor('#E8E0D2')
          .blockColor(Theme.SURFACE)
          .width('100%')
          .onChange((value: number) => {
            this.changeTimeTo(value);
          })
        Text('开始时间包含、结束时间不包含；例如 23:00–07:00 会覆盖整个夜间。')
          .fontSize(9)
          .fontColor(Theme.MUTED)
          .lineHeight(14)
          .margin({ top: 2 })
      }
    }
    .width('100%')
    .padding(15)
    .backgroundColor(Theme.SURFACE)
    .borderRadius(22)
    .alignItems(HorizontalAlign.Start)
    .shadow({ radius: 10, color: '#081B2B25', offsetX: 0, offsetY: 4 })
  }

  @Builder
  ruleSettings() {
    Column() {
      Row() {
        Column() {
          Text('启用这条规则')
            .fontSize(14)
            .fontWeight(FontWeight.Medium)
            .fontColor(Theme.INK)
          Text('停用后仍会保留配置，但不会参与环境评估')
            .fontSize(10)
            .fontColor(Theme.MUTED)
            .margin({ top: 3 })
        }
        .alignItems(HorizontalAlign.Start)
        .layoutWeight(1)
        Toggle({ type: ToggleType.Switch, isOn: this.rule.enabled })
          .selectedColor(Theme.FOREST)
          .width(44)
          .height(26)
          .onChange((isOn: boolean) => {
            this.changeEnabled(isOn);
          })
      }
      .width('100%')
      .alignItems(VerticalAlign.Center)

      Row() {
        Text('优先级')
          .fontSize(10)
          .fontColor(Theme.MUTED)
          .margin({ top: 15 })
        Blank()
        ForEach(this.priorityValues, (priority: number) => {
          PillChip({
            label: priorityLabel(priority),
            selected: this.rule.priority === priority,
            compact: true,
            onTap: () => {
              this.changePriority(priority);
            }
          })
        }, (priority: number) => `${priority}-${this.rule.priority === priority}`)
      }
      .width('100%')
      .margin({ top: 4 })

      Row() {
        Text('冷却时间')
          .fontSize(10)
          .fontColor(Theme.MUTED)
        Blank()
        Text(`${Math.round(this.rule.cooldownMin)} 分钟`)
          .fontSize(13)
          .fontWeight(FontWeight.Medium)
          .fontColor(Theme.INK)
      }
      .width('100%')
      .margin({ top: 6 })
      Slider({ value: this.rule.cooldownMin, min: 1, max: 120, step: 1 })
        .selectedColor(Theme.FOREST)
        .trackColor('#E8E0D2')
        .blockColor(Theme.SURFACE)
        .width('100%')
        .onChange((value: number) => {
          this.changeCooldown(value);
        })
    }
    .width('100%')
    .padding(15)
    .backgroundColor(Theme.SURFACE)
    .borderRadius(22)
    .alignItems(HorizontalAlign.Start)
    .shadow({ radius: 10, color: '#081B2B25', offsetX: 0, offsetY: 4 })
  }

  build() {
    Column() {
      Row() {
        Text('←')
          .fontSize(30)
          .fontColor(Theme.INK)
          .textAlign(TextAlign.Center)
          .width(34)
          .height(34)
          .onClick(() => {
            router.back();
          })
        Column() {
          Text(this.isEditing ? '编辑规则' : '新建规则')
            .fontSize(21)
            .fontWeight(FontWeight.Bold)
            .fontColor(Theme.INK)
          Text('AUTOMATION RULE')
            .fontSize(8)
            .fontColor(Theme.MUTED)
            .letterSpacing(1.4)
            .margin({ top: 2 })
        }
        .alignItems(HorizontalAlign.Start)
        .margin({ left: 8 })
        .layoutWeight(1)

        Text(this.rule.enabled ? '运行中' : '已停用')
          .fontSize(10)
          .fontColor(this.rule.enabled ? Theme.FOREST : Theme.MUTED)
          .padding({ left: 10, right: 10, top: 6, bottom: 6 })
          .backgroundColor(this.rule.enabled ? '#E6EED9' : '#EFE9DE')
          .borderRadius(14)
      }
      .width('100%')
      .padding({ left: 16, right: 20, top: 20, bottom: 10 })
      .alignItems(VerticalAlign.Center)

      Scroll() {
        Column() {
          Text('规则名称')
            .fontSize(10)
            .fontColor(Theme.MUTED)
            .letterSpacing(1)
            .width('100%')
            .margin({ top: 8, bottom: 6 })
          TextInput({ text: this.ruleName, placeholder: '例如：夜读补光' })
            .maxLength(20)
            .fontSize(15)
            .fontColor(Theme.INK)
            .placeholderColor(Theme.MUTED)
            .backgroundColor(Theme.SURFACE)
            .borderRadius(18)
            .height(50)
            .padding({ left: 15, right: 15 })
            .onChange((value: string) => {
              this.ruleName = value;
              this.errorText = '';
            })
          Row() {
            Text('给规则一个容易识别的名字')
              .fontSize(10)
              .fontColor(Theme.MUTED)
            Blank()
            Text(`${this.ruleName.length}/20`)
              .fontSize(9)
              .fontColor(Theme.MUTED)
          }
          .width('100%')
          .margin({ top: 5 })

          this.sectionTitle('01', '触发条件', '当这些监测项满足设定关系时，规则才会开始判断')

          Row() {
            Text('组合方式')
              .fontSize(10)
              .fontColor(Theme.MUTED)
            Blank()
            PillChip({
              label: '满足全部',
              selected: this.rule.logic === RuleLogic.All,
              compact: true,
              onTap: () => {
                this.changeLogic(RuleLogic.All);
              }
            })
            PillChip({
              label: '满足任一',
              selected: this.rule.logic === RuleLogic.Any,
              compact: true,
              onTap: () => {
                this.changeLogic(RuleLogic.Any);
              }
            })
          }
          .width('100%')
          .margin({ bottom: 10 })
          .alignItems(VerticalAlign.Center)

          if (this.rule.conditions.length > 0) {
            this.conditionEditor(0)
          }
          if (this.rule.conditions.length > 1) {
            this.conditionEditor(1)
          }
          if (this.rule.conditions.length > 2) {
            this.conditionEditor(2)
          }

          if (this.rule.conditions.length < 3) {
            Text('＋ 添加条件')
              .fontSize(12)
              .fontWeight(FontWeight.Medium)
              .fontColor(Theme.FOREST)
              .width('100%')
              .padding({ top: 2, bottom: 4 })
              .onClick(() => {
                this.addCondition();
              })
          } else {
            Text('已达到 3 个条件上限')
              .fontSize(10)
              .fontColor(Theme.MUTED)
              .width('100%')
              .padding({ top: 2, bottom: 4 })
          }

          this.sectionTitle('02', '生效时段', '时段外即使条件满足也不会执行')

          this.timeControls()

          this.sectionTitle('03', '执行动作', '条件满足时，按优先级依次写入这些设备')

          if (this.rule.actions.length > 0) {
            this.actionEditor(0)
          }
          if (this.rule.actions.length > 1) {
            this.actionEditor(1)
          }
          if (this.rule.actions.length > 2) {
            this.actionEditor(2)
          }
          if (this.rule.actions.length > 3) {
            this.actionEditor(3)
          }

          if (this.rule.actions.length < 4) {
            Text('＋ 添加动作')
              .fontSize(12)
              .fontWeight(FontWeight.Medium)
              .fontColor(Theme.FOREST)
              .width('100%')
              .padding({ top: 2, bottom: 4 })
              .onClick(() => {
                this.addAction();
              })
          } else {
            Text('已达到 4 个动作上限')
              .fontSize(10)
              .fontColor(Theme.MUTED)
              .width('100%')
              .padding({ top: 2, bottom: 4 })
          }

          this.sectionTitle('04', '规则设置', '同设备冲突时高优先级先生效；冷却时间避免频繁执行')

          this.ruleSettings()

          if (this.isEditing) {
            Column() {
              Text('规则维护')
                .fontSize(12)
                .fontWeight(FontWeight.Medium)
                .fontColor(Theme.INK)
              if (!this.deleteArmed) {
                Text('删除这条规则')
                  .fontSize(11)
                  .fontColor(Theme.DANGER)
                  .margin({ top: 8 })
                  .onClick(() => {
                    this.deleteArmed = true;
                  })
              } else {
                Row() {
                  Text('确认删除？此操作不可撤销。')
                    .fontSize(11)
                    .fontColor(Theme.DANGER)
                    .layoutWeight(1)
                  Text('取消')
                    .fontSize(11)
                    .fontColor(Theme.MUTED)
                    .margin({ left: 10 })
                    .onClick(() => {
                      this.deleteArmed = false;
                    })
                  Text('确认删除')
                    .fontSize(11)
                    .fontWeight(FontWeight.Medium)
                    .fontColor(Theme.DANGER)
                    .margin({ left: 10 })
                    .onClick(() => {
                      this.deleteRule();
                    })
                }
                .width('100%')
                .margin({ top: 8 })
                .alignItems(VerticalAlign.Center)
              }
            }
            .width('100%')
            .padding(15)
            .backgroundColor(Theme.SURFACE)
            .borderRadius(22)
            .margin({ top: 16, bottom: 10 })
            .alignItems(HorizontalAlign.Start)
          }

          Text('规则会保存在本机 Preferences 中，关闭应用后再次打开仍会恢复。')
            .fontSize(10)
            .fontColor(Theme.MUTED)
            .lineHeight(15)
            .margin({ top: 14, bottom: 18 })
        }
        .width('100%')
        .padding({ left: 20, right: 20, bottom: 8 })
        .alignItems(HorizontalAlign.Start)
      }
      .width('100%')
      .layoutWeight(1)
      .scrollBar(BarState.Off)
      .edgeEffect(EdgeEffect.Spring)

      Column() {
        if (this.errorText !== '') {
          Text(this.errorText)
            .fontSize(11)
            .fontColor(Theme.DANGER)
            .width('100%')
            .maxLines(2)
            .lineHeight(16)
            .margin({ bottom: 8 })
        }
        Row({ space: 10 }) {
          Button('取消')
            .fontSize(13)
            .fontWeight(FontWeight.Medium)
            .fontColor(Theme.INK)
            .backgroundColor('#EAE3D6')
            .height(48)
            .layoutWeight(1)
            .onClick(() => {
              router.back();
            })
          Button(this.saving ? '保存中…' : '保存规则')
            .fontSize(13)
            .fontWeight(FontWeight.Medium)
            .fontColor(Theme.CREAM)
            .backgroundColor(Theme.FOREST)
            .height(48)
            .layoutWeight(2)
            .enabled(this.loaded && !this.saving)
            .opacity(this.loaded && !this.saving ? 1 : 0.55)
            .onClick(() => {
              this.saveRule();
            })
        }
        .width('100%')
      }
      .width('100%')
      .padding({ left: 20, right: 20, top: 10, bottom: 18 })
      .backgroundColor(Theme.SURFACE)
      .borderRadius({ topLeft: 24, topRight: 24 })
      .shadow({ radius: 18, color: '#181B2B25', offsetX: 0, offsetY: -5 })
    }
    .width('100%')
    .height('100%')
    .backgroundColor(Theme.BG)
  }
}
