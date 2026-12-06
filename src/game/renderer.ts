import { getSurfaceAt, getTerrainHeight } from './trails';
import {
  FuelCan,
  Particle,
  SurfaceType,
  TrailConfig,
  TruckColorOption,
  VehicleState,
} from './types';

export interface CameraState {
  x: number;
  y: number;
  pxPerMeter: number;
}

export function createCamera(vehicle: VehicleState, width: number): CameraState {
  const pxPerMeter = Math.max(24, Math.min(44, width / 32));
  return {
    x: vehicle.x + 3.2,
    y: vehicle.y + 1.2,
    pxPerMeter,
  };
}

export function updateCamera(
  cam: CameraState,
  vehicle: VehicleState,
  width: number,
  dt: number
): void {
  const targetScale = Math.max(24, Math.min(44, width / 32));
  cam.pxPerMeter += (targetScale - cam.pxPerMeter) * Math.min(1, dt * 4);

  const lookAhead = Math.min(5.5, Math.max(1.8, vehicle.vx * 0.24 + 2.4));
  const targetX = vehicle.x + lookAhead;
  const targetY = vehicle.y + 1.1;

  const smooth = 1 - Math.exp(-6.5 * dt);
  cam.x += (targetX - cam.x) * smooth;
  cam.y += (targetY - cam.y) * smooth;
}

function toScreenX(worldX: number, cam: CameraState, width: number): number {
  return width * 0.34 + (worldX - cam.x) * cam.pxPerMeter;
}

function toScreenY(worldY: number, cam: CameraState, height: number): number {
  return height * 0.58 - (worldY - cam.y) * cam.pxPerMeter;
}

export function renderGameScene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  cam: CameraState,
  trail: TrailConfig,
  vehicle: VehicleState,
  truckColor: TruckColorOption,
  fuelCans: FuelCan[],
  particles: Particle[],
  timeSec: number
): void {
  ctx.clearRect(0, 0, width, height);

  drawSkyAndMountains(ctx, width, height, cam, trail);
  drawTerrain(ctx, width, height, cam, trail);
  drawTrailMarkersAndFinish(ctx, width, height, cam, trail, fuelCans, timeSec);
  drawParticles(ctx, width, height, cam, particles);
  drawHilux2026(ctx, width, height, cam, vehicle, truckColor);
}

function drawSkyAndMountains(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  cam: CameraState,
  trail: TrailConfig
): void {
  const { palette } = trail;
  const skyGrad = ctx.createLinearGradient(0, 0, 0, height * 0.85);
  skyGrad.addColorStop(0, palette.skyTop);
  skyGrad.addColorStop(0.55, palette.skyMid);
  skyGrad.addColorStop(1, palette.skyHorizon);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, height);

  // Sun disc + atmospheric halo
  const sunX = width * 0.76 - cam.x * 0.03;
  const sunY = height * 0.24;
  const glow = ctx.createRadialGradient(sunX, sunY, 12, sunX, sunY, 160);
  glow.addColorStop(0, palette.sunColor);
  glow.addColorStop(0.25, palette.sunGlow);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 160, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = palette.sunColor;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 24, 0, Math.PI * 2);
  ctx.fill();

  // Far mountain ridge (parallax 0.08)
  ctx.fillStyle = palette.ridgeFar;
  ctx.beginPath();
  ctx.moveTo(0, height);
  const farOffset = cam.x * 0.08;
  for (let sx = 0; sx <= width + 24; sx += 24) {
    const wx = sx * 0.04 + farOffset;
    const ridgeH =
      height * 0.52 -
      (Math.sin(wx * 0.22 + trail.seed) * 46 +
        Math.cos(wx * 0.51 + trail.seed) * 24 +
        Math.sin(wx * 0.09) * 32);
    ctx.lineTo(sx, ridgeH);
  }
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fill();

  // Mid ridge (parallax 0.22)
  ctx.fillStyle = palette.ridgeMid;
  ctx.beginPath();
  ctx.moveTo(0, height);
  const midOffset = cam.x * 0.22;
  for (let sx = 0; sx <= width + 20; sx += 20) {
    const wx = sx * 0.035 + midOffset;
    const ridgeH =
      height * 0.65 -
      (Math.sin(wx * 0.31 + trail.seed * 1.4) * 34 +
        Math.cos(wx * 0.68) * 16);
    ctx.lineTo(sx, ridgeH);
  }
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fill();
}

