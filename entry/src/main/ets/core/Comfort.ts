import { DeviceKind, NestState, SensorState } from '../model/Domain';
import { sensorValueText } from '../model/Catalog';

function valueOf(sensors: SensorState[], id: string, fallback: number): number {
  for (let index = 0; index < sensors.length; index += 1) {
    if (sensors[index].id === id) {
      return sensors[index].value;
    }
  }
  return fallback;
}

export function computeComfort(sensors: SensorState[]): number {
  const temperature = valueOf(sensors, 'temperature', 25);
  const humidity = valueOf(sensors, 'humidity', 50);
  const illuminance = valueOf(sensors, 'illuminance', 300);
  const co2 = valueOf(sensors, 'co2', 600);
  let temperatureScore = 40;
  if (temperature < 22) {
    temperatureScore = Math.max(0, 40 - (22 - temperature) * 7);
  } else if (temperature > 27) {
    temperatureScore = Math.max(0, 40 - (temperature - 27) * 7);
  }
  let humidityScore = 25;
  if (humidity < 40) {
    humidityScore = Math.max(0, 25 - (40 - humidity) * 1.2);
  } else if (humidity > 65) {
    humidityScore = Math.max(0, 25 - (humidity - 65) * 1.2);
  }
  let lightScore = 15;
  if (illuminance < 180) {
    lightScore = Math.max(0, 15 - (180 - illuminance) / 25);
  } else if (illuminance > 600) {
    lightScore = Math.max(0, 15 - (illuminance - 600) / 25);
  }
  let airScore = 20;
  if (co2 > 800) {
    airScore = Math.max(0, 20 - (co2 - 800) / 40);
  }
  return Math.round(Math.max(0, Math.min(100, temperatureScore + humidityScore + lightScore + airScore)));
}

export function comfortLabel(score: number): string {
  if (score >= 90) {
    return '非常舒适';
  }
  if (score >= 80) {
    return '舒适';
  }
  if (score >= 65) {
    return '一般';
  }
  return '需要调节';
}

export function comfortAdvice(state: NestState): string[] {
  const advice: string[] = [];
  const temperature = valueOf(state.sensors, 'temperature', 25);
  const humidity = valueOf(state.sensors, 'humidity', 50);
  const co2 = valueOf(state.sensors, 'co2', 600);
  const presence = valueOf(state.sensors, 'presence', 1);
  let enabledRules = 0;
  for (let index = 0; index < state.rules.length; index += 1) {
    if (state.rules[index].enabled) {
      enabledRules += 1;
    }
  }
  if (enabledRules === 0) {
    advice.push('所有自动化规则都已停用，打开“规则”即可让空间重新自己运转。');
  }
  if (presence < 0.5) {
    let running = 0;
    for (let index = 0; index < state.devices.length; index += 1) {
      if (state.devices[index].power) {
        running += 1;
      }
    }
    if (running > 0) {
      advice.push(`已离寝，仍有 ${running} 台设备在运行，可切换“离寝”场景一键节能。`);
    }
  }
  if (co2 > 1000) {
    advice.push(`CO₂ 已达 ${sensorValueText('co2', co2)}，建议开启循环扇或通风。`);
  }
  if (humidity < 40) {
    advice.push('空气偏干，把加湿器设为 2 档会更舒服。');
  }
  if (temperature > 27) {
    let acOn = false;
    for (let index = 0; index < state.devices.length; index += 1) {
      if (state.devices[index].kind === DeviceKind.Ac && state.devices[index].power) {
        acOn = true;
      }
    }
    if (!acOn) {
      advice.push('室温偏高，可开启空调 25℃ 并保持窗帘半开。');
    }
  }
  for (let index = 0; index < state.devices.length; index += 1) {
    const device = state.devices[index];
    if (device.kind === DeviceKind.Ac && device.power && device.targetTemp < 23) {
      advice.push('空调设定偏低，调到 25–26℃ 会更节能。');
      break;
    }
  }
  if (advice.length === 0) {
    advice.push('空气、光线和温度都很舒服，保持现在的节奏。');
  }
  return advice.slice(0, 3);
}
