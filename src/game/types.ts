export type GameState =
  | 'TITLE_MENU'
  | 'PLAYING'
  | 'PAUSED'
  | 'STAGE_COMPLETE'
  | 'GAME_OVER';

export type DriveMode = '4H' | '4L';

export type SurfaceType = 'dirt' | 'rock' | 'mud' | 'sand';

export type GameOverReason = 'ROLLOVER' | 'OUT_OF_FUEL';

export interface TruckColorOption {
  id: string;
  name: string;
  body: string;
  shade: string;
  highlight: string;
  trim: string;
}

export interface TrailPalette {
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  sunColor: string;
  sunGlow: string;
  ridgeFar: string;
  ridgeMid: string;
  earthDeep: string;
  earthMid: string;
  crustDirt: string;
  crustRock: string;
  crustMud: string;
  crustSand: string;
  propColor: string;
}

export interface SurfaceZone {
  startX: number;
  endX: number;
  surface: SurfaceType;
}

export interface TrailConfig {
  id: string;
  name: string;
  region: string;
  difficulty: 'Standard' | 'Challenging' | 'Expert';
  lengthMeters: number;
  seed: number;
  amplitude: number;
  steepness: number;
  roughness: number;
  palette: TrailPalette;
  zones: SurfaceZone[];
}

export interface FuelCan {
  id: number;
  x: number;
  collected: boolean;
}

export interface WheelState {
  offsetX: number;
  offsetY: number;
  radius: number;
  compression: number; // 0 = full droop, >0 compressed
  length: number;
  rotation: number;
  angularVel: number;
  grounded: boolean;
  surface: SurfaceType;
  slip: number;
  worldX: number;
  worldY: number;
}

export interface VehicleState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number; // radians, + is nose up
  omega: number;
  frontWheel: WheelState;
  rearWheel: WheelState;
  driveMode: DriveMode;
  diffLock: boolean;
  throttle: boolean;
  brake: boolean;
  handbrake: boolean;
  fuel: number; // 0..100
  maxSpeedKmh: number;
  currentSpeedKmh: number;
  slopeDeg: number;
  airTime: number;
  totalAirTime: number;
  rolloverTimer: number;
  roofContact: boolean;
  distanceMeters: number;
  elapsedSeconds: number;
  rpmNormalized: number; // 0..1
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  kind: 'dust' | 'mud' | 'rock' | 'exhaust';
}

export interface StageRecord {
  bestTimeSeconds: number | null;
  completed: boolean;
}
