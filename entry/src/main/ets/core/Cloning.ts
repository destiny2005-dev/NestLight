import {
  ActuatorState,
  LogEntry,
  NestState,
  Rule,
  RuleAction,
  RuleCondition,
  SensorState
} from '../model/Domain';

export function cloneSensor(sensor: SensorState): SensorState {
  return {
    id: sensor.id,
    value: sensor.value,
    updatedAt: sensor.updatedAt
  };
}

export function cloneActuator(device: ActuatorState): ActuatorState {
  return {
    id: device.id,
    kind: device.kind,
    online: device.online,
    power: device.power,
    level: device.level,
    targetTemp: device.targetTemp,
    colorTemp: device.colorTemp,
    acMode: device.acMode,
    source: device.source,
    overrideUntil: device.overrideUntil,
    updatedAt: device.updatedAt
  };
}

export function cloneCondition(condition: RuleCondition): RuleCondition {
  return {
    sensorId: condition.sensorId,
    operator: condition.operator,
    threshold: condition.threshold
  };
}

export function cloneAction(action: RuleAction): RuleAction {
  return {
    deviceId: action.deviceId,
    power: action.power,
    value: action.value
  };
}

export function cloneRule(rule: Rule): Rule {
  const conditions: RuleCondition[] = [];
  rule.conditions.forEach((condition: RuleCondition) => {
    conditions.push(cloneCondition(condition));
  });
  const actions: RuleAction[] = [];
  rule.actions.forEach((action: RuleAction) => {
    actions.push(cloneAction(action));
  });
  return {
    id: rule.id,
    name: rule.name,
    enabled: rule.enabled,
    priority: rule.priority,
    logic: rule.logic,
    conditions: conditions,
    actions: actions,
    cooldownMin: rule.cooldownMin,
    timeEnabled: rule.timeEnabled,
    timeFrom: rule.timeFrom,
    timeTo: rule.timeTo,
    lastFiredAt: rule.lastFiredAt,
    createdAt: rule.createdAt
  };
}

export function cloneLog(log: LogEntry): LogEntry {
  return {
    id: log.id,
    at: log.at,
    category: log.category,
    title: log.title,
    detail: log.detail,
    success: log.success,
    ruleId: log.ruleId
  };
}

export function cloneState(state: NestState): NestState {
  const sensors: SensorState[] = [];
  state.sensors.forEach((sensor: SensorState) => {
    sensors.push(cloneSensor(sensor));
  });
  const devices: ActuatorState[] = [];
  state.devices.forEach((device: ActuatorState) => {
    devices.push(cloneActuator(device));
  });
  const rules: Rule[] = [];
  state.rules.forEach((rule: Rule) => {
    rules.push(cloneRule(rule));
  });
  const logs: LogEntry[] = [];
  state.logs.forEach((log: LogEntry) => {
    logs.push(cloneLog(log));
  });
  return {
    version: state.version,
    dayIndex: state.dayIndex,
    minuteOfDay: state.minuteOfDay,
    sensors: sensors,
    devices: devices,
    rules: rules,
    logs: logs,
    weeklyKwh: state.weeklyKwh.slice(),
    autoActionsToday: state.autoActionsToday,
    manualActionsToday: state.manualActionsToday,
    scenesAppliedToday: state.scenesAppliedToday,
    lastSceneId: state.lastSceneId
  };
}
