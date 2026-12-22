import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialState } from '../../../entry/src/main/ets/core/StateFactory.ts';
import { StateCodec } from '../../../entry/src/main/ets/core/StateCodec.ts';
import { NestController } from '../../../entry/src/main/ets/service/NestController.ts';
import { deviceOf } from './helpers.ts';

test('录屏场景回放：三条规则执行四个动作，修改阈值后可恢复完整快照', () => {
  const base = NestController.manualSet(createInitialState(), 'light', { level: 56 });
  const input = NestController.recordManualSession(base, 'light');
  const result = NestController.applyMockEnvironment(input, {
    temperature: 30, humidity: 38, illuminance: 280, co2: 1100, presence: true
  });
  assert.deepEqual(result.firedRuleNames, ['高温守护', '干燥预警', '闷室清风']);
  assert.equal(result.appliedActions, 4);
  assert.equal(deviceOf(result.state, 'light').level, 56);
  assert.equal(deviceOf(result.state, 'ac').targetTemp, 24);
  assert.equal(deviceOf(result.state, 'fan').level, 2);
  assert.equal(deviceOf(result.state, 'curtain').level, 70);
  assert.equal(deviceOf(result.state, 'humidifier').level, 2);

  const hot = structuredClone(result.state.rules.find(rule => rule.id === 'rule-hot')!);
  hot.conditions[0].threshold = 29.5;
  const updated = NestController.saveRule(result.state, hot, false);
  const advanced = NestController.tick(NestController.tick(updated, 5).state, 5).state;
  const final = NestController.applyScene(NestController.applyScene(advanced, 'sleep'), 'focus');
  const restored = StateCodec.decode(StateCodec.encode(final));
  assert.equal(restored.restored, true);
  assert.deepEqual(restored.state, final);
  assert.equal(restored.state.minuteOfDay, 20 * 60 + 50);
  assert.equal(restored.state.sensors.find(sensor => sensor.id === 'temperature')!.value, 29);
  assert.equal(restored.state.rules.find(rule => rule.id === 'rule-hot')!.conditions[0].threshold, 29.5);
  assert.equal(restored.state.lastSceneId, 'focus');
  assert.deepEqual(NestController.reset(), createInitialState());
});

test('恢复边界：零开度窗帘与空规则、空日志列表均为有效状态', () => {
  const state = NestController.manualSet(createInitialState(), 'curtain', { level: 0 });
  state.rules = [];
  state.logs = [];
  const decoded = StateCodec.decode(StateCodec.encode(state));
  assert.equal(decoded.restored, true);
  assert.deepEqual(decoded.state, state);
});

test('损坏快照：无效日志、异常设备值及重复规则编号均回退初始状态', () => {
  const state = createInitialState();
  const light = deviceOf(state, 'light');
  const snapshots = [
    { ...state, logs: [null] },
    { ...state, logs: [{ ...state.logs[0], title: 123 }] },
    { ...state, devices: [{ ...light, level: 101 }, ...state.devices.slice(1)] },
    { ...state, devices: [{ ...light, power: 'false' }, ...state.devices.slice(1)] },
    { ...state, rules: [...state.rules, state.rules[0]] }
  ];
  for (const snapshot of snapshots) {
    const result = StateCodec.decode(JSON.stringify(snapshot));
    assert.equal(result.restored, false);
    assert.match(result.message, /数据结构异常/);
    assert.deepEqual(result.state, state);
  }
});
