import {
  LoadOutcome,
  NestState,
  STATE_VERSION
} from '../model/Domain';
import {
  deviceExists,
  deviceKindFromId,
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
  if (!isFiniteNumber(state.dayIndex) || state.dayIndex < 0
    || !isFiniteNumber(state.minuteOfDay) || state.minuteOfDay < 0 || state.minuteOfDay >= 1440) {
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
  if (!Array.isArray(state.rules) || !Array.isArray(state.logs)) {
    return false;
  }
  if (!Array.isArray(state.weeklyKwh) || state.weeklyKwh.length !== 7) {
    return false;
  }
  for (let index = 0; index < state.weeklyKwh.length; index += 1) {
    if (!isFiniteNumber(state.weeklyKwh[index]) || state.weeklyKwh[index] < 0) {
      return false;
    }
  }
  if (!isFiniteNumber(state.autoActionsToday) || !isFiniteNumber(state.manualActionsToday)
    || !isFiniteNumber(state.scenesAppliedToday)) {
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
    if (!isFiniteNumber(device.level) || !isFiniteNumber(device.targetTemp)
      || !isFiniteNumber(device.colorTemp) || !isFiniteNumber(device.overrideUntil)
      || !isFiniteNumber(device.updatedAt)) {
      return false;
    }
  }
  for (let index = 0; index < state.sensors.length; index += 1) {
    const sensor = state.sensors[index];
    if (!sensorExists(sensor.id)) {
      return false;
    }
    if (sensor.value < sensorMin(sensor.id) || sensor.value > sensorMax(sensor.id)) {
      return false;
    }
    if (sensor.id === 'presence' && sensor.value !== 0 && sensor.value !== 1) {
      return false;
    }
  }
  for (let index = 0; index < state.rules.length; index += 1) {
    if (validateRule(state.rules[index]) !== '') {
      return false;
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
    } catch (error) {
      return fallback('本地数据结构异常，已恢复初始状态');
    }
    return {
      state: cloneState(parsed),
      restored: true,
      message: ''
    };
  }
}
