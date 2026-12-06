import { FuelCan, SurfaceType, TrailConfig, TruckColorOption } from './types';

export const TRUCK_COLORS: TruckColorOption[] = [
  {
    id: 'oxide-bronze',
    name: 'Oxide Bronze',
    body: '#A55A32',
    shade: '#743B1D',
    highlight: '#D07D4F',
    trim: '#181C22',
  },
  {
    id: 'glacier-white',
    name: 'Glacier White',
    body: '#E8ECF1',
    shade: '#B6C0CE',
    highlight: '#FFFFFF',
    trim: '#181C22',
  },
  {
    id: 'rally-crimson',
    name: 'Rally Crimson',
    body: '#C8232C',
    shade: '#8C151C',
    highlight: '#EC4B53',
    trim: '#181C22',
  },
  {
    id: 'obsidian-slate',
    name: 'Obsidian Slate',
    body: '#323946',
    shade: '#1E232B',
    highlight: '#546075',
    trim: '#111418',
  },
];

export const TRAILS: TrailConfig[] = [
  {
    id: 'red-canyon',
    name: 'Red Canyon Ascent',
    region: 'Sandstone Basin',
    difficulty: 'Standard',
    lengthMeters: 1200,
    seed: 104,
    amplitude: 4.4,
    steepness: 0.055,
    roughness: 0.85,
    palette: {
      skyTop: '#1A2438',
      skyMid: '#4A3B52',
      skyHorizon: '#D97B48',
      sunColor: '#FDE68A',
      sunGlow: 'rgba(251, 191, 36, 0.25)',
      ridgeFar: '#3B2C3E',
      ridgeMid: '#5E3834',
      earthDeep: '#2A1814',
      earthMid: '#4D281E',
      crustDirt: '#B85A34',
      crustRock: '#7D6A62',
      crustMud: '#422B1E',
      crustSand: '#D79557',
      propColor: '#6E3628',
    },
    zones: [
      { startX: 0, endX: 240, surface: 'dirt' },
      { startX: 240, endX: 410, surface: 'sand' },
      { startX: 410, endX: 540, surface: 'rock' },
      { startX: 540, endX: 690, surface: 'mud' },
      { startX: 690, endX: 930, surface: 'dirt' },
      { startX: 930, endX: 1120, surface: 'rock' },
      { startX: 1120, endX: 1300, surface: 'dirt' },
    ],
  },
  {
    id: 'alpine-timber',
    name: 'Alpine Timber Pass',
    region: 'Highland Ridge',
    difficulty: 'Challenging',
    lengthMeters: 1500,
    seed: 287,
    amplitude: 5.6,
    steepness: 0.085,
    roughness: 1.12,
    palette: {
      skyTop: '#0F1B29',
      skyMid: '#243B4E',
      skyHorizon: '#7DA1B5',
      sunColor: '#E2E8F0',
      sunGlow: 'rgba(226, 232, 240, 0.2)',
      ridgeFar: '#1E313D',
      ridgeMid: '#253D3A',
      earthDeep: '#161C1B',
      earthMid: '#27302C',
      crustDirt: '#5B4E40',
      crustRock: '#647078',
      crustMud: '#33251B',
      crustSand: '#8E836E',
      propColor: '#1E352D',
    },
    zones: [
      { startX: 0, endX: 200, surface: 'dirt' },
      { startX: 200, endX: 380, surface: 'mud' },
      { startX: 380, endX: 650, surface: 'rock' },
      { startX: 650, endX: 830, surface: 'mud' },
      { startX: 830, endX: 1120, surface: 'dirt' },
      { startX: 1120, endX: 1380, surface: 'rock' },
      { startX: 1380, endX: 1600, surface: 'dirt' },
    ],
  },
  {
    id: 'blackrock-ridge',
    name: 'Blackrock Summit',
    region: 'Volcanic Escarpment',
    difficulty: 'Expert',
    lengthMeters: 1800,
    seed: 419,
    amplitude: 6.5,
    steepness: 0.115,
    roughness: 1.38,
    palette: {
      skyTop: '#0B0F17',
      skyMid: '#1C2230',
      skyHorizon: '#5C4148',
      sunColor: '#FCA5A5',
      sunGlow: 'rgba(220, 38, 38, 0.22)',
      ridgeFar: '#181C26',
      ridgeMid: '#26232D',
      earthDeep: '#121318',
      earthMid: '#23252E',
      crustDirt: '#4E4442',
      crustRock: '#59616E',
      crustMud: '#2B221D',
      crustSand: '#6B635B',
      propColor: '#2B2E38',
    },
    zones: [
      { startX: 0, endX: 160, surface: 'dirt' },
      { startX: 160, endX: 430, surface: 'rock' },
      { startX: 430, endX: 620, surface: 'mud' },
      { startX: 620, endX: 980, surface: 'rock' },
      { startX: 980, endX: 1180, surface: 'mud' },
      { startX: 1180, endX: 1680, surface: 'rock' },
      { startX: 1680, endX: 1950, surface: 'dirt' },
    ],
  },
];

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function getSurfaceAt(trail: TrailConfig, x: number): SurfaceType {
  for (const zone of trail.zones) {
    if (x >= zone.startX && x < zone.endX) {
      return zone.surface;
    }
  }
  return 'dirt';
}

