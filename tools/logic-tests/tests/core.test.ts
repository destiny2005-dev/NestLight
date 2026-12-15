import test from 'node:test';
import assert from 'node:assert/strict';
import {
  absoluteMinute,
  AcMode,
  CompareOp,
  DeviceKind,
  LogCategory,
  MINUTES_PER_DAY,
  Rule,
  RuleCondition,
  RuleLogic
} from '../../../entry/src/main/ets/model/Domain.ts';
import { createInitialState } from '../../../entry/src/main/ets/core/StateFactory.ts';
import {
  compare,
  conditionsPass,
  evaluateRules,
  timeWindowMatches,
  validateRule
} from '../../../entry/src/main/ets/core/RuleEngine.ts';
import { advanceEnvironment } from '../../../entry/src/main/ets/core/Environment.ts';
import { StateCodec } from '../../../entry/src/main/ets/core/StateCodec.ts';
import { computeComfort, comfortAdvice, comfortLabel } from '../../../entry/src/main/ets/core/Comfort.ts';
import { NestController } from '../../../entry/src/main/ets/service/NestController.ts';
import { deviceOf, freshState, ruleBase, setSensor } from './helpers.ts';

test('初始数据自洽：6 条规则均通过校验且模型完整', () => {
  const state = createInitialState();
  assert.equal(state.rules.length, 6);
  assert.equal(state.sensors.length, 5);
  assert.equal(state.devices.length, 5);
  assert.equal(state.weeklyKwh.length, 7);
  for (const rule of state.rules) {
    assert.equal(validateRule(rule), '', `规则 ${rule.name} 应通过校验`);
  }
  assert.equal(state.minuteOfDay, 20 * 60 + 40);
});

test('比较运算符在临界值与非法数字下行为正确', () => {
  assert.equal(compare(28, CompareOp.Gt, 28), false);
  assert.equal(compare(28, CompareOp.Gte, 28), true);
  assert.equal(compare(28, CompareOp.Lt, 28), false);
  assert.equal(compare(28, CompareOp.Lte, 28), true);
  assert.equal(compare(28, CompareOp.Eq, 28), true);
  assert.equal(compare(28, CompareOp.Ne, 28), false);
  assert.equal(compare(Number.NaN, CompareOp.Gt, 28), false);
  assert.equal(compare(Number.POSITIVE_INFINITY, CompareOp.Gt, 28), false);
});

test('条件组合：全部满足与任一满足', () => {
  const state = freshState();
  setSensor(state, 'temperature', 30);
  setSensor(state, 'humidity', 50);
  const rule = ruleBase();
  rule.conditions = [
    { sensorId: 'temperature', operator: CompareOp.Gt, threshold: 28 },
    { sensorId: 'humidity', operator: CompareOp.Lt, threshold: 40 }
  ];
  rule.logic = RuleLogic.All;
  assert.equal(conditionsPass(rule, state.sensors), false);
  rule.logic = RuleLogic.Any;
  assert.equal(conditionsPass(rule, state.sensors), true);
  setSensor(state, 'temperature', 27);
  assert.equal(conditionsPass(rule, state.sensors), false);
});

test('时间窗边界：跨午夜使用左闭右开区间', () => {
  const rule = ruleBase();
  rule.timeEnabled = true;
  rule.timeFrom = 23 * 60;
  rule.timeTo = 7 * 60;
  assert.equal(timeWindowMatches(rule, 23 * 60), true);
  assert.equal(timeWindowMatches(rule, 6 * 60 + 59), true);
  assert.equal(timeWindowMatches(rule, 7 * 60), false);
  assert.equal(timeWindowMatches(rule, 22 * 60 + 59), false);
  rule.timeFrom = 18 * 60;
  rule.timeTo = 23 * 60;
  assert.equal(timeWindowMatches(rule, 18 * 60), true);
  assert.equal(timeWindowMatches(rule, 22 * 60 + 59), true);
  assert.equal(timeWindowMatches(rule, 23 * 60), false);
});