function getCrustColor(surface: SurfaceType, trail: TrailConfig): string {
  switch (surface) {
    case 'rock':
      return trail.palette.crustRock;
    case 'mud':
      return trail.palette.crustMud;
    case 'sand':
      return trail.palette.crustSand;
    case 'dirt':
    default:
      return trail.palette.crustDirt;
  }
}

function drawTerrain(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  cam: CameraState,
  trail: TrailConfig
): void {
  const leftWorldX = cam.x - (width * 0.34) / cam.pxPerMeter - 2;
  const rightWorldX = cam.x + (width * 0.66) / cam.pxPerMeter + 2;
  const stepMeters = 0.45;

  const points: { sx: number; sy: number; wx: number; wy: number; surface: SurfaceType }[] = [];
  for (let wx = Math.floor(leftWorldX); wx <= rightWorldX + stepMeters; wx += stepMeters) {
    const wy = getTerrainHeight(trail, wx);
    points.push({
      sx: toScreenX(wx, cam, width),
      sy: toScreenY(wy, cam, height),
      wx,
      wy,
      surface: getSurfaceAt(trail, wx),
    });
  }

  if (points.length < 2) return;

  // Deep subterranean earth fill
  const earthGrad = ctx.createLinearGradient(0, height * 0.45, 0, height);
  earthGrad.addColorStop(0, trail.palette.earthMid);
  earthGrad.addColorStop(1, trail.palette.earthDeep);
  ctx.fillStyle = earthGrad;

  ctx.beginPath();
  ctx.moveTo(points[0].sx, points[0].sy);
  for (let i = 1; i < points.length; i++) {
    ctx.lineTo(points[i].sx, points[i].sy);
  }
  ctx.lineTo(points[points.length - 1].sx, height + 40);
  ctx.lineTo(points[0].sx, height + 40);
  ctx.closePath();
  ctx.fill();

  // Subtle geological strata bands
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.18)';
  ctx.lineWidth = 3;
  for (const depth of [1.2, 2.8]) {
    ctx.beginPath();
    for (let i = 0; i < points.length; i++) {
      const sy = points[i].sy + depth * cam.pxPerMeter;
      if (i === 0) ctx.moveTo(points[i].sx, sy);
      else ctx.lineTo(points[i].sx, sy);
    }
    ctx.stroke();
  }

  // Surface-specific top crust ribbon
  const crustThickness = Math.max(8, cam.pxPerMeter * 0.28);
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    ctx.strokeStyle = getCrustColor(p0.surface, trail);
    ctx.lineWidth = crustThickness;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(p0.sx, p0.sy + crustThickness * 0.35);
    ctx.lineTo(p1.sx, p1.sy + crustThickness * 0.35);
    ctx.stroke();

    // Gloss sheen on mud pits or bright highlight on rock/sand
    if (p0.surface === 'mud') {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(p0.sx, p0.sy + 2);
      ctx.lineTo(p1.sx, p1.sy + 2);
      ctx.stroke();
    } else if (p0.surface === 'rock') {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(p0.sx, p0.sy + 1);
      ctx.lineTo(p1.sx, p1.sy + 1);
      ctx.stroke();
    }
  }
}

