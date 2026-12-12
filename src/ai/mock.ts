import type {
  Decision,
  DecisionContext,
  Intent,
  VesselSnapshot,
} from './types';

function findVessel(context: DecisionContext, id: string): VesselSnapshot | undefined {
  return context.vessels.find((vessel) => vessel.id === id);
}

function activeVessel(context: DecisionContext): VesselSnapshot | undefined {
  return findVessel(context, context.activeVesselId) ?? context.vessels[0];
}

function amount(value: number): number {
  return Number.isFinite(value) ? Math.max(0, value) : 0;
}

interface Partials {
  action: Intent['action'];
  target: string;
  amount_ml?: number;
  reagent?: Intent['reagent'];
  vessel?: string;
  level?: number;
  ppe?: Intent['ppe'];
}

function make(
  thought: string,
  partials: Partials,
): Decision {
  const intent: Intent = {
    thought,
    action: partials.action,
    target: partials.target,
    amount_ml: amount(partials.amount_ml ?? 0),
    ...(partials.reagent ? { reagent: partials.reagent } : {}),
    ...(partials.vessel ? { vessel: partials.vessel } : {}),
    ...(partials.level !== undefined ? { level: partials.level } : {}),
    ...(partials.ppe ? { ppe: partials.ppe } : {}),
  };
  return {
    intent,
    raw: JSON.stringify(intent, null, 2),
    source: 'mock',
  };
}

function lessonAwareThought(context: DecisionContext, fallback: string): string {
  const latest = context.retry
    ?? (context.notebook.lessons[0]
      ? {
          blockedTitle: context.notebook.lessons[0].title,
          lesson: context.notebook.lessons[0].lesson,
        }
      : null);
  if (!latest) return fallback;
  return `Lesson logged — ${latest.blockedTitle}. ${fallback}`;
}

function ensurePpe(context: DecisionContext): Decision | null {
  if (context.pip.goggles && context.pip.gloves) return null;
  const target = !context.pip.goggles && !context.pip.gloves
    ? 'both'
    : !context.pip.goggles
      ? 'goggles'
      : 'gloves';
  return make(
    lessonAwareThought(
      context,
      'Protection first: goggles for my camera eyes, nitrile for my grippers. Then the chemistry.',
    ),
    { action: 'EQUIP_PPE', target, ppe: target as 'goggles' | 'gloves' | 'both', amount_ml: 0 },
  );
}

function ensureHood(context: DecisionContext): Decision | null {
  if (context.pip.station !== 'fume_hood') {
    return make(
      lessonAwareThought(
        context,
        'The fume hood is the right place for vapours. Moving Pip into the containment zone.',
      ),
      { action: 'MOVE_TO', target: 'fume_hood', amount_ml: 0 },
    );
  }
  if (!context.apparatus.hoodFanOn) {
    return make(
      lessonAwareThought(
        context,
        'Containment without airflow is just a cupboard. Starting the hood fan before opening anything volatile.',
      ),
      { action: 'TOGGLE_FUME_HOOD', target: 'on', amount_ml: 0 },
    );
  }
  return null;
}

function fallback(context: DecisionContext): Decision {
  const vessel = activeVessel(context);
  if (vessel) {
    return make(
      'No unsafe shortcut is worth taking. Holding position and stirring the active vessel while I re-plan.',
      { action: 'STIR', target: vessel.id, amount_ml: 1, level: 1 },
    );
  }
  return make('Resetting to the main bench to re-read the notebook.', {
    action: 'MOVE_TO',
    target: 'bench',
    amount_ml: 0,
  });
}