test('正常路径：高温规则触发并写入日志，且不修改输入状态', () => {
  const state = freshState();
  setSensor(state, 'temperature', 30);
  setSensor(state, 'presence', 1);
  const rule = ruleBase();
  rule.actions.push({ deviceId: 'fan', power: true, value: 2 });
  state.rules = [rule];
  const before = JSON.stringify(state);
  const outcome = evaluateRules(state);
  assert.deepEqual(outcome.firedRuleNames, ['测试规则']);
  assert.equal(deviceOf(outcome.state, 'ac').targetTemp, 24);
  assert.equal(deviceOf(outcome.state, 'fan').power, true);
  assert.equal(deviceOf(outcome.state, 'fan').level, 2);
  assert.equal(outcome.appliedActions, 2);
  assert.equal(outcome.state.autoActionsToday, 2);
  assert.equal(outcome.state.logs[0].title, '测试规则');
  assert.equal(outcome.state.logs[0].category, LogCategory.Rule);
  assert.equal(JSON.stringify(state), before);
});

test('优先级冲突：高优先级先执行，低优先级不覆盖同一设备', () => {
  const state = freshState();
  setSensor(state, 'temperature', 30);
  setSensor(state, 'presence', 1);
  const high = ruleBase('rule-high');
  high.name = '高优先级';
  high.priority = 3;
  high.actions = [{ deviceId: 'ac', power: true, value: 24 }];
  const low = ruleBase('rule-low');
  low.name = '低优先级';
  low.priority = 1;
  low.actions = [{ deviceId: 'ac', power: true, value: 27 }];
  state.rules = [low, high];
  const outcome = evaluateRules(state);
  assert.equal(deviceOf(outcome.state, 'ac').targetTemp, 24);
  assert.deepEqual(outcome.firedRuleNames, ['高优先级']);
  assert.equal(outcome.state.rules.find((rule: Rule) => rule.id === 'rule-low')!.lastFiredAt,
    absoluteMinute(state));
});

test('冷却时间边界：差 1 分钟不触发，达到冷却时间可触发', () => {
  const state = freshState();
  setSensor(state, 'temperature', 30);
  setSensor(state, 'presence', 1);
  const rule = ruleBase();
  rule.cooldownMin = 5;
  state.rules = [rule];
  const now = absoluteMinute(state);
  rule.lastFiredAt = now - 4;
  let outcome = evaluateRules(state);
  assert.equal(outcome.firedRuleNames.length, 0);
  rule.lastFiredAt = now - 5;
  outcome = evaluateRules(state);
  assert.deepEqual(outcome.firedRuleNames, ['测试规则']);
});

test('手动接管：30 分钟内规则跳过设备，到期后可重新控制', () => {
  const state = freshState();
  setSensor(state, 'temperature', 30);
  setSensor(state, 'presence', 1);
  let manual = NestController.manualSet(state, 'ac', { targetTemp: 26 });
  manual.rules = [ruleBase()];
  const blocked = evaluateRules(manual);
  assert.equal(deviceOf(blocked.state, 'ac').targetTemp, 26);
  assert.equal(blocked.firedRuleNames.length, 0);
  assert.equal(blocked.state.logs[0].title, '测试规则 · 未执行');
  assert.equal(blocked.state.logs[0].success, false);
  const later = blocked.state;
  later.minuteOfDay += 30;
  const unblocked = evaluateRules(later);
  assert.equal(deviceOf(unblocked.state, 'ac').targetTemp, 24);
  assert.deepEqual(unblocked.firedRuleNames, ['测试规则']);
});

test('规则动作可以关闭设备，并把窗帘收回到 0%', () => {
  const state = freshState();
  setSensor(state, 'co2', 1200);
  setSensor(state, 'presence', 1);
  const rule = ruleBase();
  rule.conditions = [{ sensorId: 'co2', operator: CompareOp.Gt, threshold: 1000 }];
  rule.actions = [
    { deviceId: 'light', power: false, value: 0 },
    { deviceId: 'curtain', power: false, value: 0 }
  ];
  state.rules = [rule];
  const outcome = evaluateRules(state);
  assert.equal(deviceOf(outcome.state, 'light').power, false);
  assert.equal(deviceOf(outcome.state, 'curtain').power, false);
  assert.equal(deviceOf(outcome.state, 'curtain').level, 0);
  assert.equal(outcome.appliedActions, 2);
});