function drawTrailMarkersAndFinish(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  cam: CameraState,
  trail: TrailConfig,
  fuelCans: FuelCan[],
  timeSec: number
): void {
  const px = cam.pxPerMeter;

  // Distance posts every 200m
  for (let m = 200; m < trail.lengthMeters; m += 200) {
    const wx = m + 8;
    const sx = toScreenX(wx, cam, width);
    if (sx < -80 || sx > width + 80) continue;
    const wy = getTerrainHeight(trail, wx);
    const sy = toScreenY(wy, cam, height);

    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx, sy - px * 1.45);
    ctx.stroke();

    ctx.fillStyle = '#1E293B';
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 1.5;
    ctx.fillRect(sx - 24, sy - px * 1.95, 48, 20);
    ctx.strokeRect(sx - 24, sy - px * 1.95, 48, 20);

    ctx.fillStyle = '#F8FAFC';
    ctx.font = '700 11px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${m}m`, sx, sy - px * 1.95 + 10);
  }

  // Fuel Jerrycans
  for (const can of fuelCans) {
    if (can.collected) continue;
    const sx = toScreenX(can.x, cam, width);
    if (sx < -60 || sx > width + 60) continue;
    const wy = getTerrainHeight(trail, can.x) + 0.72 + Math.sin(timeSec * 3.5 + can.id) * 0.1;
    const sy = toScreenY(wy, cam, height);

    const w = px * 0.68;
    const h = px * 0.84;

    ctx.save();
    ctx.translate(sx, sy);

    // Subtle warm halo
    ctx.fillStyle = 'rgba(220, 38, 38, 0.18)';
    ctx.beginPath();
    ctx.arc(0, 0, w * 0.95, 0, Math.PI * 2);
    ctx.fill();

    // Jerrycan body
    ctx.fillStyle = '#DC2626';
    ctx.strokeStyle = '#FEE2E2';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-w / 2, -h / 2, w, h, 4);
    ctx.fill();
    ctx.stroke();

    // Handle cutout + cap
    ctx.fillStyle = '#111418';
    ctx.fillRect(-w * 0.25, -h * 0.36, w * 0.35, h * 0.14);
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(w * 0.16, -h * 0.56, w * 0.22, h * 0.12);

    // Cross embossed mark
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-w * 0.24, -h * 0.05);
    ctx.lineTo(w * 0.24, h * 0.32);
    ctx.moveTo(w * 0.24, -h * 0.05);
    ctx.lineTo(-w * 0.24, h * 0.32);
    ctx.stroke();

    ctx.restore();
  }

  // Finish Line Arch
  const finX = trail.lengthMeters + 8;
  const finSx = toScreenX(finX, cam, width);
  if (finSx > -150 && finSx < width + 150) {
    const finWy = getTerrainHeight(trail, finX);
    const finSy = toScreenY(finWy, cam, height);
    const archH = px * 3.8;

    ctx.fillStyle = '#1E293B';
    ctx.fillRect(finSx - 5, finSy - archH, 10, archH);

    // Checkered flag banner
    const bannerW = px * 2.2;
    const bannerH = px * 0.9;
    ctx.fillStyle = '#DC2626';
    ctx.fillRect(finSx, finSy - archH, bannerW, bannerH);

    ctx.fillStyle = '#F8FAFC';
    ctx.font = '700 13px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('FINISH', finSx + bannerW * 0.5, finSy - archH + bannerH * 0.5);
  }
}

