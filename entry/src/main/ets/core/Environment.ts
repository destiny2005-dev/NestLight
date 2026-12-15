import {
  AcMode,
  ActuatorState,
  DeviceKind,
  MINUTES_PER_DAY,
  NestState,
  SensorState
} from '../model/Domain';
import { clamp } from '../common/Format';
import { cloneState } from './Cloning';

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function sensorValue(sensors: SensorState[], id: string, fallback: number): number {
  for (let index = 0; index < sensors.length; index += 1) {
    if (sensors[index].id === id) {
      return sensors[index].value;
    }
  }
  return fallback;
}

function setSensor(sensors: SensorState[], id: string, value: number, now: number): void {
  for (let index = 0; index < sensors.length; index += 1) {
    if (sensors[index].id === id) {
      sensors[index].value = value;
      sensors[index].updatedAt = now;
      return;
    }
  }
}

function findDevice(devices: ActuatorState[], kind: DeviceKind): ActuatorState | null {
  for (let index = 0; index < devices.length; index += 1) {
    if (devices[index].kind === kind) {
      return devices[index];
    }
  }
  return null;
}

function estimateWatts(devices: ActuatorState[]): number {
  let watts = 0;
  for (let index = 0; index < devices.length; index += 1) {
    const device = devices[index];
    if (!device.power) {
      continue;
    }
    if (device.kind === DeviceKind.Light) {
      watts += 10 * device.level / 100;
    } else if (device.kind === DeviceKind.Ac) {
      if (device.acMode === AcMode.Cool) {
        watts += 900;
      } else if (device.acMode === AcMode.Heat) {
        watts += 1100;
      } else {
        watts += 55;
      }
    } else if (device.kind === DeviceKind.Humidifier) {
      watts += 25 * device.level / 3;
    } else if (device.kind === DeviceKind.Fan) {
      watts += 45 * device.level / 3;
    }
  }
  return watts;
}

/**
 * Advances the simulated indoor environment. This function is deliberately
 * independent from rule execution: callers run the rule engine afterwards so
 * that a tick can produce automation effects and audit logs.
 */
export function advanceEnvironment(state: NestState, minutes: number): NestState {
  const next = cloneState(state);
  if (!Number.isFinite(minutes) || minutes <= 0) {
    return next;
  }
  const steps = Math.min(MINUTES_PER_DAY, Math.floor(minutes));
  const twoPi = Math.PI * 2;
  for (let step = 0; step < steps; step += 1) {
    next.minuteOfDay += 1;
    if (next.minuteOfDay >= MINUTES_PER_DAY) {
      next.minuteOfDay = 0;
      next.dayIndex += 1;
      if (next.weeklyKwh.length === 7) {
        next.weeklyKwh.shift();
        next.weeklyKwh.push(0);
      }
      next.autoActionsToday = 0;
      next.manualActionsToday = 0;
      next.scenesAppliedToday = 0;
    }
    const now = next.dayIndex * MINUTES_PER_DAY + next.minuteOfDay;
    const light = findDevice(next.devices, DeviceKind.Light);
    const ac = findDevice(next.devices, DeviceKind.Ac);
    const curtain = findDevice(next.devices, DeviceKind.Curtain);
    const humidifier = findDevice(next.devices, DeviceKind.Humidifier);
    const fan = findDevice(next.devices, DeviceKind.Fan);
    const presence = sensorValue(next.sensors, 'presence', 0) >= 0.5;

    // 1. Energy accounting for the minute that just elapsed.
    if (next.weeklyKwh.length === 7) {
      next.weeklyKwh[6] += estimateWatts(next.devices) / 60000;
    }

    // 2. Temperature: a simple first-order thermal model.
    const outdoor = 24.5 + 5.5 * Math.cos((next.minuteOfDay - 840) * twoPi / MINUTES_PER_DAY);
    const temperature = sensorValue(next.sensors, 'temperature', 25);
    let nextTemperature = temperature;
    if (ac !== null && ac.power) {
      if (ac.acMode === AcMode.Cool && temperature > ac.targetTemp) {
        nextTemperature += (ac.targetTemp - temperature) * 0.025;
      } else if (ac.acMode === AcMode.Heat && temperature < ac.targetTemp) {
        nextTemperature += (ac.targetTemp - temperature) * 0.03;
      } else {
        nextTemperature += (outdoor - temperature) * 0.004;
      }
    } else {
      nextTemperature += (outdoor - temperature) * 0.006;
    }
    if (presence) {
      nextTemperature += 0.002;
    }
    nextTemperature = round1(clamp(nextTemperature, 10, 40));
    setSensor(next.sensors, 'temperature', nextTemperature, now);

    // 3. Humidity: natural drift plus humidifier contribution.
    const humidity = sensorValue(next.sensors, 'humidity', 48);
    let nextHumidity = humidity;
    const humidityTarget = presence ? 52 : 46;
    nextHumidity += (humidityTarget - humidity) * 0.01;
    if (humidifier !== null && humidifier.power) {
      nextHumidity += 0.12 * humidifier.level;
    }
    if (ac !== null && ac.power && ac.acMode === AcMode.Cool) {
      nextHumidity -= 0.05;
    }
    nextHumidity = round1(clamp(nextHumidity, 20, 90));
    setSensor(next.sensors, 'humidity', nextHumidity, now);

    // 4. Illuminance: daylight through the curtain plus artificial light.
    let daylight = 0;
    if (next.minuteOfDay >= 360 && next.minuteOfDay <= 1080) {
      const daylightProgress = (next.minuteOfDay - 360) / 720;
      daylight = Math.max(0, Math.sin(daylightProgress * Math.PI)) * 700;
    }
    let opening = 0;
    if (curtain !== null && curtain.power) {
      opening = clamp(curtain.level / 100, 0, 1);
    }
    let nextLux = daylight * (0.15 + 0.85 * opening) + 30;
    if (light !== null && light.power) {
      nextLux += light.level * 2.8;
    }
    nextLux = Math.round(clamp(nextLux, 0, 1000));
    setSensor(next.sensors, 'illuminance', nextLux, now);

    // 5. CO2: breathing, ventilation and the circulation fan.
    const co2 = sensorValue(next.sensors, 'co2', 700);
    let co2Target = presence ? 1150 : 450;
    if (fan !== null && fan.power) {
      co2Target -= 200;
    }
    if (curtain !== null && curtain.power && curtain.level > 60) {
      co2Target -= 80;
    }
    let nextCo2 = co2 + (co2Target - co2) * 0.02;
    nextCo2 = clamp(nextCo2, 400, 2000);
    setSensor(next.sensors, 'co2', Math.round(nextCo2), now);
  }
  return next;
}
