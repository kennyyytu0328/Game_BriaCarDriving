import { ROUTE_CONFIGS } from '../track/routeConfig';
import { TrackData } from '../track/trackData';
import { CarState, PHYSICS } from '../vehicle/carPhysics';

function formatTime(ms: number): string {
  const totalSec = ms / 1000;
  const mins = Math.floor(totalSec / 60);
  const secs = Math.floor(totalSec % 60);
  const centis = Math.floor((ms % 1000) / 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(centis).padStart(2, '0')}`;
}

export class HudController {
  private readonly speedEl = document.getElementById('speed-value')!;
  private readonly gearEl = document.getElementById('gear-value')!;
  private readonly rpmFillEl = document.getElementById('rpm-fill')!;
  private readonly speedoPanelEl = document.getElementById('speedo-panel')!;
  private readonly lapCounterEl = document.getElementById('lap-counter')!;
  private readonly lapTimeEl = document.getElementById('lap-time')!;
  private readonly bestTimeEl = document.getElementById('best-time')!;
  private readonly driftPanelEl = document.getElementById('drift-panel')!;
  private readonly driftCurrentEl = document.getElementById('drift-current')!;
  private readonly driftMultEl = document.getElementById('drift-mult')!;
  private readonly totalDriftEl = document.getElementById('total-drift')!;
  private readonly toastEl = document.getElementById('checkpoint-toast')!;
  private readonly routeShieldEl = document.getElementById('route-shield');
  private readonly routeNameEl = document.getElementById('route-name');
  private readonly routeSubEl = document.getElementById('route-sub');
  private readonly minimapCaptionEl = document.getElementById('minimap-caption');

  private readonly minimapCanvas = document.getElementById('minimap') as HTMLCanvasElement;
  private readonly minimapCtx = this.minimapCanvas.getContext('2d')!;
  private bestLapStorageKey = ROUTE_CONFIGS.tai9.bestLapStorageKey;

  // Minimap projection bounds
  private mapMinX = 0;
  private mapMinZ = 0;
  private mapScale = 1;
  private mapOffsetX = 0;
  private mapOffsetY = 0;
  private mapPoints: [number, number][] = [];

  // Lap & Checkpoint state
  private lap = 1;
  private lapTimeMs = 0;
  private bestLapMs: number | null = null;
  private nextCheckpointIdx = 0;
  private prevTrackT = 0;
  private toastTimer = 0;

  // Drift scoring state
  private currentDriftPts = 0;
  private driftMultiplier = 1.0;
  private driftDuration = 0;
  private totalDriftPts = 0;
  private driftGraceTimer = 0;

  constructor(track: TrackData) {
    this.setTrack(track);
  }

  public setTrack(track: TrackData): void {
    const cfg = ROUTE_CONFIGS[track.routeId];
    this.bestLapStorageKey = cfg.bestLapStorageKey;
    if (this.routeShieldEl) {
      this.routeShieldEl.textContent = cfg.badgeText;
      this.routeShieldEl.style.background = cfg.badgeColor;
    }
    if (this.routeNameEl) this.routeNameEl.textContent = cfg.routeName;
    if (this.routeSubEl) this.routeSubEl.textContent = cfg.routeSub;
    if (this.minimapCaptionEl) this.minimapCaptionEl.textContent = cfg.minimapCaption;

    this.lap = 1;
    this.lapCounterEl.textContent = '1';
    this.bestLapMs = null;
    this.bestTimeEl.textContent = '--:--.--';
    this.totalDriftPts = 0;
    this.totalDriftEl.textContent = 'DRIFT PTS: 0';
    this.resetLap();
    this.loadBestLap();
    this.precomputeMinimap(track);
  }

  private loadBestLap(): void {
    try {
      const stored = localStorage.getItem(this.bestLapStorageKey);
      if (stored) {
        const parsed = Number(stored);
        if (Number.isFinite(parsed) && parsed > 0) {
          this.bestLapMs = parsed;
          this.bestTimeEl.textContent = formatTime(parsed);
        }
      }
    } catch {
      // Ignore storage access errors in private browsing
    }
  }

  private saveBestLap(ms: number): void {
    this.bestLapMs = ms;
    this.bestTimeEl.textContent = formatTime(ms);
    try {
      localStorage.setItem(this.bestLapStorageKey, String(Math.round(ms)));
    } catch {
      // Ignore storage errors
    }
  }

  private precomputeMinimap(track: TrackData): void {
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;

    for (let i = 0; i < track.samples.length; i += 4) {
      const p = track.samples[i].position;
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.z < minZ) minZ = p.z;
      if (p.z > maxZ) maxZ = p.z;
    }

    const pad = 16;
    const w = this.minimapCanvas.width - pad * 2;
    const h = this.minimapCanvas.height - pad * 2;
    const spanX = Math.max(1, maxX - minX);
    const spanZ = Math.max(1, maxZ - minZ);

    this.mapScale = Math.min(w / spanX, h / spanZ);
    this.mapMinX = minX;
    this.mapMinZ = minZ;
    this.mapOffsetX = pad + (w - spanX * this.mapScale) * 0.5;
    this.mapOffsetY = pad + (h - spanZ * this.mapScale) * 0.5;

    this.mapPoints = [];
    for (let i = 0; i < track.samples.length; i += 4) {
      const p = track.samples[i].position;
      this.mapPoints.push(this.projectToMap(p.x, p.z));
    }
  }

  private projectToMap(x: number, z: number): [number, number] {
    return [
      this.mapOffsetX + (x - this.mapMinX) * this.mapScale,
      this.mapOffsetY + (z - this.mapMinZ) * this.mapScale,
    ];
  }

  public showToast(text: string, duration = 2.0): void {
    this.toastEl.textContent = text;
    this.toastEl.classList.add('show');
    this.toastTimer = duration;
  }

  public resetLap(): void {
    this.lapTimeMs = 0;
    this.nextCheckpointIdx = 0;
    this.prevTrackT = 0;
    this.currentDriftPts = 0;
    this.driftMultiplier = 1.0;
    this.driftDuration = 0;
    this.driftGraceTimer = 0;
    this.driftPanelEl.classList.remove('active');
  }

  public update(dt: number, state: CarState, track: TrackData): void {
    // 1. Speedometer, Gear & RPM
    const kmh = Math.round(state.speedAbs * 3.6);
    this.speedEl.textContent = String(kmh);
    this.gearEl.textContent = state.gear === 0 ? 'R' : String(state.gear);
    this.rpmFillEl.style.width = `${Math.round(state.rpm * 100)}%`;

    // Subtle speedometer shake at high speed or wall hit
    const speedShake = Math.max(0, (state.speedAbs - PHYSICS.MAX_SPEED * 0.78) / 8) * 1.4;
    const hitShake = state.collisionImpact * 6;
    const totalShake = speedShake + hitShake;
    if (totalShake > 0.15) {
      const sx = (Math.random() - 0.5) * totalShake;
      const sy = (Math.random() - 0.5) * totalShake;
      this.speedoPanelEl.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px)`;
    } else {
      this.speedoPanelEl.style.transform = 'translate(0px, 0px)';
    }

    // 2. Lap timer & Checkpoints
    this.lapTimeMs += dt * 1000;
    this.lapTimeEl.textContent = formatTime(this.lapTimeMs);
    this.updateCheckpoints(state.trackT, track);

    // 3. Drift Scoring & Multiplier
    this.updateDriftScore(dt, state);

    // 4. Toast fadeout
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) {
        this.toastEl.classList.remove('show');
      }
    }

    // 5. Render 2D Minimap
    this.drawMinimap(state);
  }

  private updateCheckpoints(trackT: number, track: TrackData): void {
    const cps = track.checkpoints;

    if (this.nextCheckpointIdx < cps.length) {
      const targetT = cps[this.nextCheckpointIdx];
      if (this.prevTrackT < targetT && trackT >= targetT && trackT - this.prevTrackT < 0.2) {
        this.nextCheckpointIdx++;
        this.showToast(`CHECKPOINT ${this.nextCheckpointIdx} / ${cps.length}`, 1.6);
      }
    } else {
      // All checkpoints cleared: crossing start/finish line (t wraps from >0.85 to <0.15)
      if (this.prevTrackT > 0.85 && trackT < 0.15) {
        const finishedMs = this.lapTimeMs;
        if (this.bestLapMs === null || finishedMs < this.bestLapMs) {
          this.saveBestLap(finishedMs);
          this.showToast(`NEW BEST LAP! ${formatTime(finishedMs)}`, 3.0);
        } else {
          this.showToast(`LAP ${this.lap} COMPLETE: ${formatTime(finishedMs)}`, 2.4);
        }
        this.lap++;
        this.lapCounterEl.textContent = String(this.lap);
        this.lapTimeMs = 0;
        this.nextCheckpointIdx = 0;
      }
    }

    this.prevTrackT = trackT;
  }

  private updateDriftScore(dt: number, state: CarState): void {
    if (state.collisionImpact > 0.35 && this.currentDriftPts > 0) {
      // Guardrail hit cancels current unbanked drift combo
      this.currentDriftPts = 0;
      this.driftMultiplier = 1.0;
      this.driftDuration = 0;
      this.driftGraceTimer = 0;
      this.driftPanelEl.classList.remove('active');
      return;
    }

    if (state.isDrifting && state.speedAbs > 10) {
      this.driftDuration += dt;
      this.driftGraceTimer = 0.75;
      this.driftMultiplier = Math.min(5.0, 1.0 + Math.floor(this.driftDuration / 1.4) * 0.5);
      const rate = (140 + state.speedAbs * 9) * state.driftIntensity;
      this.currentDriftPts += rate * dt;

      this.driftCurrentEl.textContent = Math.round(this.currentDriftPts).toLocaleString();
      this.driftMultEl.textContent = `x${this.driftMultiplier.toFixed(1)}`;
      this.driftPanelEl.classList.add('active');
    } else if (this.currentDriftPts > 0) {
      this.driftGraceTimer -= dt;
      if (this.driftGraceTimer <= 0) {
        const banked = Math.round(this.currentDriftPts * this.driftMultiplier);
        this.totalDriftPts += banked;
        this.totalDriftEl.textContent = `DRIFT PTS: ${this.totalDriftPts.toLocaleString()}`;
        this.currentDriftPts = 0;
        this.driftMultiplier = 1.0;
        this.driftDuration = 0;
        this.driftPanelEl.classList.remove('active');
      }
    }
  }

  private drawMinimap(state: CarState): void {
    const ctx = this.minimapCtx;
    const w = this.minimapCanvas.width;
    const h = this.minimapCanvas.height;

    ctx.clearRect(0, 0, w, h);

    // Draw Route 9 spline
    if (this.mapPoints.length > 1) {
      ctx.beginPath();
      ctx.moveTo(this.mapPoints[0][0], this.mapPoints[0][1]);
      for (let i = 1; i < this.mapPoints.length; i++) {
        ctx.lineTo(this.mapPoints[i][0], this.mapPoints[i][1]);
      }
      ctx.closePath();
      ctx.strokeStyle = 'rgba(220, 232, 242, 0.32)';
      ctx.lineWidth = 6;
      ctx.stroke();

      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Start/Finish marker
      const [sx, sy] = this.mapPoints[0];
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(sx, sy, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Player dot & direction indicator
    const [px, py] = this.projectToMap(state.position.x, state.position.z);
    const fx = state.forward.x;
    const fz = state.forward.z;

    ctx.strokeStyle = '#ff6b35';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + fx * 10, py + fz * 10);
    ctx.stroke();

    ctx.fillStyle = state.isDrifting ? '#ff9f1c' : '#2ec4b6';
    ctx.beginPath();
    ctx.arc(px, py, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}