test('校验：合法规则通过，各类非法规则被拒绝', () => {
  assert.equal(validateRule(ruleBase()), '');
  const invalidCases: Rule[] = [];
  let item = ruleBase();
  item.name = '';
  invalidCases.push(item);
  item = ruleBase();
  item.name = '123456789012345678901';
  invalidCases.push(item);
  item = ruleBase();
  item.conditions = [];
  invalidCases.push(item);
  item = ruleBase();
  item.actions = [];
  invalidCases.push(item);
  item = ruleBase();
  item.actions.push({ deviceId: 'ac', power: true, value: 26 });
  invalidCases.push(item);
  item = ruleBase();
  item.cooldownMin = 0;
  invalidCases.push(item);
  item = ruleBase();
  item.priority = 4;
  invalidCases.push(item);
  item = ruleBase();
  item.timeEnabled = true;
  item.timeFrom = 100;
  item.timeTo = 100;
  invalidCases.push(item);
  item = ruleBase();
  item.conditions = [{ sensorId: 'presence', operator: CompareOp.Gt, threshold: 1 }];
  invalidCases.push(item);
  item = ruleBase();
  item.conditions = [{ sensorId: 'presence', operator: CompareOp.Eq, threshold: 2 }];
  invalidCases.push(item);
  item = ruleBase();
  item.conditions = [{ sensorId: 'temperature', operator: CompareOp.Gt, threshold: 41 }];
  invalidCases.push(item);
  item = ruleBase();
  item.conditions = [{ sensorId: 'unknown', operator: CompareOp.Gt, threshold: 1 }];
  invalidCases.push(item);
  item = ruleBase();
  item.actions = [{ deviceId: 'light', power: true, value: 101 }];
  invalidCases.push(item);
  item = ruleBase();
  item.actions = [{ deviceId: 'unknown-device', power: true, value: 2 }];
  invalidCases.push(item);
  item = ruleBase();
  item.id = '';
  invalidCases.push(item);
  for (const invalid of invalidCases) {
    assert.notEqual(validateRule(invalid), '', `应拒绝非法规则：${JSON.stringify(invalid)}`);
  }
});

test('场景：专注、安睡、离寝会更新设备和占位传感器', () => {
  const initial = createInitialState();
  const sleeping = NestController.applyScene(initial, 'sleep');
  assert.equal(deviceOf(sleeping, 'light').power, false);
  assert.equal(deviceOf(sleeping, 'curtain').power, false);
  assert.equal(deviceOf(sleeping, 'ac').targetTemp, 27);
  assert.equal(sleeping.sensors.find(item => item.id === 'presence')!.value, 1);
  assert.equal(sleeping.lastSceneId, 'sleep');
  assert.equal(sleeping.logs[0].category, LogCategory.Scene);
  assert.equal(sleeping.scenesAppliedToday, initial.scenesAppliedToday + 1);
  const away = NestController.applyScene(initial, 'away');
  assert.equal(away.sensors.find(item => item.id === 'presence')!.value, 0);
  for (const device of away.devices) {
    assert.equal(device.power, false);
  }
  assert.equal(deviceOf(away, 'curtain').level, 0);
});

test('Mock 环境注入：传感器更新并触发真实规则', () => {
  const state = freshState();
  state.rules = [ruleBase()];
  const outcome = NestController.applyMockEnvironment(state, {
    temperature: 31.2,
    humidity: 38,
    illuminance: 600,
    co2: 700,
    presence: true
  });
  assert.equal(outcome.state.sensors.find(item => item.id === 'temperature')!.value, 31.2);
  assert.equal(outcome.state.sensors.find(item => item.id === 'humidity')!.value, 38);
  assert.equal(deviceOf(outcome.state, 'ac').targetTemp, 24);
  assert.deepEqual(outcome.firedRuleNames, ['测试规则']);
  assert.equal(outcome.state.logs[0].category, LogCategory.Rule);
});

