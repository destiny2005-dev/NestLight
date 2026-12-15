import { AcMode, CompareOp, DeviceKind, RuleLogic } from './Domain';

export function sensorLabel(id: string): string {
  switch (id) {
    case 'temperature':
      return '温度';
    case 'humidity':
      return '湿度';
    case 'illuminance':
      return '照度';
    case 'co2':
      return 'CO₂';
    case 'presence':
      return '在寝';
    default:
      return id;
  }
}

export function sensorGlyph(id: string): string {
  switch (id) {
    case 'temperature':
      return '温';
    case 'humidity':
      return '湿';
    case 'illuminance':
      return '光';
    case 'co2':
      return '气';
    case 'presence':
      return '人';
    default:
      return '·';
  }
}

export function sensorAccent(id: string): string {
  switch (id) {
    case 'temperature':
      return '#E07A5F';
    case 'humidity':
      return '#5C9E98';
    case 'illuminance':
      return '#D9A441';
    case 'co2':
      return '#81937F';
    case 'presence':
      return '#B2766B';
    default:
      return '#8A968E';
  }
}

export function sensorUnit(id: string): string {
  switch (id) {
    case 'temperature':
      return '℃';
    case 'humidity':
      return '%';
    case 'illuminance':
      return 'lx';
    case 'co2':
      return 'ppm';
    case 'presence':
      return '';
    default:
      return '';
  }
}

export function sensorMin(id: string): number {
  switch (id) {
    case 'temperature':
      return 10;
    case 'humidity':
      return 20;
    case 'illuminance':
      return 0;
    case 'co2':
      return 400;
    case 'presence':
      return 0;
    default:
      return 0;
  }
}

export function sensorMax(id: string): number {
  switch (id) {
    case 'temperature':
      return 40;
    case 'humidity':
      return 90;
    case 'illuminance':
      return 1000;
    case 'co2':
      return 2000;
    case 'presence':
      return 1;
    default:
      return 100;
  }
}

export function sensorStep(id: string): number {
  switch (id) {
    case 'temperature':
      return 0.5;
    case 'humidity':
      return 1;
    case 'illuminance':
      return 10;
    case 'co2':
      return 50;
    default:
      return 1;
  }
}

export function sensorDefaultOperator(id: string): CompareOp {
  switch (id) {
    case 'temperature':
      return CompareOp.Gt;
    case 'humidity':
      return CompareOp.Lt;
    case 'illuminance':
      return CompareOp.Lt;
    case 'co2':
      return CompareOp.Gt;
    default:
      return CompareOp.Eq;
  }
}

export function sensorDefaultThreshold(id: string): number {
  switch (id) {
    case 'temperature':
      return 28;
    case 'humidity':
      return 40;
    case 'illuminance':
      return 180;
    case 'co2':
      return 1000;
    case 'presence':
      return 1;
    default:
      return 0;
  }
}

export function sensorExists(id: string): boolean {
  return id === 'temperature' || id === 'humidity' || id === 'illuminance'
    || id === 'co2' || id === 'presence';
}

export function sensorStatus(id: string, value: number): string {
  if (id === 'temperature') {
    if (value < 20) {
      return '偏凉';
    }
    if (value > 27) {
      return '偏暖';
    }
    return '舒适';
  }
  if (id === 'humidity') {
    if (value < 40) {
      return '偏干';
    }
    if (value > 65) {
      return '偏潮';
    }
    return '舒适';
  }
  if (id === 'illuminance') {
    if (value < 180) {
      return '偏暗';
    }
    if (value > 650) {
      return '偏亮';
    }
    return '适宜';
  }
  if (id === 'co2') {
    if (value <= 1000) {
      return '清新';
    }
    if (value <= 1400) {
      return '略高';
    }
    return '偏高';
  }
  if (id === 'presence') {
    return value >= 0.5 ? '在寝' : '离寝';
  }
  return '';
}

export function sensorValueText(id: string, value: number): string {
  if (id === 'temperature') {
    return `${value.toFixed(1)}℃`;
  }
  if (id === 'humidity') {
    return `${Math.round(value)}%`;
  }
  if (id === 'illuminance') {
    return `${Math.round(value)} lx`;
  }
  if (id === 'co2') {
    return `${Math.round(value)} ppm`;
  }
  if (id === 'presence') {
    return value >= 0.5 ? '有人' : '无人';
  }
  return `${value}`;
}

