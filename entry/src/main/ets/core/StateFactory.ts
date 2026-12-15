import {
  AcMode,
  ActuatorState,
  CompareOp,
  ControlSource,
  DeviceKind,
  LogCategory,
  LogEntry,
  NestState,
  PRIORITY_HIGH,
  PRIORITY_LOW,
  PRIORITY_NORMAL,
  Rule,
  RuleAction,
  RuleCondition,
  RuleLogic,
  SensorState,
  STATE_VERSION
} from '../model/Domain';

export function createInitialState(): NestState {
  const now = 20 * 60 + 40;
  const sensors: SensorState[] = [
    { id: 'temperature', value: 25.4, updatedAt: now },
    { id: 'humidity', value: 48, updatedAt: now },
    { id: 'illuminance', value: 280, updatedAt: now },
    { id: 'co2', value: 900, updatedAt: now },
    { id: 'presence', value: 1, updatedAt: now }
  ];
  const devices: ActuatorState[] = [
    {
      id: 'light',
      kind: DeviceKind.Light,
      online: true,
      power: true,
      level: 80,
      targetTemp: 25,
      colorTemp: 4200,
      acMode: AcMode.Cool,
      source: ControlSource.Scene,
      overrideUntil: 0,
      updatedAt: now
    },
    {
      id: 'ac',
      kind: DeviceKind.Ac,
      online: true,
      power: true,
      level: 1,
      targetTemp: 25,
      colorTemp: 4200,
      acMode: AcMode.Cool,
      source: ControlSource.Scene,
      overrideUntil: 0,
      updatedAt: now
    },
    {
      id: 'curtain',
      kind: DeviceKind.Curtain,
      online: true,
      power: true,
      level: 45,
      targetTemp: 25,
      colorTemp: 4200,
      acMode: AcMode.Cool,
      source: ControlSource.Scene,
      overrideUntil: 0,
      updatedAt: now
    },
    {
      id: 'humidifier',
      kind: DeviceKind.Humidifier,
      online: true,
      power: true,
      level: 2,
      targetTemp: 25,
      colorTemp: 4200,
      acMode: AcMode.Cool,
      source: ControlSource.Scene,
      overrideUntil: 0,
      updatedAt: now
    },
    {
      id: 'fan',
      kind: DeviceKind.Fan,
      online: true,
      power: false,
      level: 2,
      targetTemp: 25,
      colorTemp: 4200,
      acMode: AcMode.Cool,
      source: ControlSource.Scene,
      overrideUntil: 0,
      updatedAt: now
    }
  ];

  const hotConditions: RuleCondition[] = [
    { sensorId: 'temperature', operator: CompareOp.Gt, threshold: 28 },
    { sensorId: 'presence', operator: CompareOp.Eq, threshold: 1 }
  ];
  const hotActions: RuleAction[] = [
    { deviceId: 'ac', power: true, value: 24 },
    { deviceId: 'fan', power: true, value: 2 }
  ];
  const dryConditions: RuleCondition[] = [
    { sensorId: 'humidity', operator: CompareOp.Lt, threshold: 40 }
  ];
  const dryActions: RuleAction[] = [
    { deviceId: 'humidifier', power: true, value: 2 }
  ];
  const awayConditions: RuleCondition[] = [
    { sensorId: 'presence', operator: CompareOp.Eq, threshold: 0 }
  ];
  const awayActions: RuleAction[] = [
    { deviceId: 'light', power: false, value: 0 },
    { deviceId: 'ac', power: false, value: 0 },
    { deviceId: 'humidifier', power: false, value: 0 },
    { deviceId: 'fan', power: false, value: 0 }
  ];
  const sleepConditions: RuleCondition[] = [
    { sensorId: 'presence', operator: CompareOp.Eq, threshold: 1 }
  ];
  const sleepActions: RuleAction[] = [
    { deviceId: 'light', power: false, value: 0 },
    { deviceId: 'curtain', power: false, value: 0 },
    { deviceId: 'ac', power: true, value: 27 }
  ];
  const returnConditions: RuleCondition[] = [
    { sensorId: 'presence', operator: CompareOp.Eq, threshold: 1 },
    { sensorId: 'illuminance', operator: CompareOp.Lt, threshold: 180 }
  ];
  const returnActions: RuleAction[] = [
    { deviceId: 'light', power: true, value: 80 }
  ];
  const stuffyConditions: RuleCondition[] = [
    { sensorId: 'co2', operator: CompareOp.Gt, threshold: 1000 },
    { sensorId: 'presence', operator: CompareOp.Eq, threshold: 1 }
  ];
  const stuffyActions: RuleAction[] = [
    { deviceId: 'fan', power: true, value: 2 },
    { deviceId: 'curtain', power: true, value: 70 }
  ];

  const rules: Rule[] = [
    {
      id: 'rule-hot',
      name: '高温守护',
      enabled: true,
      priority: PRIORITY_HIGH,
      logic: RuleLogic.All,
      conditions: hotConditions,
      actions: hotActions,
      cooldownMin: 15,
      timeEnabled: false,
      timeFrom: 0,
      timeTo: 0,
      lastFiredAt: -1,
      createdAt: 100
    },
    {
      id: 'rule-dry',
      name: '干燥预警',
      enabled: true,
      priority: PRIORITY_NORMAL,
      logic: RuleLogic.All,
      conditions: dryConditions,
      actions: dryActions,
      cooldownMin: 20,
      timeEnabled: false,
      timeFrom: 0,
      timeTo: 0,
      lastFiredAt: -1,
      createdAt: 110
    },
    {
      id: 'rule-away',
      name: '离寝节能',
      enabled: true,
      priority: PRIORITY_HIGH,
      logic: RuleLogic.All,
      conditions: awayConditions,
      actions: awayActions,
      cooldownMin: 30,
      timeEnabled: false,
      timeFrom: 0,
      timeTo: 0,
      lastFiredAt: -1,
      createdAt: 120
    },
    {
      id: 'rule-sleep',
      name: '夜间安睡',
      enabled: true,
      priority: PRIORITY_NORMAL,
      logic: RuleLogic.All,
      conditions: sleepConditions,
      actions: sleepActions,
      cooldownMin: 60,
      timeEnabled: true,
      timeFrom: 23 * 60,
      timeTo: 7 * 60,
      lastFiredAt: -1,
      createdAt: 130
    },
    {
      id: 'rule-return-light',
      name: '回寝补光',
      enabled: true,
      priority: PRIORITY_LOW,
      logic: RuleLogic.All,
      conditions: returnConditions,
      actions: returnActions,
      cooldownMin: 10,
      timeEnabled: true,
      timeFrom: 18 * 60,
      timeTo: 23 * 60,
      lastFiredAt: 18 * 60 + 40,
      createdAt: 140
    },
    {
      id: 'rule-stuffy',
      name: '闷室清风',
      enabled: true,
      priority: PRIORITY_LOW,
      logic: RuleLogic.All,
      conditions: stuffyConditions,
      actions: stuffyActions,
      cooldownMin: 20,
      timeEnabled: false,
      timeFrom: 0,
      timeTo: 0,
      lastFiredAt: -1,
      createdAt: 150
    }
  ];

  const logs: LogEntry[] = [
    {
      id: 'seed-ready',
      at: 20 * 60 + 38,
      category: LogCategory.System,
      title: '栖光已就绪',
      detail: '6 条自动化规则在线，数据保存在本地',
      success: true,
      ruleId: ''
    },
    {
      id: 'seed-return',
      at: 18 * 60 + 40,
      category: LogCategory.Rule,
      title: '回寝补光',
      detail: '寝室灯光 → 80%（照度低于 180 lx）',
      success: true,
      ruleId: 'rule-return-light'
    },
    {
      id: 'seed-focus',
      at: 18 * 60 + 25,
      category: LogCategory.Scene,
      title: '专注模式',
      detail: '灯光 80% · 空调 25℃ · 窗帘 45%',
      success: true,
      ruleId: ''
    }
  ];

  return {
    version: STATE_VERSION,
    dayIndex: 0,
    minuteOfDay: now,
    sensors: sensors,
    devices: devices,
    rules: rules,
    logs: logs,
    weeklyKwh: [1.8, 2.3, 1.7, 2.6, 2.1, 2.4, 1.36],
    autoActionsToday: 7,
    manualActionsToday: 2,
    scenesAppliedToday: 1,
    lastSceneId: 'focus'
  };
}
