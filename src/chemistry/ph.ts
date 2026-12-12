import type { Indicator, VesselState } from './types';

const UNIVERSAL_STOPS: Array<[number, string]> = [
  [0, '#d32f2f'],
  [1, '#e64a19'],
  [2, '#f57c00'],
  [3, '#fb8c00'],
  [4, '#fbc02d'],
  [5, '#d4dd3f'],
  [6, '#9ccc65'],
  [7, '#43a047'],
  [8, '#26a69a'],
  [9, '#0288d1'],
  [10, '#3949ab'],
  [11, '#5e35b1'],
  [12, '#7b1fa2'],
  [13, '#ad1457'],
  [14, '#4a148c'],
];

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function smoothstep(edge0: number, edge1: number, value: number): number {
  const x = clamp((value - edge0) / (edge1 - edge0), 0, 1);
  return x * x * (3 - 2 * x);
}

export function mixHex(from: string, to: string, t: number): string {
  const a = parseHex(from);
  const b = parseHex(to);
  const k = clamp(t, 0, 1);
  const channels = [0, 1, 2].map((index) => Math.round(a[index] + (b[index] - a[index]) * k));
  return `#${channels.map((channel) => channel.toString(16).padStart(2, '0')).join('')}`;
}

export function parseHex(hex: string): [number, number, number] {
  const normalised = hex.replace('#', '');
  const value = normalised.length === 3
    ? normalised.split('').map((character) => `${character}${character}`).join('')
    : normalised;
  return [
    Number.parseInt(value.slice(0, 2), 16) || 0,
    Number.parseInt(value.slice(2, 4), 16) || 0,
    Number.parseInt(value.slice(4, 6), 16) || 0,
  ];
}

export function universalIndicatorColor(ph: number): string {
  const value = clamp(ph, 0, 14);
  for (let index = 0; index < UNIVERSAL_STOPS.length - 1; index += 1) {
    const [lowPh, lowColor] = UNIVERSAL_STOPS[index];
    const [highPh, highColor] = UNIVERSAL_STOPS[index + 1];
    if (value >= lowPh && value <= highPh) {
      return mixHex(lowColor, highColor, (value - lowPh) / (highPh - lowPh));
    }
  }
  return UNIVERSAL_STOPS[UNIVERSAL_STOPS.length - 1][1];
}

export interface LiquidAppearance {
  color: string;
  opacity: number;
  label: string;
}

export function liquidAppearance(vessel: VesselState): LiquidAppearance {
  const ph = vessel.ph;
  const hasCopper = (vessel.additions.cuso4_0_5m ?? 0) > 0;
  const hasBromine = (vessel.additions.bromine ?? 0) > 0;
  const milky = vessel.carbonateMmol > 0.05;

  if (vessel.indicator === 'phenolphthalein') {
    // Stylised endpoint: a faint blush is visible from the neutral equivalence
    // point so the "first pink" reads clearly; the real indicator range is ~8.2–10.
    const pinkAmount = smoothstep(6.7, 9.4, ph);
    if (pinkAmount > 0.04) {
      return {
        color: mixHex('#f8f1ed', '#dc2b80', pinkAmount),
        opacity: 0.58 + pinkAmount * 0.22,
        label: pinkAmount < 0.32 ? 'Faint pink' : pinkAmount < 0.75 ? 'Pink' : 'Magenta',
      };
    }
    if (milky) {
      return { color: '#eee6d6', opacity: 0.92, label: 'Milky suspension' };
    }
    return {
      color: hasCopper ? '#7eb8df' : '#f0efea',
      opacity: hasCopper ? 0.7 : 0.45,
      label: hasCopper ? 'Pale blue' : 'Colourless',
    };
  }

  if (vessel.indicator === 'universal') {
    const color = universalIndicatorColor(ph);
    return {
      color,
      opacity: milky ? 0.9 : 0.78,
      label: milky ? 'Milky, indicator-tinted' : `${phBand(ph)} spectrum`,
    };
  }

  if (milky) {
    return { color: '#eee7d7', opacity: 0.93, label: 'Milky white suspension' };
  }
  if (hasBromine) {
    return { color: '#a84324', opacity: 0.85, label: 'Deep orange-brown' };
  }
  if (hasCopper) {
    return { color: '#2f7fd0', opacity: 0.82, label: 'Vivid blue' };
  }
  const acidMolarity = vessel.volumeMl > 0 ? (vessel.acidMmol / vessel.volumeMl) * 1000 : 0;
  if (acidMolarity > 3 && vessel.acidMmol > 0.01) {
    return { color: '#e4c780', opacity: 0.64, label: 'Pale gold' };
  }
  if (vessel.acidMmol > 0.01 || vessel.baseMmol > 0.01) {
    return { color: '#d8ebee', opacity: 0.55, label: 'Clear, faintly tinted' };
  }
  return { color: '#cfe9ef', opacity: 0.46, label: 'Clear' };
}

export function phBand(ph: number): string {
  if (ph < 2) return 'Strongly acidic';
  if (ph < 4) return 'Acidic';
  if (ph < 6.5) return 'Weakly acidic';
  if (ph <= 7.5) return 'Neutral';
  if (ph <= 9) return 'Weakly basic';
  if (ph <= 12) return 'Basic';
  return 'Strongly basic';
}

export function phDescriptor(ph: number): string {
  return `${phBand(ph)} · pH ${ph.toFixed(2)}`;
}

export function indicatorLabel(indicator: Indicator): string {
  if (indicator === 'phenolphthalein') return 'Phenolphthalein';
  if (indicator === 'universal') return 'Universal indicator';
  return 'No indicator';
}

export function formatMolarity(molarity: number): string {
  if (!Number.isFinite(molarity)) return '—';
  if (molarity <= 0) return '0 M';
  if (molarity < 0.001) return `${(molarity * 1000).toFixed(2)} mM`;
  if (molarity < 0.01) return `${molarity.toFixed(4)} M`;
  if (molarity < 0.1) return `${molarity.toFixed(3)} M`;
  return `${molarity.toFixed(2)} M`;
}

export function formatVolume(volumeMl: number): string {
  if (volumeMl < 10) return `${volumeMl.toFixed(2)} mL`;
  return `${volumeMl.toFixed(1)} mL`;
}

export function formatTemperature(temperatureC: number): string {
  return `${temperatureC.toFixed(1)} °C`;
}
