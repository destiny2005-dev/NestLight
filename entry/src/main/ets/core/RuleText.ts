import { Rule, RuleAction, RuleCondition, RuleLogic } from '../model/Domain';
import {
  deviceKindFromId,
  deviceLabel,
  deviceValueText,
  logicLabel,
  operatorSymbol,
  sensorLabel,
  sensorThresholdText
} from '../model/Catalog';
import { formatTimeRange } from '../common/Format';

export function conditionText(condition: RuleCondition): string {
  return `${sensorLabel(condition.sensorId)} ${operatorSymbol(condition.operator)} ${sensorThresholdText(condition.sensorId, condition.threshold)}`;
}

export function conditionJoin(rule: Rule): string {
  return rule.logic === RuleLogic.Any ? ' 或 ' : ' 且 ';
}

export function ruleConditionSummary(rule: Rule): string {
  if (rule.conditions.length === 0) {
    return '尚未设置触发条件';
  }
  const parts: string[] = [];
  rule.conditions.forEach((condition: RuleCondition) => {
    parts.push(conditionText(condition));
  });
  return parts.join(conditionJoin(rule));
}

export function actionText(action: RuleAction): string {
  const kind = deviceKindFromId(action.deviceId);
  const tail = action.power ? deviceValueText(kind, action.value) : '关闭';
  return `${deviceLabel(kind)} → ${tail}`;
}

export function ruleActionSummary(rule: Rule, maxCount: number): string {
  if (rule.actions.length === 0) {
    return '尚未设置执行动作';
  }
  const parts: string[] = [];
  const limit = Math.min(maxCount, rule.actions.length);
  for (let index = 0; index < limit; index += 1) {
    parts.push(actionText(rule.actions[index]));
  }
  const summary = parts.join(' · ');
  if (rule.actions.length > limit) {
    return `${summary} 等 ${rule.actions.length} 项`;
  }
  return summary;
}

export function timeScopeText(rule: Rule): string {
  if (!rule.timeEnabled) {
    return '全天生效';
  }
  return formatTimeRange(rule.timeFrom, rule.timeTo);
}

export function ruleMetaText(rule: Rule): string {
  return `${logicLabel(rule.logic)} · 冷却 ${rule.cooldownMin} 分钟 · ${timeScopeText(rule)}`;
}