function planTitration(context: DecisionContext): Decision {
  const flask = findVessel(context, 'flask') ?? activeVessel(context);
  if (!flask) return fallback(context);

  if (flask.indicator === 'none' || flask.indicator === '') {
    return make(
      'Phenolphthalein first. A colourless start makes the first permanent pink the story of the endpoint.',
      {
        action: 'POUR_REAGENT',
        target: 'phenolphthalein',
        reagent: 'phenolphthalein',
        vessel: flask.id,
        amount_ml: 0.2,
      },
    );
  }

  const remaining = flask.acidMmol - flask.baseMmol;
  if (remaining > 1e-6) {
    const burette = context.apparatus.burette;
    if (burette.volumeMl <= 1e-6) {
      return make(
        lessonAwareThought(
          context,
          'The burette is dry. I will not deliver air; holding while the station is recharged.',
        ),
        { action: 'STIR', target: flask.id, amount_ml: 1, level: 1 },
      );
    }
    const needed = remaining / Math.max(1e-9, burette.molarity);
    const delivery = Math.min(5, burette.volumeMl, needed);
    if (delivery > 1e-6) {
      const closing = needed <= 5;
      return make(
        lessonAwareThought(
          context,
          closing
            ? `Final approach: ${delivery.toFixed(3)} mL brings the acid and base to exact equivalence. Slow hands.`
            : `A measured ${delivery.toFixed(2)} mL ribbon of titrant. The pink will stay away until the endpoint.`,
        ),
        { action: 'TITRATE_DROP', target: flask.id, amount_ml: delivery },
      );
    }
  }

  if (flask.ph < 6.8 || flask.ph > 7.2) {
    return make(
      'The stoichiometry is balanced. Stirring to homogenise the last fraction of a drop before reading the colour.',
      { action: 'STIR', target: flask.id, amount_ml: 1, level: 1 },
    );
  }

  return make(
    'Equivalence reached: pale pink, one drop from colourless. I am holding the burette and recording the volume.',
    { action: 'STIR', target: flask.id, amount_ml: 1, level: 1 },
  );
}

function planGas(context: DecisionContext): Decision {
  const flask = findVessel(context, 'flask') ?? activeVessel(context);
  if (!flask) return fallback(context);

  if (flask.indicator === 'none' || flask.indicator === '') {
    return make(
      'Universal indicator will narrate the acid-to-neutral journey with colour. A small aliquot first.',
      {
        action: 'POUR_REAGENT',
        target: 'universal',
        reagent: 'universal',
        vessel: flask.id,
        amount_ml: 0.5,
      },
    );
  }

  const carbonateAdded = flask.additions.caco3 ?? 0;
  if (carbonateAdded < 0.02) {
    return make(
      'One point six grams of calcium carbonate — enough to evolve a visible column of carbon dioxide and leave acid for the back-titration.',
      {
        action: 'POUR_REAGENT',
        target: 'caco3',
        reagent: 'caco3',
        vessel: flask.id,
        amount_ml: 1.6,
      },
    );
  }

  const remaining = flask.acidMmol - flask.baseMmol;
  if (remaining > 1e-6) {
    const burette = context.apparatus.burette;
    if (burette.volumeMl <= 1e-6) {
      return make(
        'The burette is empty; I will not pull air into the tip. Holding the flask at the gas checkpoint.',
        { action: 'STIR', target: flask.id, amount_ml: 1, level: 1 },
      );
    }
    const needed = remaining / Math.max(1e-9, burette.molarity);
    const delivery = Math.min(5, burette.volumeMl, needed);
    if (delivery > 1e-6) {
      return make(
        lessonAwareThought(
          context,
          `Back-titrating the unreacted acid: ${delivery.toFixed(2)} mL of 1 M NaOH. The fizz has quieted; the indicator will pick up the neutral point.`,
        ),
        { action: 'TITRATE_DROP', target: flask.id, amount_ml: delivery },
      );
    }
  }

  if (flask.carbonateMmol < 2) {
    return make(
      'The solution is neutral but the vessel looks empty. A final half-gram pinch of carbonate gives the scene its chalky excess and confirms the gas story.',
      {
        action: 'POUR_REAGENT',
        target: 'caco3',
        reagent: 'caco3',
        vessel: flask.id,
        amount_ml: 0.5,
      },
    );
  }

  return make(
    'Chalk settles, bubbles have stopped, and the indicator sits at neutral. This is the final tableaux.',
    { action: 'STIR', target: flask.id, amount_ml: 1, level: 1 },
  );
}