function drawParticles(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  cam: CameraState,
  particles: Particle[]
): void {
  for (const p of particles) {
    const sx = toScreenX(p.x, cam, width);
    const sy = toScreenY(p.y, cam, height);
    const alpha = Math.max(0, Math.min(1, p.life / p.maxLife));
    ctx.globalAlpha = p.kind === 'dust' ? alpha * 0.55 : alpha * 0.9;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(sx, sy, p.size * cam.pxPerMeter, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/**
 * Draws the 2026 Toyota Hilux Double Cab 4x4 with real-time suspension struts,
 * rotating knobby AT tires, octagonal front grille, LED C-clamp DRLs, and gear rack.
 */
export function drawHilux2026(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  cam: CameraState,
  vehicle: VehicleState,
  color: TruckColorOption
): void {
  const px = cam.pxPerMeter;
  const cx = toScreenX(vehicle.x, cam, width);
  const cy = toScreenY(vehicle.y, cam, height);

  // 1. Suspension struts & control arms (drawn behind tires)
  const wheels = [vehicle.rearWheel, vehicle.frontWheel];
  for (const w of wheels) {
    const cosA = Math.cos(vehicle.angle);
    const sinA = Math.sin(vehicle.angle);
    const mountWorldX = vehicle.x + w.offsetX * cosA - w.offsetY * sinA;
    const mountWorldY = vehicle.y + w.offsetX * sinA + w.offsetY * cosA;

    const msx = toScreenX(mountWorldX, cam, width);
    const msy = toScreenY(mountWorldY, cam, height);
    const wsx = toScreenX(w.worldX, cam, width);
    const wsy = toScreenY(w.worldY, cam, height);

    // Control arm link
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = Math.max(3, px * 0.11);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx, cy + px * 0.14);
    ctx.lineTo(wsx, wsy);
    ctx.stroke();

    // Coilover shock body + red spring
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = Math.max(3, px * 0.09);
    ctx.beginPath();
    ctx.moveTo(msx, msy);
    ctx.lineTo(wsx, wsy);
    ctx.stroke();

    ctx.strokeStyle = '#DC2626';
    ctx.lineWidth = Math.max(2, px * 0.055);
    ctx.setLineDash([px * 0.08, px * 0.06]);
    ctx.beginPath();
    ctx.moveTo(msx, msy);
    ctx.lineTo(wsx, wsy);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // 2. Hilux 2026 Double-Cab Body
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-vehicle.angle); // Canvas Y is downward, physics angle is +nose-up

  const m = px; // 1 meter in pixels

  // Undercarriage frame rail & front skid plate
  ctx.fillStyle = '#181C22';
  ctx.fillRect(-2.35 * m, 0.12 * m, 4.7 * m, 0.2 * m);

  // Silver aluminum front skid plate (bash plate)
  ctx.fillStyle = '#94A3B8';
  ctx.beginPath();
  ctx.moveTo(1.95 * m, 0.25 * m);
  ctx.lineTo(2.58 * m, 0.06 * m);
  ctx.lineTo(2.58 * m, 0.17 * m);
  ctx.lineTo(2.05 * m, 0.34 * m);
  ctx.closePath();
  ctx.fill();

  // Rear pickup bed & cabin main silhouette
  ctx.fillStyle = color.body;
  ctx.beginPath();
  // Rear bumper corner
  ctx.moveTo(-2.52 * m, 0.12 * m);
  ctx.lineTo(-2.55 * m, -0.34 * m);
  // Bed top rail
  ctx.lineTo(-0.56 * m, -0.36 * m);
  // C-pillar slope up to cabin roof
  ctx.lineTo(-0.34 * m, -0.84 * m);
  // Roofline
  ctx.lineTo(0.84 * m, -0.84 * m);
  // A-pillar windshield rake
  ctx.lineTo(1.42 * m, -0.36 * m);
  // 2026 Hilux sculpted muscular hood
  ctx.lineTo(2.48 * m, -0.28 * m);
  // Bold vertical 2026 front fascia
  ctx.lineTo(2.60 * m, -0.10 * m);
  ctx.lineTo(2.56 * m, 0.16 * m);
  // Front overhang underside
  ctx.lineTo(2.08 * m, 0.20 * m);
  // Front wheel arch cutout
  ctx.lineTo(1.96 * m, -0.14 * m);
  ctx.lineTo(1.24 * m, -0.14 * m);
  ctx.lineTo(1.12 * m, 0.20 * m);
  // Rocker panel
  ctx.lineTo(-1.04 * m, 0.20 * m);
  // Rear wheel arch cutout
  ctx.lineTo(-1.16 * m, -0.14 * m);
  ctx.lineTo(-1.88 * m, -0.14 * m);
  ctx.lineTo(-2.00 * m, 0.16 * m);
  ctx.closePath();
  ctx.fill();

  // Lower body shadow crease for sculptural 3D depth
  ctx.fillStyle = color.shade;
  ctx.beginPath();
  ctx.moveTo(-2.52 * m, -0.02 * m);
  ctx.lineTo(-1.95 * m, -0.02 * m);
  ctx.lineTo(-1.85 * m, -0.14 * m);
  ctx.lineTo(-1.18 * m, -0.14 * m);
  ctx.lineTo(-1.06 * m, 0.18 * m);
  ctx.lineTo(1.12 * m, 0.18 * m);
  ctx.lineTo(1.24 * m, -0.14 * m);
  ctx.lineTo(1.96 * m, -0.14 * m);
  ctx.lineTo(2.08 * m, 0.16 * m);
  ctx.lineTo(2.54 * m, 0.14 * m);
  ctx.lineTo(2.56 * m, 0.01 * m);
  ctx.lineTo(-2.52 * m, 0.02 * m);
  ctx.closePath();
  ctx.fill();

  // Hood character highlight
  ctx.strokeStyle = color.highlight;
  ctx.lineWidth = Math.max(1.5, 0.04 * m);
  ctx.beginPath();
  ctx.moveTo(1.45 * m, -0.34 * m);
  ctx.lineTo(2.44 * m, -0.26 * m);
  ctx.stroke();

  // Matte black overfender wheel arches
  ctx.strokeStyle = color.trim;
  ctx.lineWidth = Math.max(3, 0.095 * m);
  ctx.beginPath();
  ctx.moveTo(-1.98 * m, 0.12 * m);
  ctx.lineTo(-1.86 * m, -0.16 * m);
  ctx.lineTo(-1.18 * m, -0.16 * m);
  ctx.lineTo(-1.06 * m, 0.12 * m);
  ctx.moveTo(1.14 * m, 0.12 * m);
  ctx.lineTo(1.26 * m, -0.16 * m);
  ctx.lineTo(1.94 * m, -0.16 * m);
  ctx.lineTo(2.06 * m, 0.12 * m);
  ctx.stroke();

  // Rock slider side step bar
  ctx.fillStyle = '#1E242B';
  ctx.fillRect(-0.96 * m, 0.19 * m, 1.98 * m, 0.075 * m);

  // Double-cab windows (rear + front)
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.moveTo(-0.46 * m, -0.37 * m);
  ctx.lineTo(-0.28 * m, -0.77 * m);
  ctx.lineTo(0.28 * m, -0.77 * m);
  ctx.lineTo(0.28 * m, -0.37 * m);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(0.37 * m, -0.37 * m);
  ctx.lineTo(0.37 * m, -0.77 * m);
  ctx.lineTo(0.81 * m, -0.77 * m);
  ctx.lineTo(1.30 * m, -0.37 * m);
  ctx.closePath();
  ctx.fill();

  // Subtle glass reflection
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0.82 * m, -0.74 * m);
  ctx.lineTo(1.22 * m, -0.40 * m);
  ctx.stroke();

  // Door handles & vertical B-pillar seam
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0.32 * m, -0.36 * m);
  ctx.lineTo(0.32 * m, 0.15 * m);
  ctx.moveTo(-0.56 * m, -0.36 * m);
  ctx.lineTo(-0.56 * m, 0.15 * m);
  ctx.stroke();

  ctx.fillStyle = '#181C22';
  ctx.fillRect(-0.18 * m, -0.26 * m, 0.16 * m, 0.05 * m);
  ctx.fillRect(0.55 * m, -0.26 * m, 0.16 * m, 0.05 * m);

  // Wing mirror
  ctx.fillStyle = '#181C22';
  ctx.fillRect(1.06 * m, -0.42 * m, 0.18 * m, 0.11 * m);

  // Matte black bed sports bar (roll hoop) + recovery boards
  ctx.strokeStyle = '#181C22';
  ctx.lineWidth = Math.max(3, 0.09 * m);
  ctx.beginPath();
  ctx.moveTo(-0.62 * m, -0.36 * m);
  ctx.lineTo(-0.62 * m, -0.78 * m);
  ctx.lineTo(-1.32 * m, -0.36 * m);
  ctx.stroke();

  // Orange recovery traction board strapped on bed rack
  ctx.fillStyle = '#EA580C';
  ctx.save();
  ctx.translate(-1.02 * m, -0.56 * m);
  ctx.rotate(0.52);
  ctx.fillRect(-0.34 * m, -0.045 * m, 0.68 * m, 0.09 * m);
  ctx.restore();

  // 2026 Hilux Octagonal Grille & Slim LED Headlight
  ctx.fillStyle = '#111418';
  ctx.fillRect(2.44 * m, -0.24 * m, 0.15 * m, 0.28 * m);

  // Horizontal grille bar
  ctx.fillStyle = '#475569';
  ctx.fillRect(2.46 * m, -0.11 * m, 0.13 * m, 0.045 * m);

  // Slim LED C-Clamp DRL + Projector Headlight
  ctx.fillStyle = '#FEF9C3';
  ctx.fillRect(2.26 * m, -0.27 * m, 0.28 * m, 0.075 * m);

  // Subtle headlight beam cone
  const beamGrad = ctx.createLinearGradient(2.55 * m, -0.22 * m, 6.2 * m, 0.2 * m);
  beamGrad.addColorStop(0, 'rgba(254, 249, 195, 0.28)');
  beamGrad.addColorStop(1, 'rgba(254, 249, 195, 0)');
  ctx.fillStyle = beamGrad;
  ctx.beginPath();
  ctx.moveTo(2.54 * m, -0.26 * m);
  ctx.lineTo(6.2 * m, -0.75 * m);
  ctx.lineTo(6.2 * m, 0.45 * m);
  ctx.lineTo(2.54 * m, -0.18 * m);
  ctx.closePath();
  ctx.fill();

  // Rear LED Taillight (brighter when braking)
  ctx.fillStyle = vehicle.brake || vehicle.handbrake ? '#FF2A2A' : '#991B1B';
  ctx.fillRect(-2.55 * m, -0.30 * m, 0.12 * m, 0.22 * m);
  if (vehicle.brake || vehicle.handbrake) {
    ctx.fillStyle = 'rgba(239, 68, 68, 0.38)';
    ctx.beginPath();
    ctx.arc(-2.55 * m, -0.19 * m, 0.28 * m, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  // 3. Draw Rotating Knobby All-Terrain Tires & 6-Spoke Alloy Rims
  for (const w of wheels) {
    const wsx = toScreenX(w.worldX, cam, width);
    const wsy = toScreenY(w.worldY, cam, height);
    const r = w.radius * px;

    ctx.save();
    ctx.translate(wsx, wsy);
    ctx.rotate(w.rotation);

    // Outer tire carcass
    ctx.fillStyle = '#181B20';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    // Knobby AT tread lugs
    ctx.fillStyle = '#0D0F12';
    const lugs = 14;
    for (let i = 0; i < lugs; i++) {
      const a = (i / lugs) * Math.PI * 2;
      ctx.save();
      ctx.rotate(a);
      ctx.fillRect(-r * 0.14, -r * 1.04, r * 0.28, r * 0.12);
      ctx.restore();
    }

    // Tire sidewall ring
    ctx.strokeStyle = '#2B313B';
    ctx.lineWidth = Math.max(1.5, r * 0.08);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
    ctx.stroke();

    // 6-spoke gunmetal alloy rim
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.56, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0F172A';
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.save();
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(r * 0.18, -r * 0.07);
      ctx.lineTo(r * 0.48, -r * 0.15);
      ctx.lineTo(r * 0.48, r * 0.15);
      ctx.lineTo(r * 0.18, r * 0.07);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Center hub cap with subtle red accent ring
    ctx.fillStyle = '#1E293B';
    ctx.strokeStyle = '#DC2626';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }
}
