import { isReagentId } from '../chemistry/reagents';
import { RULEBOOK } from '../rules/rulebook';
import {
  ACTION_TARGET_HINTS,
  LAB_ACTIONS,
  isLabAction,
  type DecisionContext,
  type Intent,
  type PpeTarget,
} from './types';

export interface ChatMessage {
  role: 'system' | 'user';
  content: string;
}

export const SYSTEM_PROMPT = [
  'You are Pip, a miniature robot lab assistant in a stylized teaching laboratory.',
  'You choose exactly ONE next lab action at a time. A deterministic rule engine — not you — decides whether the action is safe.',
  'Never choose an unsafe action on purpose. If a previous action was blocked, read the LESSON and correct your technique.',
  'Be concise, calm, and curious. Put a short internal reasoning line in "thought" (max 2 sentences).',
  '',
  'OUTPUT FORMAT — return ONLY one valid JSON object, no markdown fences, no commentary:',
  '{',
  '  "thought": "short reasoning",',
  '  "action": "ONE_OF_THE_ACTIONS",',
  '  "target": "identifier",',
  '  "amount_ml": 0,',
  '  "reagent": "optional reagent id",',
  '  "vessel": "optional vessel id",',
  '  "level": 0,',
  '  "ppe": "optional goggles | gloves | both"',
  '}',
  '',
  `ACTIONS: ${LAB_ACTIONS.join(' | ')}`,
  'TARGET SEMANTICS:',
  ...LAB_ACTIONS.map((action) => `- ${action}: ${ACTION_TARGET_HINTS[action]}`),
  '',
  'SAFETY RULES (all deterministic and enforced):',
  ...RULEBOOK.map((rule) => `- [${rule.id}] ${rule.title}. ${rule.principle}`),
  '',
  'GUIDELINES:',
  '- Advance the active goal with one concrete action per turn.',
  '- Prefer exact stoichiometric amounts when the goal is an equivalence point; the vessel state includes millimoles.',
  '- For a concentrated or fuming reagent, first move to the fume hood, switch the fan ON, and place the receiving vessel in the hood.',
  '- Always wear goggles and gloves when handling concentrated or corrosive reagents.',
  '- Never add water to concentrated acid. Add acid slowly to water instead.',
  '- Never heat a sealed vessel. Never pipette from a stock bottle. Use a transfer beaker.',
  '- If the burette is empty, do not attempt a delivery.',
  '- Return only JSON. "amount_ml" must be a number; it is grams for solid reagents.',
].join('\n');

export function serializeContext(context: DecisionContext): string {
  return JSON.stringify(context, null, 2);
}

export function buildMessages(context: DecisionContext): ChatMessage[] {
  return [
    { role: 'system', content: SYSTEM_PROMPT },
    {
      role: 'user',
      content: [
        'Here is the current lab snapshot, including the notebook memory and any safety lessons.',
        serializeContext(context),
        context.retry
          ? `RETRY ${context.retry.attempt}/2: Your previous action was blocked by ${context.retry.blockedRule}. Lesson: ${context.retry.lesson} Choose a corrected, safe action now.`
          : 'Choose the single next action that best advances the goal while obeying every rule.',
        'Return ONLY the JSON object.',
      ].join('\n\n'),
    },
  ];
}

function extractJsonObject(content: string): string {
  const trimmed = content.trim();
  const withoutFences = trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  const start = withoutFences.indexOf('{');
  const end = withoutFences.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) {
    throw new Error('The decision did not contain a JSON object.');
  }
  return withoutFences.slice(start, end + 1);
}

export function parseDecisionContent(content: string): Intent {
  const json = extractJsonObject(content);
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch (error) {
    throw new Error(`The decision JSON could not be parsed: ${(error as Error).message}`);
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('The decision JSON must be an object.');
  }
  const record = parsed as Record<string, unknown>;
  const action = record.action;
  if (!isLabAction(action)) {
    throw new Error(`The decision action “${String(action)}” is not recognised.`);
  }
  const target = typeof record.target === 'string' ? record.target.trim() : '';
  if (!target) {
    throw new Error('The decision must include a non-empty target.');
  }
  const rawAmount = typeof record.amount_ml === 'number'
    ? record.amount_ml
    : typeof record.amount_ml === 'string'
      ? Number(record.amount_ml)
      : 0;
  const amount = Number.isFinite(rawAmount) ? Math.max(0, rawAmount) : 0;
  const reagent = isReagentId(record.reagent) ? record.reagent : undefined;
  const vessel = typeof record.vessel === 'string' && record.vessel.trim() ? record.vessel.trim() : undefined;
  const levelValue = typeof record.level === 'number'
    ? record.level
    : typeof record.level === 'string'
      ? Number(record.level)
      : undefined;
  const level = Number.isFinite(levelValue) ? Math.max(0, Math.min(3, levelValue as number)) : undefined;
  const ppeValue = typeof record.ppe === 'string' ? record.ppe.toLowerCase() : undefined;
  const ppe = (ppeValue === 'goggles' || ppeValue === 'gloves' || ppeValue === 'both')
    ? ppeValue as PpeTarget
    : undefined;

  return {
    thought: typeof record.thought === 'string' ? record.thought.trim() : '',
    action,
    target,
    amount_ml: amount,
    ...(reagent ? { reagent } : {}),
    ...(vessel ? { vessel } : {}),
    ...(level !== undefined ? { level } : {}),
    ...(ppe ? { ppe } : {}),
  };
}

export function describeIntent(intent: Intent): string {
  switch (intent.action) {
    case 'EQUIP_PPE':
      return `Equip ${intent.ppe ?? intent.target}`;
    case 'MOVE_TO':
      return `Move to ${intent.target.replace('_', ' ')}`;
    case 'POUR_REAGENT':
      return `Pour ${intent.amount_ml} mL ${intent.reagent ?? intent.target} into ${intent.vessel ?? 'the active vessel'}`;
    case 'TITRATE_DROP':
      return `Deliver ${intent.amount_ml} mL from the burette into ${intent.target}`;
    case 'TOGGLE_FUME_HOOD':
      return `Turn the fume hood ${intent.target}`;
    case 'HEAT_VESSEL':
      return `Set ${intent.target} heat to level ${intent.level ?? intent.amount_ml}`;
    case 'STIR':
      return `${intent.amount_ml === 0 ? 'Stop' : 'Start'} stirring ${intent.target}`;
    default:
      return intent.action;
  }
}
