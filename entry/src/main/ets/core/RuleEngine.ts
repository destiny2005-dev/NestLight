import {
  absoluteMinute,
  AcMode,
  ActuatorState,
  CompareOp,
  ControlSource,
  DeviceKind,
  EngineOutcome,
  LogCategory,
  LogEntry,
  MAX_LOG_COUNT,
  MAX_RULE_ACTIONS,
  MAX_RULE_CONDITIONS,
  NestState,
  Rule,
  RuleAction,
  RuleCondition,
  RuleLogic,
  SensorState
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
import { actionText } from './RuleText';
import { cloneState } from './Cloning';

export function compare(actual: number, operator: CompareOp, expected: number): boolean {
  if (!Number.isFinite(actual) || !Number.isFinite(expected)) {
    return false;
  }
  switch (operator) {
    case CompareOp.Gt:
      return actual > expected;
    case CompareOp.Gte:
      return actual >= expected;
    case CompareOp.Lt:
      return actual < expected;
    case CompareOp.Lte:
      return actual <= expected;
    case CompareOp.Eq:
      return actual === expected;
    case CompareOp.Ne:
      return actual !== expected;
    default:
      return false;
  }
}

export function findSensorValue(sensors: SensorState[], sensorId: string): number | null {
  for (let index = 0; index < sensors.length; index += 1) {
    if (sensors[index].id === sensorId) {
      return sensors[index].value;
    }
  }
  return null;
}

export function conditionMatches(condition: RuleCondition, sensors: SensorState[]): boolean {
  const value = findSensorValue(sensors, condition.sensorId);
  if (value === null) {
    return false;
  }
  return compare(value, condition.operator, condition.threshold);
}

export function conditionsPass(rule: Rule, sensors: SensorState[]): boolean {
  if (rule.conditions.length === 0) {
    return false;
  }
  if (rule.logic === RuleLogic.Any) {
    for (let index = 0; index < rule.conditions.length; index += 1) {
      if (conditionMatches(rule.conditions[index], sensors)) {
        return true;
      }
    }
    return false;
  }
  for (let index = 0; index < rule.conditions.length; index += 1) {
    if (!conditionMatches(rule.conditions[index], sensors)) {
      return false;
    }
  }
  return true;
}

export function timeWindowMatches(rule: Rule, minuteOfDay: number): boolean {
  if (!rule.timeEnabled) {
    return true;
  }
  const from = ((rule.timeFrom % 1440) + 1440) % 1440;
  const to = ((rule.timeTo % 1440) + 1440) % 1440;
  if (from === to) {
    return true;
  }
  if (from < to) {
    return minuteOfDay >= from && minuteOfDay < to;
  }
  return minuteOfDay >= from || minuteOfDay < to;
}

export function validateRule(rule: Rule): string {
  if (rule === undefined || rule === null) {
    return '规则数据为空';
  }
  if (rule.id === undefined || rule.id.trim() === '') {
    return '规则编号不能为空';
  }
  const name = rule.name === undefined ? '' : rule.name.trim();
  if (name.length === 0) {
    return '请填写规则名称';
  }
  if (name.length > 20) {
    return '规则名称不能超过 20 个字';
  }
  if (!Number.isInteger(rule.priority) || rule.priority < 1 || rule.priority > 3) {
    return '优先级必须在 1 到 3 之间';
  }
  if (rule.logic !== RuleLogic.All && rule.logic !== RuleLogic.Any) {
    return '条件关系只能为“满足全部”或“满足任一”';
  }
  if (!Number.isInteger(rule.cooldownMin) || rule.cooldownMin < 1 || rule.cooldownMin > 120) {
    return '冷却时间必须在 1 到 120 分钟之间';
  }
  if (!Number.isInteger(rule.timeFrom) || !Number.isInteger(rule.timeTo)
    || rule.timeFrom < 0 || rule.timeFrom > 1439 || rule.timeTo < 0 || rule.timeTo > 1439) {
    return '生效时段必须在 00:00 到 23:59 之间';
  }
  if (rule.timeEnabled && rule.timeFrom === rule.timeTo) {
    return '生效时段的开始和结束时间不能相同';
  }
  if (rule.conditions === undefined || !Array.isArray(rule.conditions) || rule.conditions.length === 0) {
    return '至少需要设置一个触发条件';
  }
  if (rule.conditions.length > MAX_RULE_CONDITIONS) {
    return `触发条件最多 ${MAX_RULE_CONDITIONS} 个`;
  }
  for (let index = 0; index < rule.conditions.length; index += 1) {
    const condition = rule.conditions[index];
    if (!sensorExists(condition.sensorId)) {
      return `第 ${index + 1} 个条件使用了未知传感器`;
    }
    if (!Number.isFinite(condition.threshold)) {
      return `第 ${index + 1} 个条件的阈值不是有效数字`;
    }
    if (condition.threshold < sensorMin(condition.sensorId) || condition.threshold > sensorMax(condition.sensorId)) {
      return `第 ${index + 1} 个条件的阈值超出 ${condition.sensorId} 的可调范围`;
    }
    if (condition.sensorId === 'presence') {
      if (condition.operator !== CompareOp.Eq && condition.operator !== CompareOp.Ne) {
        return '在寝状态只能使用“等于”或“不等于”';
      }
      if (condition.threshold !== 0 && condition.threshold !== 1) {
        return '在寝状态的阈值只能为“有人(1)”或“无人(0)”';
      }
    }
  }
  if (rule.actions === undefined || !Array.isArray(rule.actions) || rule.actions.length === 0) {
    return '至少需要设置一个执行动作';
  }
  if (rule.actions.length > MAX_RULE_ACTIONS) {
    return `执行动作最多 ${MAX_RULE_ACTIONS} 个`;
  }
  const targets: string[] = [];
  for (let index = 0; index < rule.actions.length; index += 1) {
    const action = rule.actions[index];
    if (!deviceExists(action.deviceId)) {
      return `第 ${index + 1} 个动作使用了未知设备`;
    }
    if (targets.indexOf(action.deviceId) >= 0) {
      return '同一条规则不能重复控制同一台设备';
    }
    targets.push(action.deviceId);
    if (action.power) {
      if (!Number.isFinite(action.value)) {
        return `第 ${index + 1} 个动作的设定值不是有效数字`;
      }
      const kind = deviceKindFromId(action.deviceId);
      if (action.value < deviceValueMin(kind) || action.value > deviceValueMax(kind)) {
        return `第 ${index + 1} 个动作的设定值超出设备范围`;
      }
    }
  }
  return '';
}

function applyRuleAction(device: ActuatorState, action: RuleAction, now: number): void {
  const kind = device.kind;
  device.source = ControlSource.Auto;
  device.overrideUntil = 0;
  device.updatedAt = now;
  if (!action.power) {
    device.power = false;
    if (kind === DeviceKind.Curtain) {
      device.level = 0;
    }
    return;
  }
  device.power = true;
  if (kind === DeviceKind.Light) {
    device.level = Math.max(deviceValueMin(kind), Math.min(deviceValueMax(kind), action.value));
  } else if (kind === DeviceKind.Ac) {
    device.targetTemp = Math.max(deviceValueMin(kind), Math.min(deviceValueMax(kind), action.value));
    device.acMode = AcMode.Cool;
  } else if (kind === DeviceKind.Curtain) {
    device.level = Math.max(deviceValueMin(kind), Math.min(deviceValueMax(kind), action.value));
  } else if (kind === DeviceKind.Humidifier || kind === DeviceKind.Fan) {
    device.level = Math.max(deviceValueMin(kind), Math.min(deviceValueMax(kind), action.value));
  }
}

export function evaluateRules(state: NestState): EngineOutcome {
  const next = cloneState(state);
  const now = absoluteMinute(next);
  const order: Rule[] = next.rules.slice();
  order.sort((left: Rule, right: Rule) => {
    if (right.priority !== left.priority) {
      return right.priority - left.priority;
    }
    return left.createdAt - right.createdAt;
  });
  const claimed: string[] = [];
  const newLogs: LogEntry[] = [];
  const firedRuleNames: string[] = [];
  let appliedActions = 0;

  for (let ruleIndex = 0; ruleIndex < order.length; ruleIndex += 1) {
    const rule = order[ruleIndex];
    if (!rule.enabled) {
      continue;
    }
    if (!timeWindowMatches(rule, next.minuteOfDay)) {
      continue;
    }
    if (!conditionsPass(rule, next.sensors)) {
      continue;
    }
    if (rule.lastFiredAt >= 0 && now - rule.lastFiredAt < rule.cooldownMin) {
      continue;
    }

    let applied = 0;
    let blockedByManual = false;
    const progress: string[] = [];
    for (let actionIndex = 0; actionIndex < rule.actions.length; actionIndex += 1) {
      const action = rule.actions[actionIndex];
      let device: ActuatorState | null = null;
      for (let deviceIndex = 0; deviceIndex < next.devices.length; deviceIndex += 1) {
        if (next.devices[deviceIndex].id === action.deviceId) {
          device = next.devices[deviceIndex];
          break;
        }
      }
      if (device === null || !device.online) {
        continue;
      }
      if (claimed.indexOf(device.id) >= 0) {
        continue;
      }
      if (device.overrideUntil > now) {
        if (device.source === ControlSource.Manual) {
          blockedByManual = true;
        }
        continue;
      }
      applyRuleAction(device, action, now);
      claimed.push(device.id);
      applied += 1;
      progress.push(actionText(action));
    }

    rule.lastFiredAt = now;
    if (applied > 0) {
      firedRuleNames.push(rule.name);
      appliedActions += applied;
      newLogs.push({
        id: `log-rule-${now}-${rule.id}`,
        at: now,
        category: LogCategory.Rule,
        title: rule.name,
        detail: progress.join(' · '),
        success: true,
        ruleId: rule.id
      });
    } else if (blockedByManual) {
      newLogs.push({
        id: `log-rule-${now}-${rule.id}-blocked`,
        at: now,
        category: LogCategory.Rule,
        title: `${rule.name} · 未执行`,
        detail: '目标设备正处于手动接管，或已被更高优先级规则占用',
        success: false,
        ruleId: rule.id
      });
    }
  }

  next.autoActionsToday += appliedActions;
  next.logs = newLogs.concat(next.logs).slice(0, MAX_LOG_COUNT);
  return {
    state: next,
    firedRuleNames: firedRuleNames,
    appliedActions: appliedActions
  };
}