/**
 * Deterministic terrain height in world meters (y increases UPWARD).
 */
export function getTerrainHeight(trail: TrailConfig, x: number): number {
  if (x <= 18) {
    // Flat launch pad
    return 0;
  }

  // Smooth transition out of launch pad
  const launchBlend = smoothstep(18, 42, x);
  // Smooth landing plateau at finish
  const finishBlend = 1 - smoothstep(trail.lengthMeters - 25, trail.lengthMeters + 10, x);

  const s = trail.seed;
  const amp = trail.amplitude;
  const rough = trail.roughness;

  // Macro rolling terrain + net elevation climb
  const climb = Math.min(x, trail.lengthMeters) * trail.steepness;
  const macro =
    Math.sin(x * 0.022 + s) * amp * 0.85 +
    Math.sin(x * 0.051 + s * 1.7) * amp * 0.48 +
    Math.cos(x * 0.011 + s * 0.5) * amp * 0.7;

  // Mid-frequency moguls & ledges
  const surface = getSurfaceAt(trail, x);
  let detailAmp = 0.45 * rough;
  let stepComponent = 0;

  if (surface === 'rock') {
    detailAmp = 0.65 * rough;
    // Stepped granite ledges using rounded square-like harmonic
    const wave = Math.sin(x * 0.34 + s * 2.3);
    stepComponent = Math.tanh(wave * 2.8) * 0.42 * rough;
  } else if (surface === 'mud') {
    // Sunken bog basin with subtle ruts
    detailAmp = 0.28 * rough;
    stepComponent = -0.85 + Math.sin(x * 0.55 + s) * 0.16;
  } else if (surface === 'sand') {
    // Smooth rhythmic desert whoops
    detailAmp = 0.55 * rough;
    stepComponent = Math.sin(x * 0.19 + s * 1.1) * 0.65;
  }

  const micro =
    Math.sin(x * 0.42 + s * 3.1) * detailAmp * 0.55 +
    Math.cos(x * 0.88 + s * 1.4) * detailAmp * 0.25;

  const rawHeight = climb + (macro + micro + stepComponent) * finishBlend;

  // Keep finish plateau level with end elevation
  const finishElevation = trail.lengthMeters * trail.steepness;
  const blended = rawHeight * finishBlend + finishElevation * (1 - finishBlend);

  return blended * launchBlend;
}

export interface TerrainSample {
  y: number;
  nx: number;
  ny: number;
  slopeRad: number;
  surface: SurfaceType;
}

export function sampleTerrain(trail: TrailConfig, x: number): TerrainSample {
  const eps = 0.18;
  const y0 = getTerrainHeight(trail, x - eps);
  const y1 = getTerrainHeight(trail, x + eps);
  const y = getTerrainHeight(trail, x);
  const dx = eps * 2;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy) || 1;
  // Normal pointing UP/LEFT from tangent (dx, dy)
  const nx = -dy / len;
  const ny = dx / len;
  const slopeRad = Math.atan2(dy, dx);
  return {
    y,
    nx,
    ny,
    slopeRad,
    surface: getSurfaceAt(trail, x),
  };
}

export function createTrailFuelCans(trail: TrailConfig): FuelCan[] {
  const cans: FuelCan[] = [];
  const spacing = 220;
  let id = 1;
  for (let x = 210; x < trail.lengthMeters - 80; x += spacing) {
    const jitter = Math.sin(trail.seed + id * 3.7) * 28;
    cans.push({
      id,
      x: Math.round(x + jitter),
      collected: false,
    });
    id++;
  }
  return cans;
}
