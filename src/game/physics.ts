import { getTerrainHeight, sampleTerrain } from './trails';
import {
  FuelCan,
  GameOverReason,
  Particle,
  SurfaceType,
  TrailConfig,
  VehicleState,
} from './types';

const GRAVITY = 10.5;
const MASS = 2150;
const INERTIA = 3450;

const WHEEL_RADIUS = 0.43;
const REAR_OFFSET_X = -1.52;
const FRONT_OFFSET_X = 1.60;
const MOUNT_OFFSET_Y = -0.18;

const REST_LENGTH = 0.56;
const MIN_LENGTH = 0.16;
const MAX_LENGTH = 0.62;

const SPRING_K = 78000;
const DAMPER_C = 11500;
const BUMP_STOP_K = 260000;

export function createInitialVehicle(trail: TrailConfig): VehicleState {
  const startX = 8;
  const groundY = getTerrainHeight(trail, startX);
  return {
    x: startX,
    y: groundY + 0.95,
    vx: 0,
    vy: 0,
    angle: 0,
    omega: 0,
    rearWheel: {
      offsetX: REAR_OFFSET_X,
      offsetY: MOUNT_OFFSET_Y,
      radius: WHEEL_RADIUS,
      compression: 0.12,
      length: 0.44,
      rotation: 0,
      angularVel: 0,
      grounded: true,
      surface: 'dirt',
      slip: 0,
      worldX: startX + REAR_OFFSET_X,
      worldY: groundY + WHEEL_RADIUS,
    },
    frontWheel: {
      offsetX: FRONT_OFFSET_X,
      offsetY: MOUNT_OFFSET_Y,
      radius: WHEEL_RADIUS,
      compression: 0.12,
      length: 0.44,
      rotation: 0,
      angularVel: 0,
      grounded: true,
      surface: 'dirt',
      slip: 0,
      worldX: startX + FRONT_OFFSET_X,
      worldY: groundY + WHEEL_RADIUS,
    },
    driveMode: '4H',
    diffLock: false,
    throttle: false,
    brake: false,
    handbrake: false,
    fuel: 100,
    maxSpeedKmh: 0,
    currentSpeedKmh: 0,
    slopeDeg: 0,
    airTime: 0,
    totalAirTime: 0,
    rolloverTimer: 0,
    roofContact: false,
    distanceMeters: 0,
    elapsedSeconds: 0,
    rpmNormalized: 0.12,
  };
}

function getSurfaceParams(
  surface: SurfaceType,
  diffLock: boolean
): { grip: number; rollingDrag: number } {
  switch (surface) {
    case 'rock':
      return { grip: diffLock ? 1.24 : 1.12, rollingDrag: 140 };
    case 'mud':
      return { grip: diffLock ? 0.84 : 0.46, rollingDrag: diffLock ? 950 : 1450 };
    case 'sand':
      return { grip: diffLock ? 0.88 : 0.74, rollingDrag: 680 };
    case 'dirt':
    default:
      return { grip: diffLock ? 1.05 : 0.96, rollingDrag: 220 };
  }
}

export interface PhysicsStepResult {
  completed: boolean;
  gameOverReason: GameOverReason | null;
  pickedUpFuel: boolean;
}

