export type ReagentId =
  | 'water'
  | 'hcl_0_1m'
  | 'hcl_1m'
  | 'hcl_12m'
  | 'naoh_0_1m'
  | 'naoh_1m'
  | 'h2so4_18m'
  | 'phenolphthalein'
  | 'universal'
  | 'caco3'
  | 'ammonia_15m'
  | 'bromine'
  | 'cuso4_0_5m';

export type ReagentKind = 'liquid' | 'solid' | 'indicator';

export interface Reagent {
  id: ReagentId;
  name: string;
  shortName: string;
  formula: string;
  kind: ReagentKind;
  color: string;
  labelColor: string;
  molarity?: number;
  molarMass?: number;
  acidEquivalents?: number;
  baseEquivalents?: number;
  indicator?: Exclude<Indicator, 'none'>;
  volatile?: boolean;
  toxic?: boolean;
  corrosive?: boolean;
  concentrated?: boolean;
  fumeHoodRequired?: boolean;
  dilutionHeatJPerMmol?: number;
  hazard: string;
  description: string;
}

export type Indicator = 'none' | 'phenolphthalein' | 'universal';
export type StationId = 'bench' | 'fume_hood' | 'sink' | 'eyewash' | 'stirrer' | 'observation_tank';
export type VesselLocation = 'bench' | 'hood';

export interface VesselState {
  id: string;
  name: string;
  capacityMl: number;
  volumeMl: number;
  /** Strong-acid equivalents currently present, in millimoles. */
  acidMmol: number;
  /** Strong-base equivalents currently present, in millimoles. */
  baseMmol: number;
  /** Undissolved calcium carbonate, in millimoles. */
  carbonateMmol: number;
  /** Total CO2 evolved by the vessel, in millimoles. */
  co2Mmol: number;
  indicator: Indicator;
  temperatureC: number;
  ph: number;
  sealed: boolean;
  onStirrer: boolean;
  stirring: boolean;
  heatLevel: number;
  location: VesselLocation;
  ingredients: string[];
  additions: Partial<Record<ReagentId, number>>;
  color: string;
  opacity: number;
  appearanceLabel: string;
  precipitateLabel: string | null;
  gasLabel: string | null;
}

export interface BuretteState {
  volumeMl: number;
  capacityMl: number;
  reagentId: ReagentId;
  molarity: number;
  label: string;
}

export interface LabState {
  ppe: {
    goggles: boolean;
    gloves: boolean;
  };
  pipStation: StationId;
  hoodFanOn: boolean;
  vessels: Record<string, VesselState>;
  activeVesselId: string;
  burette: BuretteState;
  updatedAt: number;
}

export interface AdditionEffects {
  reagentId: ReagentId;
  amount: number;
  unit: 'mL' | 'g';
  gasMmol: number;
  neutralizedMmol: number;
  heatDeltaC: number;
  bubbles: boolean;
  message: string;
}

export interface ThermalAdvance {
  vessel: VesselState;
  boiledMl: number;
}
