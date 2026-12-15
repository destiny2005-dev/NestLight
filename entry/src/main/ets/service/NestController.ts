import {
  absoluteMinute,
  AcMode,
  ActuatorState,
  ControlSource,
  DeviceKind,
  DevicePatch,
  EngineOutcome,
  LogCategory,
  LogEntry,
  MANUAL_OVERRIDE_MINUTES,
  MAX_LOG_COUNT,
  MockEnvironment,
  NestState,
  Rule,
  SCENE_OVERRIDE_MINUTES
} from '../model/Domain';
import {
  deviceLabel,
  deviceStateText,
  deviceValueMax,
  deviceValueMin,
  sensorLabel,
  sensorMax,
  sensorMin,
  sensorValueText
} from '../model/Catalog';
import { clamp } from '../common/Format';
import { cloneState } from '../core/Cloning';
import { advanceEnvironment } from '../core/Environment';
import { evaluateRules, validateRule } from '../core/RuleEngine';
import { findScene } from '../core/Scenes';
import { ruleActionSummary, ruleConditionSummary } from '../core/RuleText';
import { createInitialState } from '../core/StateFactory';

function makeLogId(now: number, tag: string): string {
  return `log-${tag}-${now}-${Date.now()}-${Math.floor(Math.random() * 1000000)}`;
}

function prependLog(state: NestState, entry: LogEntry): void {
  state.logs = [entry].concat(state.logs).slice(0, MAX_LOG_COUNT);
}

function findDevice(state: NestState, deviceId: string): ActuatorState | null {
  for (let index = 0; index < state.devices.length; index += 1) {
    if (state.devices[index].id === deviceId) {
      return state.devices[index];
    }
  }
  return null;
}

function findSensorIndex(state: NestState, sensorId: string): number {
  for (let index = 0; index < state.sensors.length; index += 1) {
    if (state.sensors[index].id === sensorId) {
      return index;
    }
  }
  return -1;
}

function roundToStep(value: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  return Math.round(value * factor) / factor;
}

function setSensorValue(state: NestState, sensorId: string, value: number, now: number): void {
  const index = findSensorIndex(state, sensorId);
  if (index >= 0) {
    state.sensors[index].value = value;
    state.sensors[index].updatedAt = now;
  }
}

export class NestController {
  static manualSet(state: NestState, deviceId: string, patch: DevicePatch): NestState {
    const next = cloneState(state);
    const now = absoluteMinute(next);
    const device = findDevice(next, deviceId);
    if (device === null) {
      return next;
    }
    const kind = device.kind;
    if (kind === DeviceKind.Curtain) {
      if (patch.level !== undefined) {
        device.level = clamp(Math.round(patch.level), 0, 100);
        device.power = device.level > 0;
      } else if (patch.power !== undefined) {
        device.power = patch.power;
        if (patch.power) {
          if (device.level <= 0) {
            device.level = 45;
          }
        } else {
          device.level = 0;
        }
      }
    } else {
      if (patch.power !== undefined) {
        device.power = patch.power;
      }
      if (patch.level !== undefined) {
        if (kind === DeviceKind.Light) {
          device.level = clamp(Math.round(patch.level), deviceValueMin(kind), deviceValueMax(kind));
        } else if (kind === DeviceKind.Humidifier || kind === DeviceKind.Fan) {
          device.level = clamp(Math.round(patch.level), deviceValueMin(kind), deviceValueMax(kind));
        }
      }
      if (patch.power === true) {
        if (kind === DeviceKind.Light && device.level < deviceValueMin(kind)) {
          device.level = 80;
        }
        if (kind === DeviceKind.Humidifier && device.level < deviceValueMin(kind)) {
          device.level = 1;
        }
        if (kind === DeviceKind.Fan && device.level < deviceValueMin(kind)) {
          device.level = 1;
        }
      }
      if (patch.targetTemp !== undefined) {
        device.targetTemp = clamp(Math.round(patch.targetTemp), 16, 30);
      }
      if (patch.colorTemp !== undefined) {
        device.colorTemp = clamp(Math.round(patch.colorTemp), 2700, 6500);
      }
      if (patch.acMode !== undefined) {
        device.acMode = patch.acMode;
      }
    }
    device.source = ControlSource.Manual;
    device.overrideUntil = now + MANUAL_OVERRIDE_MINUTES;
    device.updatedAt = now;
    return next;
  }