test('Mock 环境注入：无规则匹配时保留环境模拟日志', () => {
  const state = freshState();
  const outcome = NestController.applyMockEnvironment(state, {
    temperature: 20,
    humidity: 55,
    illuminance: 400,
    co2: 500,
    presence: false
  });
  assert.equal(outcome.firedRuleNames.length, 0);
  assert.equal(outcome.state.logs[0].category, LogCategory.Mock);
  assert.equal(outcome.state.sensors.find(item => item.id === 'presence')!.value, 0);
});

test('环境推演：时间、能耗与环境边界', () => {
  const state = freshState();
  state.rules = [];
  state.scenesAppliedToday = 2;
  state.autoActionsToday = 3;
  const oldEnergy = state.weeklyKwh[6];
  const original = JSON.stringify(state);
  const advanced = advanceEnvironment(state, 30);
  assert.equal(advanced.minuteOfDay, 12 * 60 + 30);
  assert.equal(advanced.weeklyKwh[6] > oldEnergy, true);
  for (const sensor of advanced.sensors) {
    assert.equal(Number.isFinite(sensor.value), true);
  }
  assert.equal(JSON.stringify(state), original);
  const zero = advanceEnvironment(state, 0);
  assert.equal(zero.minuteOfDay, state.minuteOfDay);
  const negative = advanceEnvironment(state, -20);
  assert.equal(negative.minuteOfDay, state.minuteOfDay);
});

test('跨天：时间回绕、一周能耗滚动与当日计数归零', () => {
  const state = freshState();
  state.minuteOfDay = 23 * 60 + 50;
  state.autoActionsToday = 7;
  state.manualActionsToday = 3;
  state.scenesAppliedToday = 2;
  state.rules = [];
  const oldWeek = state.weeklyKwh.slice();
  const advanced = advanceEnvironment(state, 20);
  assert.equal(advanced.dayIndex, 1);
  assert.equal(advanced.minuteOfDay, 10);
  assert.equal(advanced.autoActionsToday, 0);
  assert.equal(advanced.manualActionsToday, 0);
  assert.equal(advanced.scenesAppliedToday, 0);
  assert.deepEqual(advanced.weeklyKwh.slice(0, 5), oldWeek.slice(1, 6));
  assert.equal(advanced.weeklyKwh[5] >= oldWeek[6], true);
  assert.equal(advanced.weeklyKwh[6] > 0, true);
});

test('状态编解码：完整往返、损坏数据回退与版本校验', () => {
  const original = createInitialState();
  const encoded = StateCodec.encode(original);
  const decoded = StateCodec.decode(encoded);
  assert.equal(decoded.restored, true);
  assert.equal(decoded.state.rules.length, 6);
  assert.deepEqual(decoded.state.weeklyKwh, original.weeklyKwh);
  assert.equal(decoded.state.devices[0].id, 'light');
  const broken = StateCodec.decode('{bad json');
  assert.equal(broken.restored, false);
  assert.notEqual(broken.message, '');
  assert.equal(broken.state.rules.length, 6);
  const wrongVersion = StateCodec.decode(JSON.stringify({ ...original, version: 99 }));
  assert.equal(wrongVersion.restored, false);
  assert.match(wrongVersion.message, /版本|数据/);
  const empty = StateCodec.decode('');
  assert.equal(empty.restored, false);
  assert.equal(empty.message, '');
});

test('控制器：新增、启停与删除规则并记录日志', () => {
  const state = freshState();
  const rule = ruleBase('rule-managed');
  const added = NestController.saveRule(state, rule, true);
  assert.equal(added.rules.length, 1);
  assert.equal(added.logs[0].category, LogCategory.System);
  const disabled = NestController.setRuleEnabled(added, 'rule-managed', false);
  assert.equal(disabled.rules[0].enabled, false);
  const removed = NestController.deleteRule(disabled, 'rule-managed');
  assert.equal(removed.rules.length, 0);
  assert.equal(removed.logs[0].title.includes('删除规则'), true);
});

