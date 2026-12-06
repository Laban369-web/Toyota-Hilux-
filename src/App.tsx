import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud, HudSnapshot } from './components/GameHud';
import { TitleMenu } from './components/TitleMenu';
import { audioEngine } from './game/audio';
import { createInitialVehicle, stepPhysics } from './game/physics';
import { CameraState, createCamera, renderGameScene, updateCamera } from './game/renderer';
import { createTrailFuelCans, TRAILS, TRUCK_COLORS } from './game/trails';
import {
  FuelCan,
  GameOverReason,
  GameState,
  Particle,
  StageRecord,
  VehicleState,
} from './game/types';

const STORAGE_KEY = 'hilux_2026_records_v1';

function loadRecords(): Record<string, StageRecord> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as Record<string, StageRecord>;
  } catch {
    // Ignore storage read errors
  }
  return {};
}

function saveRecords(records: Record<string, StageRecord>): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  } catch {
    // Ignore storage write errors
  }
}

export default function App() {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [selectedTrailId, setSelectedTrailId] = useState<string>(TRAILS[0].id);
  const [selectedColorId, setSelectedColorId] = useState<string>(TRUCK_COLORS[0].id);
  const [records, setRecords] = useState<Record<string, StageRecord>>(() => loadRecords());
  const [gameOverReason, setGameOverReason] = useState<GameOverReason | null>(null);
  const [muted, setMuted] = useState<boolean>(false);

  const selectedTrail = TRAILS.find((t) => t.id === selectedTrailId) ?? TRAILS[0];
  const selectedColor = TRUCK_COLORS.find((c) => c.id === selectedColorId) ?? TRUCK_COLORS[0];
  const currentTrailIndex = TRAILS.findIndex((t) => t.id === selectedTrail.id);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<GameState>(gameState);
  stateRef.current = gameState;

  const trailRef = useRef(selectedTrail);
  trailRef.current = selectedTrail;

  const colorRef = useRef(selectedColor);
  colorRef.current = selectedColor;

  // Mutable simulation refs for 60fps loop
  const vehicleRef = useRef<VehicleState>(createInitialVehicle(selectedTrail));
  const fuelCansRef = useRef<FuelCan[]>(createTrailFuelCans(selectedTrail));
  const particlesRef = useRef<Particle[]>([]);
  const cameraRef = useRef<CameraState>(createCamera(vehicleRef.current, 1280));
  const inputRef = useRef({
    throttle: false,
    brake: false,
    handbrake: false,
  });

  const [hud, setHud] = useState<HudSnapshot>({
    speedKmh: 0,
    slopeDeg: 0,
    fuel: 100,
    distanceMeters: 0,
    elapsedSeconds: 0,
    maxSpeedKmh: 0,
    totalAirTime: 0,
    driveMode: '4H',
    diffLock: false,
    surface: 'dirt',
    rolloverWarning: false,
    throttle: false,
    brake: false,
  });

  const resetStageSimulation = useCallback((trailId: string) => {
    const trail = TRAILS.find((t) => t.id === trailId) ?? TRAILS[0];
    const initialVehicle = createInitialVehicle(trail);
    vehicleRef.current = initialVehicle;
    fuelCansRef.current = createTrailFuelCans(trail);
    particlesRef.current = [];
    const width = canvasRef.current?.clientWidth || 1280;
    cameraRef.current = createCamera(initialVehicle, width);
    inputRef.current = { throttle: false, brake: false, handbrake: false };
    setGameOverReason(null);
    setHud({
      speedKmh: 0,
      slopeDeg: 0,
      fuel: 100,
      distanceMeters: 0,
      elapsedSeconds: 0,
      maxSpeedKmh: 0,
      totalAirTime: 0,
      driveMode: '4H',
      diffLock: false,
      surface: 'dirt',
      rolloverWarning: false,
      throttle: false,
      brake: false,
    });
  }, []);

  // Re-initialize preview truck when trail changes on Title Menu
  useEffect(() => {
    if (gameState === 'TITLE_MENU') {
      resetStageSimulation(selectedTrailId);
    }
  }, [selectedTrailId, gameState, resetStageSimulation]);

  const startDrive = useCallback(() => {
    resetStageSimulation(selectedTrailId);
    audioEngine.initAndStart();
    audioEngine.setActive(true);
    setGameState('PLAYING');
  }, [resetStageSimulation, selectedTrailId]);

  const restartStage = useCallback(() => {
    resetStageSimulation(selectedTrailId);
    audioEngine.initAndStart();
    audioEngine.setActive(true);
    setGameState('PLAYING');
  }, [resetStageSimulation, selectedTrailId]);

  const backToMenu = useCallback(() => {
    audioEngine.setActive(false);
    resetStageSimulation(selectedTrailId);
    setGameState('TITLE_MENU');
  }, [resetStageSimulation, selectedTrailId]);

  const nextTrail = useCallback(() => {
    const nextIdx = currentTrailIndex + 1;
    if (nextIdx < TRAILS.length) {
      const nextId = TRAILS[nextIdx].id;
      setSelectedTrailId(nextId);
      resetStageSimulation(nextId);
      audioEngine.initAndStart();
      audioEngine.setActive(true);
      setGameState('PLAYING');
    }
  }, [currentTrailIndex, resetStageSimulation]);

  const toggleDriveMode = useCallback(() => {
    const v = vehicleRef.current;
    v.driveMode = v.driveMode === '4H' ? '4L' : '4H';
    audioEngine.playToggleClick(v.driveMode === '4L');
  }, []);

  const toggleDiffLock = useCallback(() => {
    const v = vehicleRef.current;
    v.diffLock = !v.diffLock;
    audioEngine.playToggleClick(v.diffLock);
  }, []);

  const toggleMute = useCallback(() => {
    const next = !audioEngine.isMuted();
    audioEngine.setMuted(next);
    setMuted(next);
  }, []);

  const handlePedalChange = useCallback(
    (control: 'throttle' | 'brake', active: boolean) => {
      inputRef.current[control] = active;
    },
    []
  );

  // Keyboard Listeners
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const key = e.key.toLowerCase();

      if (key === 'd' || e.key === 'ArrowRight') {
        inputRef.current.throttle = true;
      } else if (key === 'a' || e.key === 'ArrowLeft') {
        inputRef.current.brake = true;
      } else if (e.key === ' ') {
        if (stateRef.current === 'PLAYING') {
          e.preventDefault();
          inputRef.current.handbrake = true;
        }
      } else if (e.key === 'Shift' && stateRef.current === 'PLAYING') {
        toggleDriveMode();
      } else if (key === 'e' && stateRef.current === 'PLAYING') {
        toggleDiffLock();
      } else if (key === 'r' && stateRef.current === 'PLAYING') {
        restartStage();
      } else if (key === 'p' || e.key === 'Escape') {
        if (stateRef.current === 'PLAYING') {
          audioEngine.setActive(false);
          setGameState('PAUSED');
        } else if (stateRef.current === 'PAUSED') {
          audioEngine.setActive(true);
          setGameState('PLAYING');
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (key === 'd' || e.key === 'ArrowRight') {
        inputRef.current.throttle = false;
      } else if (key === 'a' || e.key === 'ArrowLeft') {
        inputRef.current.brake = false;
      } else if (e.key === ' ') {
        inputRef.current.handbrake = false;
      }
    };

    const onBlur = () => {
      inputRef.current.throttle = false;
      inputRef.current.brake = false;
      inputRef.current.handbrake = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [restartStage, toggleDiffLock, toggleDriveMode]);

  // Cleanup audio on unmount
  useEffect(() => {
    return () => {
      audioEngine.dispose();
    };
  }, []);

  // Main Animation & Physics Loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let hudSyncAccum = 0;

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const canvas = canvasRef.current;
      if (canvas) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const cssW = canvas.clientWidth;
        const cssH = canvas.clientHeight;
        if (cssW > 0 && cssH > 0) {
          const targetW = Math.floor(cssW * dpr);
          const targetH = Math.floor(cssH * dpr);
          if (canvas.width !== targetW || canvas.height !== targetH) {
            canvas.width = targetW;
            canvas.height = targetH;
          }

          const ctx = canvas.getContext('2d');
          if (ctx) {
            const vehicle = vehicleRef.current;
            const trail = trailRef.current;

            if (stateRef.current === 'PLAYING') {
              vehicle.throttle = inputRef.current.throttle;
              vehicle.brake = inputRef.current.brake;
              vehicle.handbrake = inputRef.current.handbrake;

              const res = stepPhysics(
                vehicle,
                trail,
                fuelCansRef.current,
                particlesRef.current,
                dt
              );
              updateCamera(cameraRef.current, vehicle, cssW, dt);

              audioEngine.updateEngine(
                vehicle.rpmNormalized,
                vehicle.driveMode === '4L',
                vehicle.throttle
              );

              if (res.pickedUpFuel) {
                audioEngine.playFuelPickup();
              }

              if (res.completed) {
                audioEngine.setActive(false);
                audioEngine.playStageComplete();
                setRecords((prev) => {
                  const prevRec = prev[trail.id];
                  const best =
                    prevRec?.bestTimeSeconds != null
                      ? Math.min(prevRec.bestTimeSeconds, vehicle.elapsedSeconds)
                      : vehicle.elapsedSeconds;
                  const next = {
                    ...prev,
                    [trail.id]: {
                      completed: true,
                      bestTimeSeconds: best,
                    },
                  };
                  saveRecords(next);
                  return next;
                });
                setGameState('STAGE_COMPLETE');
              } else if (res.gameOverReason) {
                audioEngine.setActive(false);
                setGameOverReason(res.gameOverReason);
                setGameState('GAME_OVER');
              }

              // Sync HUD at ~20Hz to avoid excessive React re-renders
              hudSyncAccum += dt;
              if (hudSyncAccum >= 0.05 || res.completed || res.gameOverReason) {
                hudSyncAccum = 0;
                setHud({
                  speedKmh: vehicle.currentSpeedKmh,
                  slopeDeg: vehicle.slopeDeg,
                  fuel: vehicle.fuel,
                  distanceMeters: vehicle.distanceMeters,
                  elapsedSeconds: vehicle.elapsedSeconds,
                  maxSpeedKmh: vehicle.maxSpeedKmh,
                  totalAirTime: vehicle.totalAirTime,
                  driveMode: vehicle.driveMode,
                  diffLock: vehicle.diffLock,
                  surface: vehicle.rearWheel.surface,
                  rolloverWarning: vehicle.rolloverTimer > 0.2,
                  throttle: vehicle.throttle,
                  brake: vehicle.brake,
                });
              }
            } else {
              // Gentle camera fit when on menu or paused
              updateCamera(cameraRef.current, vehicle, cssW, dt);
            }

            ctx.save();
            ctx.scale(dpr, dpr);
            renderGameScene(
              ctx,
              cssW,
              cssH,
              cameraRef.current,
              trail,
              vehicle,
              colorRef.current,
              fuelCansRef.current,
              particlesRef.current,
              now / 1000
            );
            ctx.restore();
          }
        }
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <div className="h-screen w-screen flex flex-col bg-[#111418] text-slate-100 overflow-hidden">
      {/* Top Bar Contract: [Brand title] — [Concise nav links] — [1 primary action] */}
      <header className="h-14 shrink-0 px-4 md:px-6 border-b border-white/10 bg-[#14181F] flex items-center justify-between gap-8">
        <button
          type="button"
          onClick={backToMenu}
          className="font-display text-xl md:text-2xl font-bold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer"
        >
          Hilux 2026: Overland
        </button>

        <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-slate-400">
          {TRAILS.map((t) => {
            const active = t.id === selectedTrailId;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setSelectedTrailId(t.id);
                  if (gameState !== 'TITLE_MENU') {
                    audioEngine.setActive(false);
                    setGameState('TITLE_MENU');
                  }
                }}
                className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer pb-0.5 border-b ${
                  active
                    ? 'text-white border-red-500'
                    : 'border-transparent hover:text-slate-200'
                }`}
              >
                {t.name}
              </button>
            );
          })}
        </nav>

        <div className="shrink-0">
          {gameState === 'PLAYING' ? (
            <button
              type="button"
              onClick={() => {
                audioEngine.setActive(false);
                setGameState('PAUSED');
              }}
              className="px-4 py-2 rounded-lg bg-[#222833] hover:bg-[#2C3442] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              Pause
            </button>
          ) : gameState === 'PAUSED' ? (
            <button
              type="button"
              onClick={() => {
                audioEngine.setActive(true);
                setGameState('PLAYING');
              }}
              className="px-4 py-2 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              Resume
            </button>
          ) : (
            <button
              type="button"
              onClick={startDrive}
              className="px-4 py-2 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              Start Drive
            </button>
          )}
        </div>
      </header>

      {/* Main Interactive Viewport */}
      <main className="relative flex-1 min-h-0 w-full overflow-hidden">
        <canvas
          ref={canvasRef}
          className="block w-full h-full"
          aria-label="Toyota Hilux 2026 off-road trail canvas"
        />

        {gameState === 'TITLE_MENU' && (
          <TitleMenu
            trails={TRAILS}
            selectedTrailId={selectedTrailId}
            onSelectTrail={setSelectedTrailId}
            colors={TRUCK_COLORS}
            selectedColorId={selectedColorId}
            onSelectColor={setSelectedColorId}
            records={records}
            onStartGame={startDrive}
          />
        )}

        <GameHud
          gameState={gameState}
          trail={selectedTrail}
          hud={hud}
          gameOverReason={gameOverReason}
          muted={muted}
          onToggleMute={toggleMute}
          onToggleDriveMode={toggleDriveMode}
          onToggleDiffLock={toggleDiffLock}
          onPause={() => {
            audioEngine.setActive(false);
            setGameState('PAUSED');
          }}
          onResume={() => {
            audioEngine.setActive(true);
            setGameState('PLAYING');
          }}
          onRestart={restartStage}
          onBackToMenu={backToMenu}
          onNextTrail={nextTrail}
          hasNextTrail={currentTrailIndex < TRAILS.length - 1}
          onPedalChange={handlePedalChange}
        />
      </main>
    </div>
  );
}