  static recordManualSession(state: NestState, deviceId: string): NestState {
    const next = cloneState(state);
    const now = absoluteMinute(next);
    const device = findDevice(next, deviceId);
    if (device === null) {
      return next;
    }
    next.manualActionsToday += 1;
    const entry: LogEntry = {
      id: makeLogId(now, 'manual'),
      at: now,
      category: LogCategory.Manual,
      title: `${deviceLabel(device.kind)} · 手动接管`,
      detail: `${deviceStateText(device)}，${MANUAL_OVERRIDE_MINUTES} 分钟内自动规则暂缓控制`,
      success: true,
      ruleId: ''
    };
    prependLog(next, entry);
    return next;
  }

  static clearOverride(state: NestState, deviceId: string): NestState {
    const next = cloneState(state);
    const now = absoluteMinute(next);
    const device = findDevice(next, deviceId);
    if (device !== null) {
      device.overrideUntil = 0;
      device.updatedAt = now;
    }
    return next;
  }

  static applyScene(state: NestState, sceneId: string): NestState {
    const next = cloneState(state);
    const scene = findScene(sceneId);
    if (scene === null) {
      return next;
    }
    const now = absoluteMinute(next);
    let applied = 0;
    for (let index = 0; index < scene.actions.length; index += 1) {
      const action = scene.actions[index];
      const device = findDevice(next, action.deviceId);
      if (device === null) {
        continue;
      }
      const kind = device.kind;
      device.source = ControlSource.Scene;
      device.overrideUntil = now + SCENE_OVERRIDE_MINUTES;
      device.updatedAt = now;
      if (!action.power) {
        device.power = false;
        if (kind === DeviceKind.Curtain) {
          device.level = 0;
        }
      } else {
        device.power = true;
        if (kind === DeviceKind.Light) {
          device.level = clamp(Math.round(action.value), deviceValueMin(kind), deviceValueMax(kind));
          if (action.colorTemp > 0) {
            device.colorTemp = clamp(action.colorTemp, 2700, 6500);
          }
        } else if (kind === DeviceKind.Ac) {
          device.targetTemp = clamp(Math.round(action.value), 16, 30);
          device.acMode = AcMode.Cool;
        } else if (kind === DeviceKind.Curtain) {
          device.level = clamp(Math.round(action.value), deviceValueMin(kind), deviceValueMax(kind));
        } else if (kind === DeviceKind.Humidifier || kind === DeviceKind.Fan) {
          device.level = clamp(Math.round(action.value), deviceValueMin(kind), deviceValueMax(kind));
        }
      }
      applied += 1;
    }
    next.lastSceneId = scene.id;
    next.scenesAppliedToday += 1;
    setSensorValue(next, 'presence', scene.id === 'away' ? 0 : 1, now);
    const entry: LogEntry = {
      id: makeLogId(now, 'scene'),
      at: now,
      category: LogCategory.Scene,
      title: `${scene.name}模式`,
      detail: `${scene.subtitle} · ${applied} 个设备已联动`,
      success: true,
      ruleId: ''
    };
    prependLog(next, entry);
    return next;
  }

  static runRules(state: NestState): EngineOutcome {
    return evaluateRules(state);
  }

  static tick(state: NestState, minutes: number): EngineOutcome {
    const advanced = advanceEnvironment(state, minutes);
    return evaluateRules(advanced);
  }