export function sensorThresholdText(id: string, value: number): string {
  if (id === 'presence') {
    return value >= 0.5 ? '有人' : '无人';
  }
  return sensorValueText(id, value);
}

export function sensorRangeRatio(id: string, value: number): number {
  const min = sensorMin(id);
  const max = sensorMax(id);
  if (max <= min) {
    return 0;
  }
  const ratio = (value - min) / (max - min);
  return Math.max(0.02, Math.min(1, ratio));
}

export function deviceLabel(kind: DeviceKind): string {
  switch (kind) {
    case DeviceKind.Light:
      return '寝室灯光';
    case DeviceKind.Ac:
      return '空调';
    case DeviceKind.Curtain:
      return '窗帘';
    case DeviceKind.Humidifier:
      return '加湿器';
    case DeviceKind.Fan:
      return '循环扇';
    default:
      return '设备';
  }
}

export function deviceGlyph(kind: DeviceKind): string {
  switch (kind) {
    case DeviceKind.Light:
      return '光';
    case DeviceKind.Ac:
      return '冷';
    case DeviceKind.Curtain:
      return '帘';
    case DeviceKind.Humidifier:
      return '湿';
    case DeviceKind.Fan:
      return '风';
    default:
      return '·';
  }
}

export function deviceRoom(kind: DeviceKind): string {
  switch (kind) {
    case DeviceKind.Light:
      return '书桌 · 顶灯';
    case DeviceKind.Ac:
      return '床头 · 制冷';
    case DeviceKind.Curtain:
      return '窗边 · 电动帘';
    case DeviceKind.Humidifier:
      return '书桌 · 加湿';
    case DeviceKind.Fan:
      return '床尾 · 循环风';
    default:
      return '';
  }
}

export function deviceAccent(kind: DeviceKind): string {
  switch (kind) {
    case DeviceKind.Light:
      return '#DFAE45';
    case DeviceKind.Ac:
      return '#6E9EBB';
    case DeviceKind.Curtain:
      return '#B18C7F';
    case DeviceKind.Humidifier:
      return '#62A99F';
    case DeviceKind.Fan:
      return '#7F9C8D';
    default:
      return '#8A968E';
  }
}

export function deviceKindFromId(id: string): DeviceKind {
  switch (id) {
    case 'light':
      return DeviceKind.Light;
    case 'ac':
      return DeviceKind.Ac;
    case 'curtain':
      return DeviceKind.Curtain;
    case 'humidifier':
      return DeviceKind.Humidifier;
    case 'fan':
      return DeviceKind.Fan;
    default:
      return DeviceKind.Light;
  }
}

export function deviceExists(id: string): boolean {
  return id === 'light' || id === 'ac' || id === 'curtain' || id === 'humidifier' || id === 'fan';
}

export function deviceValueMin(kind: DeviceKind): number {
  switch (kind) {
    case DeviceKind.Light:
      return 10;
    case DeviceKind.Ac:
      return 16;
    case DeviceKind.Curtain:
      return 1;
    case DeviceKind.Humidifier:
      return 1;
    case DeviceKind.Fan:
      return 1;
    default:
      return 1;
  }
}

export function deviceValueMax(kind: DeviceKind): number {
  switch (kind) {
    case DeviceKind.Light:
      return 100;
    case DeviceKind.Ac:
      return 30;
    case DeviceKind.Curtain:
      return 100;
    case DeviceKind.Humidifier:
      return 3;
    case DeviceKind.Fan:
      return 3;
    default:
      return 100;
  }
}

export function deviceValueStep(kind: DeviceKind): number {
  switch (kind) {
    case DeviceKind.Light:
      return 1;
    case DeviceKind.Ac:
      return 1;
    case DeviceKind.Curtain:
      return 1;
    case DeviceKind.Humidifier:
      return 1;
    case DeviceKind.Fan:
      return 1;
    default:
      return 1;
  }
}

