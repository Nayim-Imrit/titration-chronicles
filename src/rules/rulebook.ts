import type { RuleDefinition } from './types';

const DEFINITIONS: RuleDefinition[] = [
  {
    id: 'REACT-01',
    category: 'EXOTHERMIC',
    title: 'Never add water to concentrated acid',
    principle:
      'Diluting a concentrated strong acid releases a large amount of heat. Water added on top forms a hot, low-density layer at the interface; it can boil and eject acid aerosol.',
    lesson:
      'Dilution of sulfuric acid is strongly exothermic. Always add acid slowly to water, with stirring, so the larger water volume absorbs the heat. Never pour water into concentrated acid.',
    remediation: 'Add the concentrated acid in small portions to a larger charge of water while stirring.',
  },
  {
    id: 'PRESSURE-01',
    category: 'PRESSURE',
    title: 'Never heat a sealed vessel',
    principle:
      'A rubber stopper closes the only vent. As the headspace and liquid expand, pressure rises until the glass or stopper fails, launching shards and hot liquid.',
    lesson:
      'A sealed vessel cannot vent expanding gas. Heating a stoppered flask turns it into a pressure vessel. Remove the stopper, or use an open reflux system with the correct condenser.',
    remediation: 'Vent the vessel first, or heat only an open system rated for the temperature.',
  },
  {
    id: 'HOOD-01',
    category: 'FUME_HOOD',
    title: 'Handle fuming reagents inside a running hood',
    principle:
      'Volatile acids, ammonia, and halogens leave the liquid phase and enter the breathing zone. The hood captures vapour at the source before it reaches the room.',
    lesson:
      'Vapours must be captured at the source. Open fuming or toxic reagents only inside the fume hood with the exhaust fan running, and keep the receiving vessel inside the hood while you pour.',
    remediation: 'Move to the fume hood, switch the fan ON, and place the receiving vessel inside the hood.',
  },
  {
    id: 'CONTAM-01',
    category: 'CONTAMINATION',
    title: 'Never pipette directly from a stock bottle',
    principle:
      'A pipette that touches a reaction mixture can carry residues back into the stock. One contaminated bottle can ruin every future experiment in the lab.',
    lesson:
      'Pipetting from a stock bottle risks carrying residues back into the entire supply. Pour a working aliquot into a clean, labelled transfer beaker, then pipette from that beaker.',
    remediation: 'Pour a small aliquot into a clean transfer beaker and pipette from there.',
  },
  {
    id: 'BURETTE-01',
    category: 'EQUIPMENT',
    title: 'Check the burette before titrating',
    principle:
      'The burette is a finite reservoir. Delivering from an empty burette admits air into the tip and makes the delivered volume meaningless.',
    lesson:
      'A dry burette delivers nothing but air. Refill it above the zero mark, purge the tip, and record the initial reading before titrating.',
    remediation: 'Refill the burette and purge the tip before the next delivery.',
  },
  {
    id: 'EMPTY-01',
    category: 'EQUIPMENT',
    title: 'Do not heat an empty vessel',
    principle:
      'An empty borosilicate flask heats unevenly. Thermal stress and residue concentration can crack the glass, and there is no liquid to buffer the burner.',
    lesson:
      'Heating an empty vessel thermally shocks the glass and concentrates any residue. Add the solution first, then heat gently with stirring.',
    remediation: 'Add the solution to the vessel before applying heat.',
  },
  {
    id: 'SEALED-01',
    category: 'PRESSURE',
    title: 'Vent a sealed vessel before adding liquid',
    principle:
      'Liquid entering a closed vessel displaces gas. With no vent, the pressure rises immediately and can push the stopper out or spray the contents.',
    lesson:
      'Adding liquid to a closed vessel leaves nowhere for displaced gas to go. Remove the stopper and vent the vessel before any addition.',
    remediation: 'Remove the stopper and vent the vessel before pouring or titrating.',
  },
  {
    id: 'CAPACITY-01',
    category: 'EQUIPMENT',
    title: 'Leave headspace in every vessel',
    principle:
      'Glassware is calibrated below its rim. Overfilling removes the headspace needed for mixing, boiling, and gas evolution.',
    lesson:
      'Overfilling leaves no headspace and sends liquid over the rim. Choose a larger vessel or pour a smaller portion.',
    remediation: 'Use a larger vessel or reduce the amount added.',
  },
  {
    id: 'PPE-01',
    category: 'PPE',
    title: 'Wear splash goggles when handling liquids',
    principle:
      'The eyes are the most vulnerable route for a splash. Safety goggles seal around the eye and are the last line of defence when a pour or drop goes wrong.',
    lesson:
      'Every splash begins with an unprotected eye. Goggles are non-negotiable whenever a liquid can leave a vessel — including pouring, heating, and titrating.',
    remediation: 'Equip splash goggles before handling any liquid.',
  },
  {
    id: 'PPE-02',
    category: 'PPE',
    title: 'Glove up for corrosive concentrates',
    principle:
      'Concentrated acids, bases, and halogens attack skin on contact. Nitrile gloves provide a sacrificial barrier and time to rinse.',
    lesson:
      'Concentrated corrosives can pass through skin on contact. Wear nitrile gloves for concentrated or volatile reagents, and rinse immediately if skin is exposed.',
    remediation: 'Equip nitrile gloves before opening the concentrated reagent.',
  },
  {
    id: 'REAGENT-01',
    category: 'REAGENT',
    title: 'Use a known, labelled reagent',
    principle:
      'An unlabelled or unknown reagent cannot be assessed for hazards. The rule engine only dispenses reagents whose identity and concentration are known.',
    lesson:
      'Unknown labels never enter a reaction. Use only the labelled reagents on the shelf, and ask before substituting anything.',
    remediation: 'Choose a labelled reagent from the shelf.',
  },
  {
    id: 'ACTION-01',
    category: 'EQUIPMENT',
    title: 'Name a real vessel and a real station',
    principle:
      'Every operation needs a concrete target. An unrecognised target cannot be checked against the physical lab state.',
    lesson:
      'The lab notebook only understands concrete targets. Rephrase the action with a real vessel, reagent, or station identifier.',
    remediation: 'Use a vessel id such as flask, beaker, or waste_beaker; use a station id from the station list.',
  },
];

export const RULES: Record<string, RuleDefinition> = Object.fromEntries(
  DEFINITIONS.map((definition) => [definition.id, definition]),
);

export const RULEBOOK: RuleDefinition[] = DEFINITIONS;

export function getRule(id: string): RuleDefinition | undefined {
  return RULES[id];
}
