export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function formatClock(totalMinutes: number): string {
  const normalized = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const hour = Math.floor(normalized / 60);
  const minute = normalized % 60;
  return `${hour < 10 ? '0' : ''}${hour}:${minute < 10 ? '0' : ''}${minute}`;
}

export function formatTimeRange(from: number, to: number): string {
  return `${formatClock(from)} – ${formatClock(to)}`;
}

export function formatKwh(value: number): string {
  return value.toFixed(2);
}

export function formatOneDecimal(value: number): string {
  return value.toFixed(1);
}

export function formatWeekLabel(index: number): string {
  if (index === 6) {
    return '今天';
  }
  return `前${6 - index}`;
}

export function formatOverrideLeft(minutes: number): string {
  if (minutes <= 0) {
    return '自动控制';
  }
  return `手动接管中 · 还剩 ${minutes} 分钟`;
}

export function firstChar(text: string): string {
  if (!text) {
    return '·';
  }
  return text.substring(0, 1);
}
