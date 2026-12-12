import { predictedVolumeAfter } from '../chemistry/engine';
import { formatVolume } from '../chemistry/ph';
import { REAGENTS } from '../chemistry/reagents';
import type { LabState } from '../chemistry/types';
import type { Intent } from '../ai/types';
import { resolveIntent } from '../ai/resolveIntent';
import { RULES } from './rulebook';
import type {
  RuleCategory,
  RuleEvaluation,
  ValidationResult,
  Violation,
} from './types';

const EYE_PROTECTION_ACTIONS: Intent['action'][] = ['POUR_REAGENT', 'HEAT_VESSEL', 'TITRATE_DROP'];

export function validateIntent(lab: LabState, intent: Intent): ValidationResult {
  const resolved = resolveIntent(lab, intent);
  const evaluations: RuleEvaluation[] = [];
  const violations: Violation[] = [];
  const vessel = resolved.vessel;
  const reagent = resolved.reagentId ? REAGENTS[resolved.reagentId] : undefined;

  const record = (
    ruleId: string,
    applicable: boolean,
    pass: boolean,
    detail: string,
  ): void => {
    if (!applicable) return;
    const definition = RULES[ruleId];
    if (!definition) return;
    const evaluation: RuleEvaluation = {
      ruleId,
      category: definition.category,
      title: definition.title,
      status: pass ? 'pass' : 'fail',
      detail,
    };
    evaluations.push(evaluation);
    if (!pass) {
      violations.push({
        ...definition,
        action: intent.action,
        detail,
      });
    }
  };

  // Target validity.
  record(
    'ACTION-01',
    resolved.errors.length > 0,
    resolved.errors.length === 0,
    resolved.errors.join(' ') || 'A concrete vessel and reagent were resolved.',
  );

  record(
    'REAGENT-01',
    intent.action === 'POUR_REAGENT',
    Boolean(resolved.reagentId),
    resolved.reagentId
      ? `${REAGENTS[resolved.reagentId].name} is a labelled shelf reagent.`
      : 'No labelled reagent was named.',
  );

  // Exothermic water-into-concentrated-acid check.
  const acidStrength = vessel && vessel.volumeMl > 0 ? vessel.acidMmol / vessel.volumeMl : 0;
  const hasConcentratedAcid = Boolean(vessel && vessel.volumeMl > 0 && acidStrength >= 3);
  const isWaterPour = intent.action === 'POUR_REAGENT' && resolved.reagentId === 'water';
  record(
    'REACT-01',
    Boolean(isWaterPour && vessel && vessel.acidMmol > 0),
    !(isWaterPour && hasConcentratedAcid),
    hasConcentratedAcid
      ? `The vessel already holds ~${acidStrength.toFixed(0)} N acid. Water added directly would form a boiling interfacial layer and could eject acid.`
      : `Acid strength is ~${acidStrength.toFixed(2)} N; adding water is not the concentrated-acid hazard case.`,
  );

  // Sealed-vessel heating.
  record(
    'PRESSURE-01',
    intent.action === 'HEAT_VESSEL' && resolved.level > 0 && Boolean(vessel),
    !vessel?.sealed,
    vessel?.sealed
      ? `${vessel.name} is closed with a rubber stopper; heating would raise pressure with no vent.`
      : `${vessel?.name ?? 'Vessel'} is open and can vent.`,
  );

  // Fume hood containment for fuming / volatile reagents.
  const hoodRequired = Boolean(
    reagent && (reagent.volatile || reagent.fumeHoodRequired),
  );
  const vesselInsideHood = vessel?.location === 'hood';
  record(
    'HOOD-01',
    intent.action === 'POUR_REAGENT' && hoodRequired,
    Boolean(lab.pipStation === 'fume_hood' && lab.hoodFanOn && vesselInsideHood),
    [
      lab.pipStation !== 'fume_hood' ? 'Pip is not at the fume hood.' : null,
      !lab.hoodFanOn ? 'The fume hood fan is OFF.' : null,
      !vesselInsideHood ? 'The receiving vessel is outside the hood.' : null,
    ].filter(Boolean).join(' ') || 'Hood fan is ON, Pip is at the hood, and the vessel is inside it.',
  );

  // Pipetting from a stock bottle.
  record(
    'CONTAM-01',
    intent.action === 'TITRATE_DROP',
    !resolved.stockBottle,
    resolved.stockBottle
      ? 'The target is a stock reagent bottle. Residues on the pipette would contaminate the entire supply.'
      : 'The target is a working vessel, not a stock bottle.',
  );

  // Burette reserve.
  record(
    'BURETTE-01',
    intent.action === 'TITRATE_DROP' && !resolved.stockBottle,
    lab.burette.volumeMl > 0,
    lab.burette.volumeMl > 0
      ? `Burette reserve: ${formatVolume(lab.burette.volumeMl)} of ${lab.burette.label}.`
      : 'The burette is empty; air would enter the tip.',
  );

  // Empty-vessel heating.
  record(
    'EMPTY-01',
    intent.action === 'HEAT_VESSEL' && resolved.level > 0 && Boolean(vessel),
    Boolean(vessel && vessel.volumeMl > 0.5),
    vessel && vessel.volumeMl <= 0.5
      ? `${vessel.name} contains no liquid to buffer the burner.`
      : `${vessel?.name ?? 'Vessel'} contains liquid (${formatVolume(vessel?.volumeMl ?? 0)}).`,
  );

  // Additions to a sealed vessel.
  const additionToSealed = Boolean(
    (intent.action === 'POUR_REAGENT' || intent.action === 'TITRATE_DROP') && vessel?.sealed,
  );
  record(
    'SEALED-01',
    Boolean((intent.action === 'POUR_REAGENT' || intent.action === 'TITRATE_DROP') && vessel),
    !additionToSealed,
    additionToSealed
      ? `${vessel?.name} is sealed; displaced gas has nowhere to go.`
      : `${vessel?.name ?? 'Vessel'} is vented.`,
  );

  // Capacity / overflow.
  if (intent.action === 'POUR_REAGENT' && vessel && resolved.reagentId) {
    const predicted = predictedVolumeAfter(vessel, resolved.reagentId, resolved.amount);
    record(
      'CAPACITY-01',
      true,
      predicted <= vessel.capacityMl + 0.5,
      predicted > vessel.capacityMl + 0.5
        ? `Predicted volume ${formatVolume(predicted)} exceeds ${vessel.name}'s ${vessel.capacityMl} mL capacity.`
        : `Predicted volume ${formatVolume(predicted)} fits inside ${vessel.capacityMl} mL.`,
    );
  }

  // Eye protection.
  record(
    'PPE-01',
    EYE_PROTECTION_ACTIONS.includes(intent.action),
    lab.ppe.goggles,
    lab.ppe.goggles ? 'Splash goggles are on.' : 'Splash goggles are OFF.',
  );

  // Gloves for corrosives and concentrates.
  const gloveRequired = Boolean(
    intent.action === 'POUR_REAGENT'
      && reagent
      && (reagent.corrosive || reagent.concentrated || reagent.volatile || reagent.toxic),
  );
  record(
    'PPE-02',
    gloveRequired,
    lab.ppe.gloves,
    lab.ppe.gloves ? 'Nitrile gloves are on.' : 'Nitrile gloves are OFF.',
  );

  const valid = violations.length === 0;
  const primary = violations[0] ?? null;
  const summary = valid
    ? `SAFE / VALID · ${evaluations.length} deterministic checks passed.`
    : `BLOCKED · ${primary?.title ?? 'Rule violation'}${primary?.detail ? ` — ${primary.detail}` : ''}`;

  return {
    valid,
    status: valid ? 'VALID' : 'BLOCKED',
    violations,
    evaluations,
    summary,
    primary,
  };
}

export function categoryLabel(category: RuleCategory): string {
  return category.replace('_', ' ').toLowerCase();
}