  static applyMockEnvironment(state: NestState, environment: MockEnvironment): EngineOutcome {
    const next = cloneState(state);
    const now = absoluteMinute(next);
    const temperature = roundToStep(clamp(environment.temperature, sensorMin('temperature'),
      sensorMax('temperature')), 1);
    const humidity = roundToStep(clamp(environment.humidity, sensorMin('humidity'),
      sensorMax('humidity')), 1);
    const illuminance = Math.round(clamp(environment.illuminance, sensorMin('illuminance'),
      sensorMax('illuminance')));
    const co2 = Math.round(clamp(environment.co2, sensorMin('co2'), sensorMax('co2')));
    setSensorValue(next, 'temperature', temperature, now);
    setSensorValue(next, 'humidity', humidity, now);
    setSensorValue(next, 'illuminance', illuminance, now);
    setSensorValue(next, 'co2', co2, now);
    setSensorValue(next, 'presence', environment.presence ? 1 : 0, now);
    next.lastSceneId = '';
    const detail = `温度 ${sensorValueText('temperature', temperature)} · 湿度 ${sensorValueText('humidity', humidity)}`
      + ` · 照度 ${sensorValueText('illuminance', illuminance)} · CO₂ ${sensorValueText('co2', co2)}`
      + ` · ${environment.presence ? '在寝' : '离寝'}`;
    const entry: LogEntry = {
      id: makeLogId(now, 'mock'),
      at: now,
      category: LogCategory.Mock,
      title: '环境模拟',
      detail: detail,
      success: true,
      ruleId: ''
    };
    prependLog(next, entry);
    return evaluateRules(next);
  }

  static setRuleEnabled(state: NestState, ruleId: string, enabled: boolean): NestState {
    const next = cloneState(state);
    const now = absoluteMinute(next);
    let found = false;
    for (let index = 0; index < next.rules.length; index += 1) {
      if (next.rules[index].id === ruleId) {
        next.rules[index].enabled = enabled;
        const entry: LogEntry = {
          id: makeLogId(now, 'rule-toggle'),
          at: now,
          category: LogCategory.System,
          title: `${next.rules[index].name} · ${enabled ? '已启用' : '已停用'}`,
          detail: '自动化规则配置已更新',
          success: true,
          ruleId: ruleId
        };
        prependLog(next, entry);
        found = true;
        break;
      }
    }
    if (!found) {
      return cloneState(state);
    }
    return next;
  }

  static saveRule(state: NestState, rule: Rule, isNew: boolean): NestState {
    const message = validateRule(rule);
    if (message !== '') {
      return state;
    }
    const next = cloneState(state);
    const now = absoluteMinute(next);
    let replaced = false;
    for (let index = 0; index < next.rules.length; index += 1) {
      if (next.rules[index].id === rule.id) {
        next.rules[index] = rule;
        replaced = true;
        break;
      }
    }
    if (!replaced) {
      next.rules.push(rule);
    }
    const entry: LogEntry = {
      id: makeLogId(now, 'rule-save'),
      at: now,
      category: LogCategory.System,
      title: `${isNew ? '新建' : '更新'}规则 · ${rule.name}`,
      detail: `${ruleConditionSummary(rule)} → ${ruleActionSummary(rule, 2)}`,
      success: true,
      ruleId: rule.id
    };
    prependLog(next, entry);
    return next;
  }

  static deleteRule(state: NestState, ruleId: string): NestState {
    const next = cloneState(state);
    const now = absoluteMinute(next);
    const remaining: Rule[] = [];
    let removedName = '';
    for (let index = 0; index < next.rules.length; index += 1) {
      if (next.rules[index].id === ruleId) {
        removedName = next.rules[index].name;
      } else {
        remaining.push(next.rules[index]);
      }
    }
    if (removedName === '') {
      return cloneState(state);
    }
    next.rules = remaining;
    const entry: LogEntry = {
      id: makeLogId(now, 'rule-delete'),
      at: now,
      category: LogCategory.System,
      title: `删除规则 · ${removedName}`,
      detail: '自动化流程已移除',
      success: true,
      ruleId: ruleId
    };
    prependLog(next, entry);
    return next;
  }

  static reset(): NestState {
    return createInitialState();
  }
}
