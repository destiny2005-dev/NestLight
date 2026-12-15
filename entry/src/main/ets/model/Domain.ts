export const STATE_VERSION = 1;
export const MAX_RULE_CONDITIONS = 3;
export const MAX_RULE_ACTIONS = 4;
export const MANUAL_OVERRIDE_MINUTES = 30;
export const SCENE_OVERRIDE_MINUTES = 12;
export const SIMULATION_STEP_MINUTES = 5;
export const SIMULATION_INTERVAL_MS = 1600;
export const MAX_LOG_COUNT = 60;
export const MINUTES_PER_DAY = 1440;

export const PRIORITY_LOW = 1;
export const PRIORITY_NORMAL = 2;
export const PRIORITY_HIGH = 3;

export enum CompareOp {
  Gt = 'gt',
  Gte = 'gte',
  Lt = 'lt',
  Lte = 'lte',
  Eq = 'eq',
  Ne = 'ne'
}

export enum AcMode {
  Cool = 'cool',
  Heat = 'heat',
  Fan = 'fan'
}

export enum DeviceKind {
  Light = 'light',
  Ac = 'ac',
  Curtain = 'curtain',
  Humidifier = 'humidifier',
  Fan = 'fan'
}

export enum RuleLogic {
  All = 'all',
  Any = 'any'
}

export enum ControlSource {
  Initial = 'initial',
  Manual = 'manual',
  Auto = 'auto',
  Scene = 'scene'
}

export enum LogCategory {
  Rule = 'rule',
  Manual = 'manual',
  Scene = 'scene',
  Mock = 'mock',
  System = 'system'
}

export interface SensorState {
  id: string;
  value: number;
  updatedAt: number;
}

export interface ActuatorState {
  id: string;
  kind: DeviceKind;
  online: boolean;
  power: boolean;
  /** Brightness (0-100), curtain opening (0-100), humidifier/fan level (1-3). */
  level: number;
  /** Air-conditioner target temperature. */
  targetTemp: number;
  /** Light colour temperature in kelvin. */
  colorTemp: number;
  acMode: AcMode;
  source: ControlSource;
  /** Absolute simulated minute at which the manual/scene takeover ends. 0 means none. */
  overrideUntil: number;
  updatedAt: number;
}

export interface RuleCondition {
  sensorId: string;
  operator: CompareOp;
  threshold: number;
}

export interface RuleAction {
  deviceId: string;
  power: boolean;
  value: number;
}

export interface Rule {
  id: string;
  name: string;
  enabled: boolean;
  priority: number;
  logic: RuleLogic;
  conditions: RuleCondition[];
  actions: RuleAction[];
  cooldownMin: number;
  timeEnabled: boolean;
  timeFrom: number;
  timeTo: number;
  lastFiredAt: number;
  createdAt: number;
}

export interface LogEntry {
  id: string;
  at: number;
  category: LogCategory;
  title: string;
  detail: string;
  success: boolean;
  ruleId: string;
}

export interface NestState {
  version: number;
  dayIndex: number;
  minuteOfDay: number;
  sensors: SensorState[];
  devices: ActuatorState[];
  rules: Rule[];
  logs: LogEntry[];
  weeklyKwh: number[];
  autoActionsToday: number;
  manualActionsToday: number;
  scenesAppliedToday: number;
  lastSceneId: string;
}

export interface RuleEditorParams {
  ruleId: string;
}

export interface DevicePatch {
  power?: boolean;
  level?: number;
  targetTemp?: number;
  colorTemp?: number;
  acMode?: AcMode;
}

export interface MockEnvironment {
  temperature: number;
  humidity: number;
  illuminance: number;
  co2: number;
  presence: boolean;
}

export interface EngineOutcome {
  state: NestState;
  firedRuleNames: string[];
  appliedActions: number;
}

export interface LoadOutcome {
  state: NestState;
  restored: boolean;
  message: string;
}

export interface SceneAction {
  deviceId: string;
  power: boolean;
  value: number;
  colorTemp: number;
}

export interface SceneSpec {
  id: string;
  name: string;
  subtitle: string;
  glyph: string;
  accent: string;
  ink: string;
  actions: SceneAction[];
}

export function absoluteMinute(state: NestState): number {
  return state.dayIndex * MINUTES_PER_DAY + state.minuteOfDay;
}