test('控制器：手动设定会限幅、接管并可在到期前恢复自动', () => {
  const state = freshState();
  const now = absoluteMinute(state);
  let manual = NestController.manualSet(state, 'light', { level: 130, colorTemp: 9000 });
  assert.equal(deviceOf(manual, 'light').level, 100);
  assert.equal(deviceOf(manual, 'light').colorTemp, 6500);
  assert.equal(deviceOf(manual, 'light').overrideUntil, now + 30);
  manual = NestController.manualSet(manual, 'curtain', { level: 0 });
  assert.equal(deviceOf(manual, 'curtain').power, false);
  assert.equal(deviceOf(manual, 'curtain').level, 0);
  manual = NestController.manualSet(manual, 'ac', { acMode: AcMode.Heat, targetTemp: 35 });
  assert.equal(deviceOf(manual, 'ac').targetTemp, 30);
  assert.equal(deviceOf(manual, 'ac').acMode, AcMode.Heat);
  const released = NestController.clearOverride(manual, 'light');
  assert.equal(deviceOf(released, 'light').overrideUntil, 0);
  const logged = NestController.recordManualSession(manual, 'light');
  assert.equal(logged.logs[0].category, LogCategory.Manual);
  assert.equal(logged.manualActionsToday, 1);
});

test('舒适度与建议能反映极端环境及离寝待机', () => {
  const initial = createInitialState();
  assert.equal(computeComfort(initial.sensors), 98);
  assert.equal(comfortLabel(100), '非常舒适');
  const bad = createInitialState();
  setSensor(bad, 'temperature', 35);
  setSensor(bad, 'humidity', 25);
  setSensor(bad, 'illuminance', 50);
  setSensor(bad, 'co2', 1600);
  assert.equal(computeComfort(bad.sensors) < 40, true);
  const advice = comfortAdvice(bad);
  assert.equal(advice.some(item => item.includes('CO₂')), true);
  assert.equal(advice.some(item => item.includes('偏干')), true);
  const away = createInitialState();
  setSensor(away, 'presence', 0);
  const awayAdvice = comfortAdvice(away);
  assert.equal(awayAdvice.some(item => item.includes('离寝')), true);
});

test('停用规则不参与执行，且比较函数对未知运算符保守返回 false', () => {
  const state = freshState();
  setSensor(state, 'temperature', 30);
  setSensor(state, 'presence', 1);
  const rule = ruleBase();
  rule.enabled = false;
  state.rules = [rule];
  const outcome = evaluateRules(state);
  assert.equal(outcome.firedRuleNames.length, 0);
  assert.equal(deviceOf(outcome.state, 'ac').targetTemp, 25);
  assert.equal(compare(30, 'unknown' as CompareOp, 28), false);
});

test('时间边界：23:59 与 00:00 的跨天推演仍处于正确日期', () => {
  const state = freshState();
  state.minuteOfDay = 23 * 60 + 59;
  state.rules = [];
  const advanced = advanceEnvironment(state, 1);
  assert.equal(advanced.dayIndex, 1);
  assert.equal(advanced.minuteOfDay, 0);
  const closed = state;
  closed.minuteOfDay = MINUTES_PER_DAY - 1;
  assert.equal(absoluteMinute(closed), MINUTES_PER_DAY - 1);
});

test('非法状态：传感器越界或规则结构破坏时编解码回退', () => {
  const original = createInitialState();
  const mutated = JSON.parse(StateCodec.encode(original));
  mutated.sensors[0].value = 100;
  const invalidSensor = StateCodec.decode(JSON.stringify(mutated));
  assert.equal(invalidSensor.restored, false);
  const badRules = JSON.parse(StateCodec.encode(original));
  badRules.rules[0].conditions = [];
  const invalidRule = StateCodec.decode(JSON.stringify(badRules));
  assert.equal(invalidRule.restored, false);
});
