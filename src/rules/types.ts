import type { LabAction } from '../ai/types';

export type RuleCategory =
  | 'PPE'
  | 'FUME_HOOD'
  | 'EXOTHERMIC'
  | 'PRESSURE'
  | 'CONTAMINATION'
  | 'EQUIPMENT'
  | 'REAGENT';

export interface RuleDefinition {
  id: string;
  category: RuleCategory;
  title: string;
  principle: string;
  lesson: string;
  remediation: string;
}

export interface Violation extends RuleDefinition {
  action: LabAction;
  detail: string;
}

export interface RuleEvaluation {
  ruleId: string;
  category: RuleCategory;
  title: string;
  status: 'pass' | 'fail';
  detail: string;
}

export interface ValidationResult {
  valid: boolean;
  status: 'VALID' | 'BLOCKED';
  violations: Violation[];
  evaluations: RuleEvaluation[];
  summary: string;
  primary: Violation | null;
}

export const CATEGORY_LABELS: Record<RuleCategory, string> = {
  PPE: 'Personal protection',
  FUME_HOOD: 'Ventilation',
  EXOTHERMIC: 'Exothermic reactivity',
  PRESSURE: 'Pressure hazard',
  CONTAMINATION: 'Cross-contamination',
  EQUIPMENT: 'Equipment control',
  REAGENT: 'Reagent control',
};
