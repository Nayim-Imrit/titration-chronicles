import type { StationId } from './types';

export const STATION_IDS = [
  'bench',
  'fume_hood',
  'sink',
  'eyewash',
  'stirrer',
  'observation_tank',
] as const satisfies readonly StationId[];

export const STATION_LABELS: Record<StationId, string> = {
  bench: 'Main bench',
  fume_hood: 'Fume hood',
  sink: 'Sink',
  eyewash: 'Eyewash station',
  stirrer: 'Magnetic stirrer',
  observation_tank: "Professor Beaker's tank",
};

export function isStationId(value: unknown): value is StationId {
  return typeof value === 'string' && (STATION_IDS as readonly string[]).includes(value);
}