export function deviceDefaultValue(kind: DeviceKind): number {
  switch (kind) {
    case DeviceKind.Light:
      return 80;
    case DeviceKind.Ac:
      return 25;
    case DeviceKind.Curtain:
      return 70;
    case DeviceKind.Humidifier:
      return 2;
    case DeviceKind.Fan:
      return 2;
    default:
      return 1;
  }
}

export function deviceValueText(kind: DeviceKind, value: number): string {
  switch (kind) {
    case DeviceKind.Light:
      return `${Math.round(value)}%`;
    case DeviceKind.Ac:
      return `${Math.round(value)}℃`;
    case DeviceKind.Curtain:
      return `${Math.round(value)}%`;
    case DeviceKind.Humidifier:
      return `${Math.round(value)} 档`;
    case DeviceKind.Fan:
      return `${Math.round(value)} 档`;
    default:
      return `${value}`;
  }
}

export function deviceValueCaption(kind: DeviceKind): string {
  switch (kind) {
    case DeviceKind.Light:
      return '亮度';
    case DeviceKind.Ac:
      return '目标温度';
    case DeviceKind.Curtain:
      return '开合度';
    case DeviceKind.Humidifier:
      return '雾量';
    case DeviceKind.Fan:
      return '风速';
    default:
      return '设定';
  }
}

export function deviceStateText(device: ActuatorStateLike): string {
  const kind = device.kind;
  if (!device.power) {
    return '已关闭';
  }
  if (kind === DeviceKind.Light) {
    return `已开启 · ${Math.round(device.level)}%`;
  }
  if (kind === DeviceKind.Ac) {
    return `${acModeLabel(device.acMode)} ${Math.round(device.targetTemp)}℃`;
  }
  if (kind === DeviceKind.Curtain) {
    return `已开启 · ${Math.round(device.level)}%`;
  }
  if (kind === DeviceKind.Humidifier) {
    return `运行中 · ${Math.round(device.level)} 档`;
  }
  if (kind === DeviceKind.Fan) {
    return `运行中 · ${Math.round(device.level)} 档`;
  }
  return '运行中';
}

/**
 * Structural subset used by the formatting helpers. Keeping it local avoids a
 * circular import between the model catalog and the domain model.
 */
export interface ActuatorStateLike {
  kind: DeviceKind;
  power: boolean;
  level: number;
  targetTemp: number;
  acMode: AcMode;
}

export function acModeLabel(mode: AcMode): string {
  switch (mode) {
    case AcMode.Cool:
      return '制冷';
    case AcMode.Heat:
      return '制热';
    case AcMode.Fan:
      return '送风';
    default:
      return '制冷';
  }
}

export function acModeOptions(): AcMode[] {
  return [AcMode.Cool, AcMode.Heat, AcMode.Fan];
}

export function operatorSymbol(op: CompareOp): string {
  switch (op) {
    case CompareOp.Gt:
      return '>';
    case CompareOp.Gte:
      return '≥';
    case CompareOp.Lt:
      return '<';
    case CompareOp.Lte:
      return '≤';
    case CompareOp.Eq:
      return '=';
    case CompareOp.Ne:
      return '≠';
    default:
      return '?';
  }
}

export function operatorOptions(sensorId: string): CompareOp[] {
  if (sensorId === 'presence') {
    return [CompareOp.Eq, CompareOp.Ne];
  }
  return [CompareOp.Gt, CompareOp.Gte, CompareOp.Lt, CompareOp.Lte, CompareOp.Eq, CompareOp.Ne];
}

export function priorityLabel(priority: number): string {
  if (priority >= 3) {
    return '高';
  }
  if (priority === 2) {
    return '中';
  }
  return '低';
}

export function priorityName(priority: number): string {
  if (priority >= 3) {
    return '高优先级';
  }
  if (priority === 2) {
    return '中优先级';
  }
  return '低优先级';
}

export function priorityColor(priority: number): string {
  if (priority >= 3) {
    return '#D66A4E';
  }
  if (priority === 2) {
    return '#C99A45';
  }
  return '#8E9C90';
}

export function logicLabel(logic: RuleLogic): string {
  return logic === RuleLogic.Any ? '满足任一' : '满足全部';
}

export function colorTempLabel(value: number): string {
  if (value <= 3300) {
    return '暖光';
  }
  if (value <= 4800) {
    return '自然光';
  }
  return '冷白光';
}