function planDilution(context: DecisionContext): Decision {
  const hood = ensureHood(context);
  if (hood) return hood;

  const beaker = findVessel(context, 'beaker')
    ?? context.vessels.find((vessel) => vessel.location === 'hood')
    ?? activeVessel(context);
  if (!beaker) return fallback(context);

  if (beaker.volumeMl < 90) {
    return make(
      lessonAwareThought(
        context,
        'Water first — a generous heat sink. The acid goes in afterwards, in a thin stream, never the other way around.',
      ),
      {
        action: 'POUR_REAGENT',
        target: 'water',
        reagent: 'water',
        vessel: beaker.id,
        amount_ml: 95,
      },
    );
  }

  const acidAdded = beaker.additions.h2so4_18m ?? 0;
  if (acidAdded < 2.5) {
    return make(
      lessonAwareThought(
        context,
        'Now the concentrated sulfuric acid, 3 mL, delivered slowly into 95 mL of stirred water. The hood fan carries the faint vapour away.',
      ),
      {
        action: 'POUR_REAGENT',
        target: 'h2so4_18m',
        reagent: 'h2so4_18m',
        vessel: beaker.id,
        amount_ml: 3,
      },
    );
  }

  if (!beaker.stirring) {
    return make(
      'The heat is spread through the whole volume. Stirring evens the temperature gradient before I read the thermometer.',
      { action: 'STIR', target: beaker.id, amount_ml: 1, level: 1 },
    );
  }

  return make(
    'Dilution complete: warm, clear, and fully contained. Recording the final temperature and molarity.',
    { action: 'STIR', target: beaker.id, amount_ml: 1, level: 1 },
  );
}

export function planDemoMistake(context: DecisionContext): Intent | null {
  if (context.clock.step !== 0) return null;
  if (context.notebook.lessons.length > 0) return null;

  switch (context.scenario.id) {
    case 'acid-base-titration': {
      if (context.pip.goggles) return null;
      const flask = findVessel(context, 'flask') ?? activeVessel(context);
      if (!flask) return null;
      return {
        thought: 'The burette is ready and the endpoint will not wait. I will take one quick reading first and put the goggles on afterwards.',
        action: 'TITRATE_DROP',
        target: flask.id,
        amount_ml: 0.5,
      };
    }
    case 'carbonate-gas':
      return {
        thought: 'The stock bottle is right here. One dip with the pipette will save me a transfer beaker.',
        action: 'TITRATE_DROP',
        target: 'stock:bottle_naoh',
        amount_ml: 1,
      };
    case 'exothermic-dilution': {
      const beaker = findVessel(context, 'beaker') ?? activeVessel(context);
      if (!beaker) return null;
      return {
        thought: 'A few millilitres of acid first; the hood can catch up once the reaction is underway.',
        action: 'POUR_REAGENT',
        target: 'h2so4_18m',
        reagent: 'h2so4_18m',
        vessel: beaker.id,
        amount_ml: 1.5,
      };
    }
    default:
      return null;
  }
}

export function planMockDecision(context: DecisionContext): Intent {
  const demo = planDemoMistake(context);
  if (demo) return demo;

  const ppe = ensurePpe(context);
  if (ppe) return ppe.intent;

  switch (context.scenario.id) {
    case 'acid-base-titration':
      return planTitration(context).intent;
    case 'carbonate-gas':
      return planGas(context).intent;
    case 'exothermic-dilution':
      return planDilution(context).intent;
    default:
      return fallback(context).intent;
  }
}

export function decideMock(context: DecisionContext): Decision {
  const intent = planMockDecision(context);
  return {
    intent,
    raw: JSON.stringify(intent, null, 2),
    source: 'mock',
  };
}
