import {
  AcMode,
  CompareOp,
  ControlSource,
  DeviceKind,
  LoadOutcome,
  LogCategory,
  MAX_LOG_COUNT,
  MINUTES_PER_DAY,
  NestState,
  STATE_VERSION
} from '../model/Domain';
import {
  deviceExists,
  deviceKindFromId,
  deviceValueMax,
  deviceValueMin,
  sensorExists,
  sensorMax,
  sensorMin
} from '../model/Catalog';
import { createInitialState } from './StateFactory';
import { validateRule } from './RuleEngine';
import { cloneState } from './Cloning';

function fallback(message: string): LoadOutcome {
  return {
    state: createInitialState(),
    restored: false,
    message: message
  };
}

function isFiniteNumber(value: number): boolean {
  return typeof value === 'number' && Number.isFinite(value);
}

function isCounter(value: number): boolean {
  return Number.isSafeInteger(value) && value >= 0;
}

function containsSensor(state: NestState, sensorId: string): boolean {
  for (let index = 0; index < state.sensors.length; index += 1) {
    if (state.sensors[index].id === sensorId && isFiniteNumber(state.sensors[index].value)) {
      return true;
    }
  }
  return false;
}

function containsDevice(state: NestState, deviceId: string): boolean {
  for (let index = 0; index < state.devices.length; index += 1) {
    if (state.devices[index].id === deviceId) {
      return true;
    }
  }
  return false;
}

function isValidStructure(state: NestState): boolean {
  if (state === null || state === undefined || typeof state !== 'object' || Array.isArray(state)) {
    return false;
  }
  if (state.version !== STATE_VERSION) {
    return false;
  }
  if (!isCounter(state.dayIndex) || !isCounter(state.minuteOfDay)
    || state.minuteOfDay >= MINUTES_PER_DAY) {
    return false;
  }
  if (!Array.isArray(state.sensors) || state.sensors.length !== 5) {
    return false;
  }
  if (!containsSensor(state, 'temperature') || !containsSensor(state, 'humidity')
    || !containsSensor(state, 'illuminance') || !containsSensor(state, 'co2')
    || !containsSensor(state, 'presence')) {
    return false;
  }
  if (!Array.isArray(state.devices) || state.devices.length !== 5) {
    return false;
  }
  if (!containsDevice(state, 'light') || !containsDevice(state, 'ac')
    || !containsDevice(state, 'curtain') || !containsDevice(state, 'humidifier')
    || !containsDevice(state, 'fan')) {
    return false;
  }
  if (!Array.isArray(state.rules) || !Array.isArray(state.logs) || state.logs.length > MAX_LOG_COUNT) {
    return false;
  }
  for (const log of state.logs) {
    if (!log || typeof log.id !== 'string' || !isCounter(log.at)
      || typeof log.title !== 'string' || typeof log.detail !== 'string'
      || typeof log.success !== 'boolean' || typeof log.ruleId !== 'string'
      || !Object.values(LogCategory).includes(log.category)) {
      return false;
    }
  }
  if (!Array.isArray(state.weeklyKwh) || state.weeklyKwh.length !== 7) {
    return false;
  }
  for (let index = 0; index < state.weeklyKwh.length; index += 1) {
    if (!isFiniteNumber(state.weeklyKwh[index]) || state.weeklyKwh[index] < 0) {
      return false;
    }
  }
  if (!isCounter(state.autoActionsToday) || !isCounter(state.manualActionsToday)
    || !isCounter(state.scenesAppliedToday)) {
    return false;
  }
  if (typeof state.lastSceneId !== 'string') {
    return false;
  }
  for (let index = 0; index < state.devices.length; index += 1) {
    const device = state.devices[index];
    if (!deviceExists(device.id) || deviceKindFromId(device.id) !== device.kind) {
      return false;
    }
    if (typeof device.online !== 'boolean' || typeof device.power !== 'boolean'
      || !Object.values(AcMode).includes(device.acMode) || !Object.values(ControlSource).includes(device.source)
      || !isFiniteNumber(device.level) || !isFiniteNumber(device.targetTemp)
      || device.targetTemp < 16 || device.targetTemp > 30
      || !isFiniteNumber(device.colorTemp) || device.colorTemp < 2700 || device.colorTemp > 6500
      || !isCounter(device.overrideUntil) || !isCounter(device.updatedAt)) {
      return false;
    }
    // A closed curtain stores 0%, although open actions start at 1%.
    const minimum = device.kind === DeviceKind.Curtain && !device.power ? 0 : deviceValueMin(device.kind);
    if (device.kind !== DeviceKind.Ac && (device.level < minimum || device.level > deviceValueMax(device.kind))) {
      return false;
    }
  }
  for (let index = 0; index < state.sensors.length; index += 1) {
    const sensor = state.sensors[index];
    if (!sensorExists(sensor.id) || !isCounter(sensor.updatedAt)) {
      return false;
    }
    if (sensor.value < sensorMin(sensor.id) || sensor.value > sensorMax(sensor.id)) {
      return false;
    }
    if (sensor.id === 'presence' && sensor.value !== 0 && sensor.value !== 1) {
      return false;
    }
  }
  const ruleIds = new Set<string>();
  for (const rule of state.rules) {
    if (validateRule(rule) !== '' || ruleIds.has(rule.id)
      || typeof rule.enabled !== 'boolean' || typeof rule.timeEnabled !== 'boolean'
      || !isCounter(rule.createdAt) || (rule.lastFiredAt !== -1 && !isCounter(rule.lastFiredAt))) {
      return false;
    }
    ruleIds.add(rule.id);
    for (const condition of rule.conditions) {
      if (!Object.values(CompareOp).includes(condition.operator)) {
        return false;
      }
    }
    for (const action of rule.actions) {
      if (typeof action.power !== 'boolean' || !isFiniteNumber(action.value)) {
        return false;
      }
    }
  }
  return true;
}

export class StateCodec {
  static encode(state: NestState): string {
    return JSON.stringify(state);
  }

  static decode(raw: string): LoadOutcome {
    if (raw === undefined || raw === null || raw.trim() === '') {
      return {
        state: createInitialState(),
        restored: false,
        message: ''
      };
    }
    let parsed: NestState;
    try {
      parsed = JSON.parse(raw) as NestState;
    } catch (error) {
      return fallback('本地数据损坏，已恢复初始状态');
    }
    if (parsed === null || parsed === undefined || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return fallback('本地数据格式异常，已恢复初始状态');
    }
    if (parsed.version !== STATE_VERSION) {
      return fallback('数据版本不兼容，已重置为演示数据');
    }
    try {
      if (!isValidStructure(parsed)) {
        return fallback('本地数据结构异常，已恢复初始状态');
      }
      return {
        state: cloneState(parsed),
        restored: true,
        message: ''
      };
    } catch (error) {
      return fallback('本地数据结构异常，已恢复初始状态');
    }
  }
}
