import { Play, Trophy } from 'lucide-react';
import { StageRecord, TrailConfig, TruckColorOption } from '../game/types';

interface TitleMenuProps {
  trails: TrailConfig[];
  selectedTrailId: string;
  onSelectTrail: (id: string) => void;
  colors: TruckColorOption[];
  selectedColorId: string;
  onSelectColor: (id: string) => void;
  records: Record<string, StageRecord>;
  onStartGame: () => void;
}

function formatTime(seconds: number | null): string {
  if (seconds === null) return '--:--.-';
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${secs.toFixed(1).padStart(4, '0')}`;
}

export function TitleMenu({
  trails,
  selectedTrailId,
  onSelectTrail,
  colors,
  selectedColorId,
  onSelectColor,
  records,
  onStartGame,
}: TitleMenuProps) {
  const activeTrail = trails.find((t) => t.id === selectedTrailId) ?? trails[0];

  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center bg-gradient-to-t from-[#111418]/92 via-[#111418]/72 to-[#111418]/55 p-4 md:p-8 overflow-y-auto">
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Hero Briefing & Controls */}
        <div className="lg:col-span-5 bg-[#181C23]/95 border border-white/10 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <p className="text-xs font-medium text-slate-400 mb-2">
              2026 Double Cab 4x4 · Off-Road Trial
            </p>
            <h1 className="font-display text-4xl md:text-5xl font-bold tracking-tight text-white leading-none text-balance">
              Hilux 2026: Overland
            </h1>
            <p className="mt-3 text-sm text-slate-300 leading-relaxed">
              Climb sandstone ledges, power through deep mud bogs, and manage
              traction with 4L low-range gearing and a locking rear differential.
            </p>

            {/* Paint Selector */}
            <div className="mt-6 pt-5 border-t border-white/10">
              <div className="flex items-center justify-between text-xs text-slate-400 mb-3">
                <span>Body Paint</span>
                <span className="text-slate-200 font-medium">
                  {colors.find((c) => c.id === selectedColorId)?.name}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {colors.map((c) => {
                  const active = c.id === selectedColorId;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => onSelectColor(c.id)}
                      aria-label={`Select ${c.name} paint`}
                      className={`h-10 rounded-lg border transition-transform cursor-pointer flex items-center justify-center ${
                        active
                          ? 'border-white scale-[1.03]'
                          : 'border-white/15 hover:border-white/40'
                      }`}
                      style={{ backgroundColor: c.body }}
                    >
                      {active && (
                        <span className="w-2 h-2 rounded-full bg-white shadow-sm" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Key Controls */}
            <div className="mt-6 pt-5 border-t border-white/10 space-y-2 text-xs text-slate-300">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Throttle / Air Pitch Up</span>
                <span className="font-mono text-slate-200">D / Right Arrow</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Brake / Reverse / Nose Down</span>
                <span className="font-mono text-slate-200">A / Left Arrow</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">4H / 4L Low Range</span>
                <span className="font-mono text-slate-200">Shift</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Rear Diff Lock</span>
                <span className="font-mono text-slate-200">E</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onStartGame}
            className="mt-6 w-full py-3.5 px-5 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] active:scale-[0.99] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Start Drive — {activeTrail.name}</span>
          </button>
        </div>

        {/* Right: Trail Selection */}
        <div className="lg:col-span-7 bg-[#181C23]/95 border border-white/10 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-baseline justify-between mb-4">
              <h2 className="font-display text-2xl font-bold text-white tracking-tight">
                Select Overland Trail
              </h2>
              <span className="text-xs text-slate-400 tabular-nums">
                {trails.filter((t) => records[t.id]?.completed).length} of{' '}
                {trails.length} completed
              </span>
            </div>

            <div className="space-y-3">
              {trails.map((trail, index) => {
                const isSelected = trail.id === selectedTrailId;
                const rec = records[trail.id];
                return (
                  <button
                    key={trail.id}
                    type="button"
                    onClick={() => onSelectTrail(trail.id)}
                    className={`w-full text-left p-4 rounded-lg border transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#222833] border-red-500/80'
                        : 'bg-[#14181E] border-white/10 hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <div className="font-display text-xl font-bold text-white">
                          0{index + 1}. {trail.name}
                        </div>
                        <div className="mt-1 text-xs text-slate-400 flex items-center gap-2 flex-wrap">
                          <span>{trail.region}</span>
                          <span aria-hidden="true">·</span>
                          <span>{trail.difficulty}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {trail.lengthMeters.toLocaleString()} m
                          </span>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div className="text-xs text-slate-400 flex items-center justify-end gap-1">
                          {rec?.completed && (
                            <Trophy className="w-3.5 h-3.5 text-amber-400" />
                          )}
                          <span>Best Time</span>
                        </div>
                        <div className="font-mono text-sm font-bold text-slate-100 tabular-nums mt-0.5">
                          {formatTime(rec?.bestTimeSeconds ?? null)}
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-white/10 text-xs text-slate-400 flex items-center justify-between gap-4">
            <span>
              Tip: Engage <strong className="text-slate-200">4L</strong> on steep
              granite steps and <strong className="text-slate-200">Diff Lock</strong>{' '}
              in deep mud bogs.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