export function stepPhysics(
  vehicle: VehicleState,
  trail: TrailConfig,
  fuelCans: FuelCan[],
  particles: Particle[],
  dt: number
): PhysicsStepResult {
  const clampedDt = Math.min(dt, 0.05);
  const subSteps = 4;
  const subDt = clampedDt / subSteps;

  let pickedUpFuel = false;
  vehicle.elapsedSeconds += clampedDt;

  for (let step = 0; step < subSteps; step++) {
    let totalFx = 0;
    let totalFy = -MASS * GRAVITY;
    let totalTorque = 0;

    const cosA = Math.cos(vehicle.angle);
    const sinA = Math.sin(vehicle.angle);

    // Local down vector in world space: (0, -1) rotated by angle
    const downX = sinA;
    const downY = -cosA;

    const wheels = [vehicle.rearWheel, vehicle.frontWheel];
    let groundedCount = 0;

    for (const w of wheels) {
      // Mount position in world space
      const rx = w.offsetX * cosA - w.offsetY * sinA;
      const ry = w.offsetX * sinA + w.offsetY * cosA;
      const mountX = vehicle.x + rx;
      const mountY = vehicle.y + ry;

      // Mount velocity in world space: v + omega x r
      const mountVx = vehicle.vx - vehicle.omega * ry;
      const mountVy = vehicle.vy + vehicle.omega * rx;

      // Sample across bottom arc of the tire to roll over rock steps smoothly
      const arcOffsets = [-0.28, -0.14, 0, 0.14, 0.28];
      let bestL = MAX_LENGTH + 1;
      let contactX = mountX + downX * REST_LENGTH;
      let contactSurface: SurfaceType = 'dirt';
      let contactNx = 0;
      let contactNy = 1;

      const safeDownY = downY < -0.22 ? downY : -0.22;

      for (const dx of arcOffsets) {
        const dyTire = Math.sqrt(
          Math.max(0, w.radius * w.radius - dx * dx)
        );
        const probeX = mountX + downX * (REST_LENGTH * 0.7) + dx;
        const sample = sampleTerrain(trail, probeX);
        const targetHubY = sample.y + dyTire;
        const reqL = (mountY - targetHubY) / -safeDownY;

        if (reqL < bestL) {
          bestL = reqL;
          contactX = probeX;
          contactSurface = sample.surface;
          contactNx = sample.nx;
          contactNy = sample.ny;
        }
      }

      w.surface = contactSurface;

      if (bestL <= MAX_LENGTH) {
        w.grounded = true;
        groundedCount++;

        const clampedL = Math.max(MIN_LENGTH, bestL);
        const prevL = w.length;
        w.length = clampedL;
        w.compression = Math.max(0, REST_LENGTH - clampedL);

        // Suspension spring + damper force along terrain normal
        const springDisp = Math.max(0, REST_LENGTH - clampedL);
        const velAlongUp = mountVx * contactNx + mountVy * contactNy;
        let normalForce = SPRING_K * springDisp - DAMPER_C * velAlongUp;

        if (bestL < MIN_LENGTH) {
          normalForce += BUMP_STOP_K * (MIN_LENGTH - bestL);
        }
        normalForce = Math.max(0, normalForce);

        // Apply normal force at wheel mount
        const fnx = contactNx * normalForce;
        const fny = contactNy * normalForce;
        totalFx += fnx;
        totalFy += fny;
        totalTorque += rx * fny - ry * fnx;

        // Tangent along terrain pointing right
        const tx = contactNy;
        const ty = -contactNx;
        const vTan = mountVx * tx + mountVy * ty;

        const { grip, rollingDrag } = getSurfaceParams(
          contactSurface,
          vehicle.diffLock
        );

        const is4L = vehicle.driveMode === '4L';
        const maxSpeed = is4L ? 12.2 : 25.5; // m/s
        const baseDriveForce = is4L ? 10800 : 6200;

        let driveForce = 0;
        const hasFuel = vehicle.fuel > 0;

        if (vehicle.handbrake) {
          // Strong lock braking
          driveForce = -Math.sign(vTan) * Math.min(Math.abs(vTan) * 9000, 9500);
        } else if (vehicle.throttle && hasFuel) {
          const speedRatio = Math.max(0, vTan / maxSpeed);
          const torqueCurve = Math.max(0, 1 - Math.pow(speedRatio, 1.55));
          driveForce = baseDriveForce * torqueCurve;
          // Anti-rollback assist in 4L
          if (vTan < 0) {
            driveForce = baseDriveForce * 1.15;
          }
        } else if (vehicle.brake) {
          if (vTan > 0.6) {
            // Forward braking
            driveForce = -7800;
          } else if (hasFuel) {
            // Reverse gear
            const revRatio = Math.max(0, -vTan / 9.5);
            driveForce = -4600 * Math.max(0, 1 - revRatio);
          }
        } else {
          // Engine braking (stronger in 4L for steep descents)
          const engineBrakeCoeff = is4L ? 1450 : 380;
          driveForce = -vTan * engineBrakeCoeff;
        }

        // Rolling resistance from mud/sand/dirt
        const dragForce = -Math.sign(vTan) * Math.min(Math.abs(vTan) * 800, rollingDrag);

        // Traction limit based on normal force & surface
        const maxTraction = Math.max(2400, normalForce * grip * 1.18);
        const netTanForce = Math.max(
          -maxTraction,
          Math.min(maxTraction, driveForce + dragForce)
        );

        w.slip = Math.max(0, Math.abs(driveForce) - maxTraction) / 6000;

        const ftx = tx * netTanForce;
        const fty = ty * netTanForce;
        totalFx += ftx;
        totalFy += fty;
        totalTorque += rx * fty - ry * ftx;

        // Wheel angular spin
        const targetAngularVel = -vTan / w.radius;
        const spinBoost =
          vehicle.throttle && hasFuel && w.slip > 0.1 ? -w.slip * 12 : 0;
        w.angularVel = targetAngularVel + spinBoost;
        w.rotation += w.angularVel * subDt;

        // Smooth wheel position for renderer
        w.worldX = mountX + downX * clampedL;
        w.worldY = mountY + downY * clampedL;

        // Impact thud check
        if (prevL > MAX_LENGTH - 0.02 && velAlongUp < -3.5 && particles.length < 180) {
          spawnSurfaceParticles(
            particles,
            contactX,
            w.worldY - w.radius * 0.8,
            contactSurface,
            trail,
            6,
            vTan
          );
        }
      } else {
        w.grounded = false;
        w.length = Math.min(MAX_LENGTH, w.length + 2.4 * subDt);
        w.compression = 0;
        w.slip = 0;
        if (vehicle.throttle && vehicle.fuel > 0) {
          w.angularVel = Math.max(-42, w.angularVel - 35 * subDt);
        } else if (vehicle.brake) {
          w.angularVel *= 0.9;
        } else {
          w.angularVel *= 0.992;
        }
        w.rotation += w.angularVel * subDt;
        w.worldX = mountX + downX * w.length;
        w.worldY = mountY + downY * w.length;
      }
    }

    // Airborne pitch stabilization & control
    if (groundedCount === 0) {
      if (vehicle.throttle && vehicle.fuel > 0) {
        totalTorque += 3800; // Nose up
      } else if (vehicle.brake) {
        totalTorque -= 3800; // Nose down
      }
      // Subtle aerodynamic angular damping
      totalTorque -= vehicle.omega * 900;
    } else {
      // Chassis pitch damping when wheels are planted
      totalTorque -= vehicle.omega * 1650;
    }

    // Cab / Roof collision & Rollover detection
    const roofPoints = [
      { lx: -0.75, ly: 0.78 },
      { lx: 0.45, ly: 0.78 },
      { lx: 2.35, ly: 0.25 }, // front bumper tip
      { lx: -2.45, ly: 0.25 }, // rear bumper tip
    ];

    let roofHit = false;
    for (let i = 0; i < roofPoints.length; i++) {
      const pt = roofPoints[i];
      const rx = pt.lx * cosA - pt.ly * sinA;
      const ry = pt.lx * sinA + pt.ly * cosA;
      const wx = vehicle.x + rx;
      const wy = vehicle.y + ry;
      const terrain = sampleTerrain(trail, wx);

      if (wy < terrain.y) {
        const pen = terrain.y - wy;
        const pvx = vehicle.vx - vehicle.omega * ry;
        const pvy = vehicle.vy + vehicle.omega * rx;
        const vn = pvx * terrain.nx + pvy * terrain.ny;

        const fNorm = Math.max(0, pen * 165000 - vn * 14000);
        const fnx = terrain.nx * fNorm;
        const fny = terrain.ny * fNorm;

        totalFx += fnx;
        totalFy += fny;
        totalTorque += rx * fny - ry * fnx;

        // Body scrape friction
        const tx = terrain.ny;
        const ty = -terrain.nx;
        const vt = pvx * tx + pvy * ty;
        const fScrap = -vt * 3800;
        totalFx += tx * fScrap;
        totalFy += ty * fScrap;

        if (i < 2) {
          roofHit = true;
        }
      }
    }
    vehicle.roofContact = roofHit;

    // Aerodynamic drag
    totalFx -= vehicle.vx * Math.abs(vehicle.vx) * 1.15;
    totalFy -= vehicle.vy * Math.abs(vehicle.vy) * 0.85;

    // Prevent driving backwards behind launch barrier
    if (vehicle.x < 3 && vehicle.vx < 0) {
      vehicle.x = 3;
      vehicle.vx = 0;
    }

    // Integrate linear and angular velocity
    vehicle.vx += (totalFx / MASS) * subDt;
    vehicle.vy += (totalFy / MASS) * subDt;
    vehicle.omega += (totalTorque / INERTIA) * subDt;

    // Clamp extreme angular velocity for stability
    vehicle.omega = Math.max(-5.5, Math.min(5.5, vehicle.omega));

    vehicle.x += vehicle.vx * subDt;
    vehicle.y += vehicle.vy * subDt;
    vehicle.angle += vehicle.omega * subDt;
  }

  // Normalize angle to [-PI, PI]
  while (vehicle.angle > Math.PI) vehicle.angle -= Math.PI * 2;
  while (vehicle.angle < -Math.PI) vehicle.angle += Math.PI * 2;

  // Derived telemetry
  const speedMs = Math.hypot(vehicle.vx, vehicle.vy);
  const speedKmh = Math.round(speedMs * 3.6);
  vehicle.currentSpeedKmh = speedKmh;
  if (speedKmh > vehicle.maxSpeedKmh) {
    vehicle.maxSpeedKmh = speedKmh;
  }

  const centerTerrain = sampleTerrain(trail, vehicle.x);
  vehicle.slopeDeg = Math.round((centerTerrain.slopeRad * 180) / Math.PI);
  vehicle.distanceMeters = Math.max(0, Math.round(vehicle.x - 8));

  // Air time tracking
  if (!vehicle.frontWheel.grounded && !vehicle.rearWheel.grounded) {
    vehicle.airTime += clampedDt;
    vehicle.totalAirTime += clampedDt;
  } else {
    vehicle.airTime = 0;
  }

  // Fuel consumption
  const burnRate = vehicle.throttle
    ? vehicle.driveMode === '4L'
      ? 2.25
      : 1.75
    : vehicle.brake
      ? 0.9
      : 0.25;
  vehicle.fuel = Math.max(0, vehicle.fuel - burnRate * clampedDt);

  // RPM simulation for audio & gauge
  const targetRpm = vehicle.fuel <= 0
    ? 0
    : vehicle.throttle
      ? Math.min(1, 0.35 + (speedMs / (vehicle.driveMode === '4L' ? 12 : 25)) * 0.65)
      : Math.min(0.45, 0.14 + (speedMs / 30) * 0.25);
  vehicle.rpmNormalized += (targetRpm - vehicle.rpmNormalized) * Math.min(1, clampedDt * 8);

  // Spawn continuous tire particles when moving or spinning
  if (Math.random() < 0.65 && particles.length < 180) {
    for (const w of [vehicle.rearWheel, vehicle.frontWheel]) {
      if (w.grounded && (Math.abs(vehicle.vx) > 2.2 || w.slip > 0.18)) {
        spawnSurfaceParticles(
          particles,
          w.worldX - 0.15,
          w.worldY - w.radius * 0.88,
          w.surface,
          trail,
          w.surface === 'mud' ? 2 : 1,
          vehicle.vx
        );
      }
    }
  }

  // Update existing particles
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx * clampedDt;
    p.y += p.vy * clampedDt;
    p.vy -= (p.kind === 'dust' ? 0.6 : 8.5) * clampedDt;
    p.life -= clampedDt;
    if (p.life <= 0) {
      particles.splice(i, 1);
    }
  }

  // Fuel can pickups
  for (const can of fuelCans) {
    if (!can.collected && Math.abs(vehicle.x - can.x) < 2.3) {
      const canY = getTerrainHeight(trail, can.x) + 0.85;
      if (Math.abs(vehicle.y - canY) < 2.2) {
        can.collected = true;
        vehicle.fuel = Math.min(100, vehicle.fuel + 34);
        pickedUpFuel = true;
      }
    }
  }

  // Check Rollover
  const upsideDown = Math.cos(vehicle.angle) < -0.2;
  if (vehicle.roofContact || (upsideDown && speedMs < 1.2)) {
    vehicle.rolloverTimer += clampedDt;
  } else {
    vehicle.rolloverTimer = Math.max(0, vehicle.rolloverTimer - clampedDt * 2);
  }

  if (vehicle.rolloverTimer >= 1.15) {
    return {
      completed: false,
      gameOverReason: 'ROLLOVER',
      pickedUpFuel,
    };
  }

  // Check Out of Fuel (only end when coasted to near-stop)
  if (vehicle.fuel <= 0 && speedMs < 0.45 && Math.abs(vehicle.slopeDeg) < 8) {
    return {
      completed: false,
      gameOverReason: 'OUT_OF_FUEL',
      pickedUpFuel,
    };
  }
  if (vehicle.fuel <= 0 && speedMs < 0.25 && vehicle.elapsedSeconds > 3) {
    return {
      completed: false,
      gameOverReason: 'OUT_OF_FUEL',
      pickedUpFuel,
    };
  }

  // Check Finish
  if (vehicle.x >= trail.lengthMeters) {
    return {
      completed: true,
      gameOverReason: null,
      pickedUpFuel,
    };
  }

  return {
    completed: false,
    gameOverReason: null,
    pickedUpFuel,
  };
}

function spawnSurfaceParticles(
  particles: Particle[],
  x: number,
  y: number,
  surface: SurfaceType,
  trail: TrailConfig,
  count: number,
  vxRef: number
): void {
  for (let i = 0; i < count; i++) {
    const kind =
      surface === 'mud' ? 'mud' : surface === 'rock' ? 'rock' : 'dust';
    const color =
      surface === 'mud'
        ? trail.palette.crustMud
        : surface === 'rock'
          ? trail.palette.crustRock
          : surface === 'sand'
            ? trail.palette.crustSand
            : trail.palette.crustDirt;

    particles.push({
      x: x + (Math.random() - 0.5) * 0.25,
      y: y + Math.random() * 0.12,
      vx: -vxRef * 0.35 + (Math.random() - 0.6) * 2.4,
      vy: 1.2 + Math.random() * (kind === 'mud' ? 3.2 : 1.6),
      size: kind === 'dust' ? 0.16 + Math.random() * 0.22 : 0.06 + Math.random() * 0.08,
      life: kind === 'dust' ? 0.55 + Math.random() * 0.35 : 0.35 + Math.random() * 0.25,
      maxLife: 0.75,
      color,
      kind,
    });
  }
}
