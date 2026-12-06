import {
  AlertTriangle,
  Fuel,
  Gauge,
  Lock,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  DriveMode,
  GameOverReason,
  GameState,
  SurfaceType,
  TrailConfig,
} from '../game/types';

export interface HudSnapshot {
  speedKmh: number;
  slopeDeg: number;
  fuel: number;
  distanceMeters: number;
  elapsedSeconds: number;
  maxSpeedKmh: number;
  totalAirTime: number;
  driveMode: DriveMode;
  diffLock: boolean;
  surface: SurfaceType;
  rolloverWarning: boolean;
  throttle: boolean;
  brake: boolean;
}

interface GameHudProps {
  gameState: GameState;
  trail: TrailConfig;
  hud: HudSnapshot;
  gameOverReason: GameOverReason | null;
  muted: boolean;
  onToggleMute: () => void;
  onToggleDriveMode: () => void;
  onToggleDiffLock: () => void;
  onPause: () => void;
  onResume: () => void;
  onRestart: () => void;
  onBackToMenu: () => void;
  onNextTrail: () => void;
  hasNextTrail: boolean;
  onPedalChange: (control: 'throttle' | 'brake', active: boolean) => void;
}

function formatTimer(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${secs.toFixed(1).padStart(4, '0')}`;
}

function formatSurfaceLabel(surface: SurfaceType): string {
  switch (surface) {
    case 'rock':
      return 'Granite Rock';
    case 'mud':
      return 'Deep Mud';
    case 'sand':
      return 'Loose Sand';
    case 'dirt':
    default:
      return 'Hard Dirt';
  }
}

export function GameHud({
  gameState,
  trail,
  hud,
  gameOverReason,
  muted,
  onToggleMute,
  onToggleDriveMode,
  onToggleDiffLock,
  onPause,
  onResume,
  onRestart,
  onBackToMenu,
  onNextTrail,
  hasNextTrail,
  onPedalChange,
}: GameHudProps) {
  const progressPct = Math.min(
    100,
    Math.max(0, (hud.distanceMeters / trail.lengthMeters) * 100)
  );
  const lowFuel = hud.fuel < 22;

  return (
    <>
      {/* Top Unobtrusive Telemetry Clusters */}
      {gameState === 'PLAYING' && (
        <div className="pointer-events-none absolute top-3 left-3 right-3 z-10 flex flex-wrap items-start justify-between gap-3">
          {/* Left Cluster: Speed, Grade, Fuel */}
          <div className="bg-[#14181F]/85 backdrop-blur-sm border border-white/10 rounded-lg px-4 py-2.5 flex items-center gap-5">
            <div className="flex items-center gap-2">
              <Gauge className="w-4 h-4 text-slate-400" />
              <div>
                <div className="font-mono text-xl font-bold text-white leading-none tabular-nums">
                  {hud.speedKmh}{' '}
                  <span className="text-xs font-medium text-slate-400">km/h</span>
                </div>
                <div className="text-[11px] text-slate-400 mt-1 tabular-nums">
                  Grade {hud.slopeDeg >= 0 ? `+${hud.slopeDeg}` : hud.slopeDeg}° ·{' '}
                  {formatSurfaceLabel(hud.surface)}
                </div>
              </div>
            </div>

            <div className="h-8 w-px bg-white/10" />

            <div className="flex items-center gap-2">
              <Fuel
                className={`w-4 h-4 ${
                  lowFuel ? 'text-amber-400' : 'text-slate-400'
                }`}
              />
              <div className="w-24">
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <span className={lowFuel ? 'text-amber-400 font-semibold' : 'text-slate-400'}>
                    {lowFuel ? 'Low Fuel' : 'Fuel'}
                  </span>
                  <span className="font-mono text-slate-200 tabular-nums">
                    {Math.round(hud.fuel)}%
                  </span>
                </div>
                <div className="h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all duration-150 ${
                      lowFuel ? 'bg-amber-500' : 'bg-red-600'
                    }`}
                    style={{ width: `${Math.max(0, Math.min(100, hud.fuel))}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Center-Right Cluster: Progress & Timer */}
          <div className="bg-[#14181F]/85 backdrop-blur-sm border border-white/10 rounded-lg px-4 py-2.5 flex items-center gap-4">
            <div className="w-36 sm:w-44">
              <div className="flex items-center justify-between text-[11px] text-slate-300 mb-1 tabular-nums">
                <span>
                  {hud.distanceMeters.toLocaleString()} /{' '}
                  {trail.lengthMeters.toLocaleString()} m
                </span>
                <span className="font-mono text-slate-400">
                  {Math.round(progressPct)}%
                </span>
              </div>
              <div className="h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
                <div
                  className="h-full bg-white transition-all duration-100"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>

            <div className="h-8 w-px bg-white/10" />

            <div className="text-right">
              <div className="text-[11px] text-slate-400">Time</div>
              <div className="font-mono text-base font-bold text-white leading-tight tabular-nums">
                {formatTimer(hud.elapsedSeconds)}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Rollover Warning */}
      {gameState === 'PLAYING' && hud.rolloverWarning && (
        <div className="pointer-events-none absolute top-24 left-1/2 -translate-x-1/2 z-10 bg-amber-950/90 border border-amber-500/50 text-amber-100 px-4 py-2 rounded-lg flex items-center gap-2 text-xs font-semibold">
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
          <span>Rollover Warning — Counter-steer to level truck</span>
        </div>
      )}

      {/* Bottom Interactive Drive Bar (Touch + Mouse + Quick Drivetrain Toggles) */}
      {gameState === 'PLAYING' && (
        <div className="absolute bottom-3 left-3 right-3 z-10 flex items-end justify-between gap-3 pointer-events-none">
          {/* Left: Brake / Reverse */}
          <button
            type="button"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              onPedalChange('brake', true);
            }}
            onPointerUp={() => onPedalChange('brake', false)}
            onPointerCancel={() => onPedalChange('brake', false)}
            className={`pointer-events-auto min-w-[116px] sm:min-w-[136px] h-14 px-5 rounded-lg border font-semibold text-sm transition-transform active:scale-95 cursor-pointer flex flex-col items-center justify-center whitespace-nowrap ${
              hud.brake
                ? 'bg-slate-200 text-slate-900 border-white'
                : 'bg-[#181C23]/90 text-slate-100 border-white/15 hover:border-white/30'
            }`}
          >
            <span>Brake / Rev</span>
            <span className="text-[11px] font-mono opacity-65">A / Left</span>
          </button>

          {/* Center: Drivetrain & Utility Controls */}
          <div className="pointer-events-auto bg-[#14181F]/90 backdrop-blur-sm border border-white/10 rounded-lg p-1.5 flex items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleDriveMode}
              className={`h-11 px-3.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap flex flex-col items-center justify-center ${
                hud.driveMode === '4L'
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-[#222833] text-slate-200 hover:bg-[#2C3442]'
              }`}
            >
              <span>{hud.driveMode === '4L' ? '4L Low' : '4H High'}</span>
              <span className="text-[10px] font-mono opacity-75">Shift</span>
            </button>

            <button
              type="button"
              onClick={onToggleDiffLock}
              className={`h-11 px-3.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                hud.diffLock
                  ? 'bg-[#DC2626] text-white'
                  : 'bg-[#222833] text-slate-200 hover:bg-[#2C3442]'
              }`}
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Diff Lock</span>
            </button>

            <button
              type="button"
              onClick={onRestart}
              aria-label="Restart stage"
              className="h-11 w-11 rounded-md bg-[#222833] hover:bg-[#2C3442] text-slate-200 flex items-center justify-center cursor-pointer transition-colors"
              title="Restart Stage (R)"
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              className="h-11 w-11 rounded-md bg-[#222833] hover:bg-[#2C3442] text-slate-200 flex items-center justify-center cursor-pointer transition-colors"
            >
              {muted ? (
                <VolumeX className="w-4 h-4 text-slate-400" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={onPause}
              aria-label="Pause game"
              className="h-11 w-11 rounded-md bg-[#222833] hover:bg-[#2C3442] text-slate-200 flex items-center justify-center cursor-pointer transition-colors"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>

          {/* Right: Throttle */}
          <button
            type="button"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              onPedalChange('throttle', true);
            }}
            onPointerUp={() => onPedalChange('throttle', false)}
            onPointerCancel={() => onPedalChange('throttle', false)}
            className={`pointer-events-auto min-w-[116px] sm:min-w-[136px] h-14 px-5 rounded-lg border font-semibold text-sm transition-transform active:scale-95 cursor-pointer flex flex-col items-center justify-center whitespace-nowrap ${
              hud.throttle
                ? 'bg-[#EF4444] text-white border-red-300'
                : 'bg-[#DC2626] text-white border-red-500 hover:bg-[#B91C1C]'
            }`}
          >
            <span>Throttle</span>
            <span className="text-[11px] font-mono opacity-80">D / Right</span>
          </button>
        </div>
      )}

      {/* PAUSED OVERLAY */}
      {gameState === 'PAUSED' && (
        <div className="absolute inset-0 z-30 bg-[#111418]/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[#181C23] border border-white/10 rounded-xl p-6 text-center">
            <h2 className="font-display text-3xl font-bold text-white">
              Trail Paused
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              {trail.name} · {hud.distanceMeters.toLocaleString()} m
            </p>
            <div className="mt-6 space-y-2.5">
              <button
                type="button"
                onClick={onResume}
                className="w-full py-3 px-4 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Resume Drive</span>
              </button>
              <button
                type="button"
                onClick={onRestart}
                className="w-full py-3 px-4 rounded-lg bg-[#222833] hover:bg-[#2C3442] text-slate-200 text-sm font-medium cursor-pointer"
              >
                Restart Stage
              </button>
              <button
                type="button"
                onClick={onBackToMenu}
                className="w-full py-3 px-4 rounded-lg bg-transparent border border-white/10 hover:border-white/25 text-slate-300 text-sm font-medium cursor-pointer"
              >
                Trail Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STAGE COMPLETE MODAL */}
      {gameState === 'STAGE_COMPLETE' && (
        <div className="absolute inset-0 z-30 bg-[#111418]/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#181C23] border border-white/10 rounded-xl p-6">
            <p className="text-xs font-medium text-emerald-400">
              Stage Cleared · {trail.region}
            </p>
            <h2 className="font-display text-3xl font-bold text-white mt-1">
              {trail.name} Complete
            </h2>

            <div className="mt-5 grid grid-cols-3 gap-3 py-4 border-y border-white/10">
              <div>
                <div className="text-xs text-slate-400">Finish Time</div>
                <div className="font-mono text-lg font-bold text-white tabular-nums mt-0.5">
                  {formatTimer(hud.elapsedSeconds)}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Top Speed</div>
                <div className="font-mono text-lg font-bold text-white tabular-nums mt-0.5">
                  {hud.maxSpeedKmh} km/h
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Fuel Left</div>
                <div className="font-mono text-lg font-bold text-white tabular-nums mt-0.5">
                  {Math.round(hud.fuel)}%
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-col sm:flex-row gap-2.5">
              {hasNextTrail && (
                <button
                  type="button"
                  onClick={onNextTrail}
                  className="flex-1 py-3 px-4 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-white text-sm font-semibold cursor-pointer whitespace-nowrap"
                >
                  Next Trail
                </button>
              )}
              <button
                type="button"
                onClick={onRestart}
                className="flex-1 py-3 px-4 rounded-lg bg-[#222833] hover:bg-[#2C3442] text-white text-sm font-medium cursor-pointer whitespace-nowrap"
              >
                Play Again
              </button>
              <button
                type="button"
                onClick={onBackToMenu}
                className="py-3 px-4 rounded-lg border border-white/10 hover:border-white/25 text-slate-300 text-sm font-medium cursor-pointer whitespace-nowrap"
              >
                Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* GAME OVER MODAL */}
      {gameState === 'GAME_OVER' && (
        <div className="absolute inset-0 z-30 bg-[#111418]/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#181C23] border border-white/10 rounded-xl p-6">
            <p className="text-xs font-medium text-amber-400">
              {gameOverReason === 'OUT_OF_FUEL'
                ? 'Tank Empty'
                : 'Vehicle Immobilized'}
            </p>
            <h2 className="font-display text-3xl font-bold text-white mt-1">
              {gameOverReason === 'OUT_OF_FUEL'
                ? 'Out of Fuel'
                : 'Truck Rolled Over'}
            </h2>
            <p className="mt-2 text-sm text-slate-300">
              {gameOverReason === 'OUT_OF_FUEL'
                ? 'Collect red fuel jerrycans along the trail to keep the Hilux running.'
                : 'Use Brake and Throttle mid-air to keep the wheels level on steep drops.'}
            </p>

            <div className="mt-5 grid grid-cols-2 gap-3 py-4 border-y border-white/10">
              <div>
                <div className="text-xs text-slate-400">Distance Covered</div>
                <div className="font-mono text-lg font-bold text-white tabular-nums mt-0.5">
                  {hud.distanceMeters.toLocaleString()} /{' '}
                  {trail.lengthMeters.toLocaleString()} m
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Elapsed Time</div>
                <div className="font-mono text-lg font-bold text-white tabular-nums mt-0.5">
                  {formatTimer(hud.elapsedSeconds)}
                </div>
              </div>
            </div>

            <div className="mt-6 flex gap-2.5">
              <button
                type="button"
                onClick={onRestart}
                className="flex-1 py-3 px-4 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-white text-sm font-semibold cursor-pointer whitespace-nowrap"
              >
                Play Again
              </button>
              <button
                type="button"
                onClick={onBackToMenu}
                className="py-3 px-4 rounded-lg bg-[#222833] hover:bg-[#2C3442] text-slate-200 text-sm font-medium cursor-pointer whitespace-nowrap"
              >
                Trail Menu
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
