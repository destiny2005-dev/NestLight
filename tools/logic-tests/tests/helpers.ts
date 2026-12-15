import {
  AcMode,
  ActuatorState,
  CompareOp,
  DeviceKind,
  NestState,
  Rule,
  RuleAction,
  RuleCondition,
  RuleLogic,
  SensorState
} from '../../../entry/src/main/ets/model/Domain.ts';
import { createInitialState } from '../../../entry/src/main/ets/core/StateFactory.ts';

export function freshState(): NestState {
  const state = createInitialState();
  state.rules = [];
  state.logs = [];
  state.autoActionsToday = 0;
  state.manualActionsToday = 0;
  state.scenesAppliedToday = 0;
  state.minuteOfDay = 12 * 60;
  state.dayIndex = 0;
  return state;
}

export function setSensor(state: NestState, id: string, value: number): void {
  const sensor = state.sensors.find((item: SensorState) => item.id === id);
  if (sensor !== undefined) {
    sensor.value = value;
  }
}

export function deviceOf(state: NestState, id: string): ActuatorState {
  const device = state.devices.find((item: ActuatorState) => item.id === id);
  if (device === undefined) {
    throw new Error(`device ${id} not found`);
  }
  return device;
}

export function ruleBase(id: string = 'rule-test'): Rule {
  const conditions: RuleCondition[] = [
    { sensorId: 'temperature', operator: CompareOp.Gt, threshold: 28 },
    { sensorId: 'presence', operator: CompareOp.Eq, threshold: 1 }
  ];
  const actions: RuleAction[] = [
    { deviceId: 'ac', power: true, value: 24 }
  ];
  return {
    id: id,
    name: '测试规则',
    enabled: true,
    priority: 2,
    logic: RuleLogic.All,
    conditions: conditions,
    actions: actions,
    cooldownMin: 5,
    timeEnabled: false,
    timeFrom: 0,
    timeTo: 0,
    lastFiredAt: -1,
    createdAt: 1
  };
}

export function withAcMode(mode: AcMode): DeviceKind {
  return mode === AcMode.Cool ? DeviceKind.Ac : DeviceKind.Light;
}
