import { InputState } from '../core/input';
import { ROUTE_CONFIGS } from '../track/routeConfig';
import { TrackData } from '../track/trackData';
import { BIKE_POSE_LABELS } from '../vehicle/bikeModel';
import { CarState, PHYSICS } from '../vehicle/carPhysics';
import { ROUTE_META } from './catalog';
import { UiSoundEngine } from './uiSounds';

export function formatRaceTime(ms: number): string {
  const totalSec = Math.max(0, ms) / 1000;
  const mins = Math.floor(totalSec / 60);
  const secs = Math.floor(totalSec % 60);
  const centis = Math.floor((Math.max(0, ms) % 1000) / 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(centis).padStart(2, '0')}`;
}

export function getStoredBestLapMs(routeId: keyof typeof ROUTE_CONFIGS): number | null {
  try {
    const raw = localStorage.getItem(ROUTE_CONFIGS[routeId].bestLapStorageKey);
    if (!raw) return null;
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? n : null;
  } catch {
    return null;
  }
}

type MinimapMode = 'radar' | 'course';

interface SpeedStreak {
  angle: number;
  phase: number;
  speed: number;
  len: number;
  width: number;
}

const TACH_CIRCUMFERENCE = 2 * Math.PI * 82; // r=82 in 200x200 SVG
const TACH_ARC_RATIO = 240 / 360; // 240-degree sweep
const TACH_ARC_LEN = TACH_CIRCUMFERENCE * TACH_ARC_RATIO;
const SHIFT_LED_COUNT = 8;

function getDriftRankLabel(pts: number, mult: number): string {
  if (mult >= 4.5 || pts >= 4000) return 'INITIAL LEGEND';
  if (mult >= 3.5 || pts >= 2400) return 'TOUGE KING';
  if (mult >= 2.5 || pts >= 1200) return 'APEX MASTER';
  if (mult >= 1.5 || pts >= 500) return 'SWEET DRIFT';
  return 'CLEAN SLIDE';
}

function getTotalDriftTier(total: number): string {
  if (total >= 25000) return 'LEGEND';
  if (total >= 12000) return 'KING';
  if (total >= 5000) return 'PRO';
  if (total >= 1500) return 'TOUGE';
  return 'ROOKIE';
}

export class HudController {
  // Primary telemetry elements
  private readonly speedEl = document.getElementById('speed-value')!;
  private readonly mobileSpeedEl = document.getElementById('mobile-speed-value');
  private readonly gearEl = document.getElementById('gear-value')!;
  private readonly mobileGearEl = document.getElementById('mobile-gear-value');
  private readonly rpmArcEl = document.getElementById('rpm-arc-fill') as SVGPathElement | SVGCircleElement | null;
  private readonly mobileRpmBarEl = document.getElementById('mobile-rpm-fill');
  private readonly shiftLeds: HTMLElement[] = [];
  private readonly speedoPanelEl = document.getElementById('speedo-panel')!;
  private readonly throttleFillEl = document.getElementById('bar-throttle-fill');
  private readonly brakeFillEl = document.getElementById('bar-brake-fill');
  private readonly gforceDotEl = document.getElementById('gforce-dot');
  private readonly telemetryExtraLabelEl = document.getElementById('telemetry-extra-label');
  private readonly telemetryExtraValEl = document.getElementById('telemetry-extra-val');

  // Timing & track elements
  private readonly lapCounterEl = document.getElementById('lap-counter')!;
  private readonly lapTimeEl = document.getElementById('lap-time')!;
  private readonly bestTimeEl = document.getElementById('best-time')!;
  private readonly splitDeltaEl = document.getElementById('split-delta');
  private readonly routeShieldEl = document.getElementById('route-shield');
  private readonly routeNameEl = document.getElementById('route-name');
  private readonly routeSubEl = document.getElementById('route-sub');
  private readonly trackProgressFillEl = document.getElementById('track-progress-fill');
  private readonly checkpointPipsEl = document.getElementById('checkpoint-pips');
  private readonly altitudeEl = document.getElementById('hud-altitude');
  private readonly gradeEl = document.getElementById('hud-grade');

  // Drift elements
  private readonly driftPanelEl = document.getElementById('drift-panel')!;
  private readonly driftTagEl = document.getElementById('drift-tag');
  private readonly driftAngleEl = document.getElementById('drift-angle');
  private readonly driftCurrentEl = document.getElementById('drift-current')!;
  private readonly driftMultEl = document.getElementById('drift-mult')!;
  private readonly driftDecayFillEl = document.getElementById('drift-decay-fill');
  private readonly driftBankPopupEl = document.getElementById('drift-bank-popup');
  private readonly totalDriftEl = document.getElementById('total-drift')!;
  private readonly driftTierEl = document.getElementById('drift-tier-badge');

  // Corner callout elements
  private readonly cornerSignEl = document.getElementById('corner-callout');
  private readonly cornerArrowEl = document.getElementById('corner-arrow');
  private readonly cornerLabelEl = document.getElementById('corner-label');
  private readonly cornerDistEl = document.getElementById('corner-dist');

  // Toast & Lap Summary banner
  private readonly toastEl = document.getElementById('checkpoint-toast')!;
  private readonly lapSummaryEl = document.getElementById('lap-summary-banner');
  private readonly lapSummaryTitleEl = document.getElementById('lap-summary-title');
  private readonly lapSummaryTimeEl = document.getElementById('lap-summary-time');
  private readonly lapSummaryDeltaEl = document.getElementById('lap-summary-delta');
  private readonly lapSummaryDriftEl = document.getElementById('lap-summary-drift');
  private readonly lapSummaryRankEl = document.getElementById('lap-summary-rank');

  // Dynamic FX layer
  private readonly fxDriftGlowEl = document.getElementById('fx-drift-glow');
  private readonly fxImpactEl = document.getElementById('fx-impact-flash');
  private readonly speedlinesCanvas = document.getElementById('fx-speedlines') as HTMLCanvasElement | null;
  private readonly speedlinesCtx = this.speedlinesCanvas?.getContext('2d') ?? null;
  private readonly streaks: SpeedStreak[] = [];

  // Minimap
  private readonly minimapCanvas = document.getElementById('minimap') as HTMLCanvasElement;
  private readonly minimapCtx = this.minimapCanvas.getContext('2d')!;
  private readonly minimapCaptionEl = document.getElementById('minimap-caption');
  private readonly minimapModeBadgeEl = document.getElementById('minimap-mode-badge');
  private minimapMode: MinimapMode = 'radar';
  private minimapDpr = 1;
  private fxDpr = 1;
  private currentTrack: TrackData | null = null;

  private bestLapStorageKey = ROUTE_CONFIGS.tai9.bestLapStorageKey;
  private routeAccent = ROUTE_META.tai9.accent;

  // Minimap course projection bounds
  private mapMinX = 0;
  private mapMinZ = 0;
  private mapScale = 1;
  private mapOffsetX = 0;
  private mapOffsetY = 0;
  private mapPoints: [number, number][] = [];
  private checkpointMapPoints: [number, number][] = [];
  private trackCenterPoints: [number, number][] = [];

  // Lap & Checkpoint state
  private lap = 1;
  private lapTimeMs = 0;
  private bestLapMs: number | null = null;
  private bestCheckpointSplits: number[] = [];
  private currentCheckpointSplits: number[] = [];
  private nextCheckpointIdx = 0;
  private prevTrackT = 0;
  private toastTimer = 0;
  private splitDeltaTimer = 0;
  private lapSummaryTimer = 0;
  private bankPopupTimer = 0;

  // Drift scoring & telemetry state
  private currentDriftPts = 0;
  private driftMultiplier = 1.0;
  private driftDuration = 0;
  private totalDriftPts = 0;
  private lapStartDriftPts = 0;
  private driftGraceTimer = 0;
  private readonly driftGraceMax = 0.78;
  private prevGear = 1;
  private impactFlashAlpha = 0;
  private gLatSmooth = 0;
  private gLonSmooth = 0;
  private prevSpeed = 0;
  private bestLapChangedCb?: () => void;

  constructor(
    track: TrackData,
    private readonly uiSounds: UiSoundEngine,
    onBestLapChanged?: () => void
  ) {
    this.bestLapChangedCb = onBestLapChanged;

    // Collect shift LEDs
    const ledWrap = document.getElementById('shift-leds');
    if (ledWrap) {
      for (let i = 0; i < SHIFT_LED_COUNT; i++) {
        const dot = document.createElement('span');
        dot.className = 'shift-led';
        ledWrap.appendChild(dot);
        this.shiftLeds.push(dot);
      }
    }

    // Initialize radial speedlines pool
    for (let i = 0; i < 22; i++) {
      this.streaks.push({
        angle: (i / 22) * Math.PI * 2 + (Math.random() - 0.5) * 0.22,
        phase: Math.random(),
        speed: 1.4 + Math.random() * 1.4,
        len: 0.14 + Math.random() * 0.14,
        width: 1.0 + Math.random() * 1.6,
      });
    }

    // Click/tap minimap to toggle Radar vs Course Overview
    const minimapWrap = document.getElementById('minimap-card');
    minimapWrap?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.minimapMode = this.minimapMode === 'radar' ? 'course' : 'radar';
      if (this.minimapModeBadgeEl) {
        this.minimapModeBadgeEl.textContent = this.minimapMode === 'radar' ? 'RADAR' : 'MAP';
      }
      this.uiSounds.playClick();
    });

    this.resizeCanvases();
    window.addEventListener('resize', () => this.resizeCanvases());
    window.addEventListener('orientationchange', () => this.resizeCanvases());

    if (typeof ResizeObserver !== 'undefined') {
      const minimapFrame = this.minimapCanvas.parentElement;
      if (minimapFrame) {
        const ro = new ResizeObserver(() => this.resizeCanvases());
        ro.observe(minimapFrame);
      }
    }

    this.setTrack(track);
  }

  public resizeCanvases(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const prevMinimapDpr = this.minimapDpr;
    this.minimapDpr = dpr;
    this.fxDpr = dpr;

    const mapRect = this.minimapCanvas.getBoundingClientRect();
    const cssW = mapRect.width > 0 ? mapRect.width : this.minimapCanvas.clientWidth || 152;
    const cssH = mapRect.height > 0 ? mapRect.height : this.minimapCanvas.clientHeight || 152;
    const targetMapW = Math.max(1, Math.round(cssW * dpr));
    const targetMapH = Math.max(1, Math.round(cssH * dpr));

    let minimapChanged = prevMinimapDpr !== dpr;
    if (this.minimapCanvas.width !== targetMapW || this.minimapCanvas.height !== targetMapH) {
      this.minimapCanvas.width = targetMapW;
      this.minimapCanvas.height = targetMapH;
      minimapChanged = true;
    }

    if (minimapChanged && this.currentTrack) {
      this.projectMinimapBounds(this.currentTrack);
    }

    if (this.speedlinesCanvas) {
      const fxRect = this.speedlinesCanvas.getBoundingClientRect();
      const fxCssW = fxRect.width > 0 ? fxRect.width : window.innerWidth;
      const fxCssH = fxRect.height > 0 ? fxRect.height : window.innerHeight;
      const targetFxW = Math.max(1, Math.round(fxCssW * dpr));
      const targetFxH = Math.max(1, Math.round(fxCssH * dpr));
      if (this.speedlinesCanvas.width !== targetFxW || this.speedlinesCanvas.height !== targetFxH) {
        this.speedlinesCanvas.width = targetFxW;
        this.speedlinesCanvas.height = targetFxH;
      }
    }
  }

  public setTrack(track: TrackData): void {
    this.currentTrack = track;
    const cfg = ROUTE_CONFIGS[track.routeId];
    const meta = ROUTE_META[track.routeId];
    this.bestLapStorageKey = cfg.bestLapStorageKey;
    this.routeAccent = meta.accent;

    // Apply dynamic route theme tokens to document root
    const rootStyle = document.documentElement.style;
    rootStyle.setProperty('--accent', meta.accent);
    rootStyle.setProperty('--accent-2', meta.accent2);
    rootStyle.setProperty('--accent-rgb', meta.accentRgb);
    document.body.dataset.route = track.routeId;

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
    this.bestCheckpointSplits = [];
    this.bestTimeEl.textContent = '--:--.--';
    this.totalDriftPts = 0;
    this.lapStartDriftPts = 0;
    this.totalDriftEl.textContent = '0';
    if (this.driftTierEl) this.driftTierEl.textContent = 'ROOKIE';

    // Build checkpoint pip indicators on progress bar
    if (this.checkpointPipsEl) {
      this.checkpointPipsEl.innerHTML = '';
      track.checkpoints.forEach((cpT, i) => {
        const pip = document.createElement('span');
        pip.className = 'cp-pip';
        pip.style.left = `${(cpT * 100).toFixed(1)}%`;
        pip.dataset.idx = String(i);
        this.checkpointPipsEl!.appendChild(pip);
      });
    }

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
          this.bestTimeEl.textContent = formatRaceTime(parsed);
        }
      }
    } catch {
      // Ignore private mode storage errors
    }
  }

  private saveBestLap(ms: number): void {
    this.bestLapMs = ms;
    this.bestTimeEl.textContent = formatRaceTime(ms);
    this.bestCheckpointSplits = [...this.currentCheckpointSplits];
    try {
      localStorage.setItem(this.bestLapStorageKey, String(Math.round(ms)));
    } catch {
      // Ignore
    }
    this.bestLapChangedCb?.();
  }

  private precomputeMinimap(track: TrackData): void {
    this.resizeCanvases();
    this.projectMinimapBounds(track);
  }

  private projectMinimapBounds(track: TrackData): void {
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;

    this.trackCenterPoints = [];
    for (let i = 0; i < track.samples.length; i += 4) {
      const p = track.samples[i].position;
      this.trackCenterPoints.push([p.x, p.z]);
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.z < minZ) minZ = p.z;
      if (p.z > maxZ) maxZ = p.z;
    }

    const pad = 16 * this.minimapDpr;
    const w = this.minimapCanvas.width - pad * 2;
    const h = this.minimapCanvas.height - pad * 2;
    const spanX = Math.max(1, maxX - minX);
    const spanZ = Math.max(1, maxZ - minZ);

    this.mapScale = Math.min(w / spanX, h / spanZ);
    this.mapMinX = minX;
    this.mapMinZ = minZ;
    this.mapOffsetX = pad + (w - spanX * this.mapScale) * 0.5;
    this.mapOffsetY = pad + (h - spanZ * this.mapScale) * 0.5;

    this.mapPoints = this.trackCenterPoints.map(([x, z]) => this.projectToMap(x, z));
    this.checkpointMapPoints = track.checkpoints.map((cpT) => {
      const idx = Math.floor(cpT * track.samples.length) % track.samples.length;
      const p = track.samples[idx].position;
      return this.projectToMap(p.x, p.z);
    });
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
    this.lapTimeEl.textContent = '00:00.00';
    this.nextCheckpointIdx = 0;
    this.currentCheckpointSplits = [];
    this.prevTrackT = 0;
    this.currentDriftPts = 0;
    this.driftMultiplier = 1.0;
    this.driftDuration = 0;
    this.driftGraceTimer = 0;
    this.lapStartDriftPts = this.totalDriftPts;
    this.driftPanelEl.classList.remove('active');
    if (this.splitDeltaEl) this.splitDeltaEl.classList.remove('show');
    if (this.cornerSignEl) this.cornerSignEl.classList.remove('visible');
    if (this.checkpointPipsEl) {
      this.checkpointPipsEl.querySelectorAll('.cp-pip').forEach((el) => el.classList.remove('cleared'));
    }
    if (this.trackProgressFillEl) {
      this.trackProgressFillEl.style.width = '0%';
    }
  }

  public update(
    dt: number,
    state: CarState,
    track: TrackData,
    input: InputState,
    isPaused: boolean
  ): void {
    // 1. Speedometer, Gear, RPM Arc & Shift Lights
    const kmh = Math.round(state.speedAbs * 3.6);
    const maxSpd =
      state.vehicleType === 'bike'
        ? PHYSICS.BIKE_MAX_SPEED
        : state.vehicleType === 'scooter'
          ? PHYSICS.SCOOTER_MAX_SPEED
          : state.vehicleType === 'mghs'
            ? PHYSICS.MGHS_MAX_SPEED
            : PHYSICS.MAX_SPEED;
    const speedNorm = Math.min(1, state.speedAbs / maxSpd);

    this.speedEl.textContent = String(kmh);
    if (this.mobileSpeedEl) this.mobileSpeedEl.textContent = String(kmh);

    const gearText = state.gear === 0 ? 'R' : String(state.gear);
    this.gearEl.textContent = gearText;
    if (this.mobileGearEl) this.mobileGearEl.textContent = gearText;

    if (state.gear !== this.prevGear) {
      this.prevGear = state.gear;
      this.gearEl.classList.remove('shift-pop');
      void this.gearEl.offsetWidth;
      this.gearEl.classList.add('shift-pop');
    }

    const rpmClamped = Math.max(0.05, Math.min(1, state.rpm));
    if (this.rpmArcEl) {
      const offset = TACH_ARC_LEN * (1 - rpmClamped);
      this.rpmArcEl.style.strokeDasharray = `${TACH_ARC_LEN.toFixed(1)} ${TACH_CIRCUMFERENCE.toFixed(1)}`;
      this.rpmArcEl.style.strokeDashoffset = `${offset.toFixed(1)}`;
    }
    if (this.mobileRpmBarEl) {
      this.mobileRpmBarEl.style.width = `${Math.round(rpmClamped * 100)}%`;
    }

    // Shift LED strip
    const redlineBlink = rpmClamped > 0.9 && Math.floor(performance.now() / 75) % 2 === 0;
    for (let i = 0; i < this.shiftLeds.length; i++) {
      const threshold = 0.42 + (i / (this.shiftLeds.length - 1)) * 0.52;
      const lit = rpmClamped >= threshold;
      const el = this.shiftLeds[i];
      el.classList.toggle('lit', lit);
      el.classList.toggle('amber', lit && i >= 4 && i < 6);
      el.classList.toggle('red', lit && i >= 6);
      el.classList.toggle('blink', redlineBlink && i >= 6);
    }

    // Pedal pressure bars
    if (this.throttleFillEl) {
      this.throttleFillEl.style.height = `${Math.round(input.throttle * 100)}%`;
    }
    if (this.brakeFillEl) {
      this.brakeFillEl.style.height = `${Math.round(input.brake * 100)}%`;
    }

    // G-Force indicator dot
    const lonAccel = dt > 0.001 ? (state.speed - this.prevSpeed) / dt : 0;
    this.prevSpeed = state.speed;
    const latApprox = -state.steerAngle * state.speedAbs * 0.09 - state.slipAngle * 1.1;
    this.gLatSmooth += (Math.max(-1, Math.min(1, latApprox)) - this.gLatSmooth) * Math.min(1, dt * 8);
    this.gLonSmooth += (Math.max(-1, Math.min(1, lonAccel / 11)) - this.gLonSmooth) * Math.min(1, dt * 8);
    if (this.gforceDotEl) {
      this.gforceDotEl.style.transform = `translate(${(this.gLatSmooth * 13).toFixed(1)}px, ${(-this.gLonSmooth * 13).toFixed(1)}px)`;
    }

    // Vehicle-specific extra telemetry pill
    if (this.telemetryExtraLabelEl && this.telemetryExtraValEl) {
      if (state.vehicleType === 'bike') {
        const leanDeg = Math.round(Math.abs((state.leanAngle * 180) / Math.PI));
        this.telemetryExtraLabelEl.textContent = BIKE_POSE_LABELS[state.activeBikePose];
        this.telemetryExtraValEl.textContent = `傾角 ${leanDeg}°`;
      } else {
        const slipDeg = Math.round(Math.abs((state.slipAngle * 180) / Math.PI));
        this.telemetryExtraLabelEl.textContent = state.isDrifting ? 'SLIP ANGLE' : 'GRIP';
        this.telemetryExtraValEl.textContent = state.isDrifting ? `${slipDeg}°` : 'OPTIMAL';
      }
    }

    // Subtle speedometer vibration at high speed or impact
    const speedShake = Math.max(0, (speedNorm - 0.8) / 0.2) * 1.4;
    const hitShake = state.collisionImpact * 7;
    const totalShake = isPaused ? 0 : speedShake + hitShake;
    if (totalShake > 0.15) {
      const sx = (Math.random() - 0.5) * totalShake;
      const sy = (Math.random() - 0.5) * totalShake;
      this.speedoPanelEl.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px)`;
    } else {
      this.speedoPanelEl.style.transform = 'translate(0px, 0px)';
    }

    // 2. Dynamic Screen-Space FX (Speedlines, Drift Edge Glow, Impact Flash)
    this.updateDynamicFx(dt, state, speedNorm, isPaused);

    // 3. Lap Timer, Progress, Elevation, Checkpoints & Corner Callout
    if (!isPaused) {
      this.lapTimeMs += dt * 1000;
      this.lapTimeEl.textContent = formatRaceTime(this.lapTimeMs);
      this.updateCheckpoints(state.trackT, track);
      this.updateDriftScore(dt, state);
      this.updateCornerCallout(state, track);
    }

    // Progress bar & altitude/slope
    if (this.trackProgressFillEl) {
      this.trackProgressFillEl.style.width = `${(state.trackT * 100).toFixed(1)}%`;
    }
    if (this.altitudeEl) {
      this.altitudeEl.textContent = `${Math.round(state.position.y * 4.2 + 24)}m`;
    }
    if (this.gradeEl) {
      const slopePct = Math.round(state.forward.y * 100);
      const sign = slopePct > 0 ? '+' : '';
      this.gradeEl.textContent = `${sign}${slopePct}%`;
    }

    // 4. Timers for Toast, Split Delta, Bank Popup, Lap Summary
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toastEl.classList.remove('show');
    }
    if (this.splitDeltaTimer > 0) {
      this.splitDeltaTimer -= dt;
      if (this.splitDeltaTimer <= 0) this.splitDeltaEl?.classList.remove('show');
    }
    if (this.bankPopupTimer > 0) {
      this.bankPopupTimer -= dt;
      if (this.bankPopupTimer <= 0) this.driftBankPopupEl?.classList.remove('show', 'lost');
    }
    if (this.lapSummaryTimer > 0) {
      this.lapSummaryTimer -= dt;
      if (this.lapSummaryTimer <= 0) this.lapSummaryEl?.classList.remove('show');
    }

    // 5. Render High-DPI Minimap
    this.drawMinimap(state);
  }

  private updateDynamicFx(dt: number, state: CarState, speedNorm: number, isPaused: boolean): void {
    // Drift edge glow
    if (this.fxDriftGlowEl) {
      const glowOpacity = !isPaused && state.isDrifting
        ? Math.min(0.85, 0.25 + state.driftIntensity * 0.45 + (this.driftMultiplier - 1) * 0.08)
        : 0;
      this.fxDriftGlowEl.style.opacity = glowOpacity.toFixed(2);
    }

    // Wall impact flash
    if (state.collisionImpact > 0.12) {
      this.impactFlashAlpha = Math.max(this.impactFlashAlpha, Math.min(0.85, state.collisionImpact * 1.1));
    }
    if (this.impactFlashAlpha > 0.005) {
      this.impactFlashAlpha = Math.max(0, this.impactFlashAlpha - dt * 2.8);
      if (this.fxImpactEl) this.fxImpactEl.style.opacity = this.impactFlashAlpha.toFixed(2);
    } else if (this.fxImpactEl && this.fxImpactEl.style.opacity !== '0') {
      this.fxImpactEl.style.opacity = '0';
    }

    // Peripheral radial speedlines above 62% max speed
    if (this.speedlinesCanvas && this.speedlinesCtx) {
      const ctx = this.speedlinesCtx;
      const w = this.speedlinesCanvas.width;
      const h = this.speedlinesCanvas.height;
      ctx.clearRect(0, 0, w, h);

      const intensity = isPaused ? 0 : Math.max(0, (speedNorm - 0.62) / 0.38);
      if (intensity > 0.02) {
        const cx = w * 0.5;
        const cy = h * 0.48;
        const maxR = Math.hypot(cx, cy);
        ctx.save();
        ctx.lineCap = 'round';
        for (let i = 0; i < this.streaks.length; i++) {
          const s = this.streaks[i];
          s.phase = (s.phase + dt * s.speed * (0.7 + intensity * 1.5)) % 1;
          const rStart = maxR * (0.56 + s.phase * 0.38);
          const rEnd = rStart + maxR * s.len * (0.5 + intensity * 0.8);
          const cos = Math.cos(s.angle);
          const sin = Math.sin(s.angle);
          const alpha = intensity * 0.24 * Math.sin(s.phase * Math.PI);
          ctx.strokeStyle = state.isDrifting
            ? `rgba(255, 196, 102, ${alpha.toFixed(3)})`
            : `rgba(220, 244, 255, ${alpha.toFixed(3)})`;
          ctx.lineWidth = s.width * this.fxDpr;
          ctx.beginPath();
          ctx.moveTo(cx + cos * rStart, cy + sin * rStart);
          ctx.lineTo(cx + cos * rEnd, cy + sin * rEnd);
          ctx.stroke();
        }
        ctx.restore();
      }
    }
  }

  /**
   * Look ahead along the track spline to show Rally/Initial-D style corner callout signs!
   */
  private updateCornerCallout(state: CarState, track: TrackData): void {
    if (!this.cornerSignEl || !this.cornerArrowEl || !this.cornerLabelEl || !this.cornerDistEl) {
      return;
    }
    if (state.speedAbs < 6.5) {
      this.cornerSignEl.classList.remove('visible');
      return;
    }

    const n = track.samples.length;
    const metersPerSample = track.totalLength / n;
    const startOffset = Math.max(4, Math.round(22 / metersPerSample));
    const endOffset = Math.round(125 / metersPerSample);

    let peakAbsCurv = 0;
    let peakCurv = 0;
    let peakStep = startOffset;

    for (let step = startOffset; step <= endOffset; step += 2) {
      const s = track.samples[(state.trackSampleIndex + step) % n];
      const absC = Math.abs(s.curvature);
      if (absC > peakAbsCurv) {
        peakAbsCurv = absC;
        peakCurv = s.curvature;
        peakStep = step;
      }
    }

    // Threshold tuned for Tai-9 hairpins & coastal/oldstreet corners (1/R in 1/m)
    if (peakAbsCurv < 0.011) {
      this.cornerSignEl.classList.remove('visible');
      return;
    }

    const distMeters = Math.round(peakStep * metersPerSample);
    // In Three.js Y-up, cross(prevTangent, nextTangent).y < 0 means turning RIGHT
    const isRight = peakCurv < 0;

    let severity: 'hairpin' | 'sharp' | 'medium' = 'medium';
    let label = isRight ? '中右彎' : '中左彎';
    let arrow = isRight ? '▶' : '◀';

    if (peakAbsCurv >= 0.025) {
      severity = 'hairpin';
      label = isRight ? '髮夾右彎' : '髮夾左彎';
      arrow = isRight ? '▶▶' : '◀◀';
    } else if (peakAbsCurv >= 0.017) {
      severity = 'sharp';
      label = isRight ? '急右彎' : '急左彎';
      arrow = isRight ? '▶' : '◀';
    }

    this.cornerSignEl.dataset.severity = severity;
    this.cornerSignEl.dataset.dir = isRight ? 'right' : 'left';
    this.cornerArrowEl.textContent = arrow;
    this.cornerLabelEl.textContent = label;
    this.cornerDistEl.textContent = distMeters <= 28 ? 'APEX!' : `${distMeters}m`;
    this.cornerSignEl.classList.add('visible');
  }

  private updateCheckpoints(trackT: number, track: TrackData): void {
    const cps = track.checkpoints;

    if (this.nextCheckpointIdx < cps.length) {
      const targetT = cps[this.nextCheckpointIdx];
      if (this.prevTrackT < targetT && trackT >= targetT && trackT - this.prevTrackT < 0.2) {
        const cpIdx = this.nextCheckpointIdx;
        this.currentCheckpointSplits[cpIdx] = this.lapTimeMs;
        this.nextCheckpointIdx++;

        // Mark pip cleared
        const pip = this.checkpointPipsEl?.querySelector(`[data-idx="${cpIdx}"]`);
        pip?.classList.add('cleared');

        // Split delta against previous best lap split
        if (this.splitDeltaEl && this.bestCheckpointSplits[cpIdx] !== undefined) {
          const deltaSec = (this.lapTimeMs - this.bestCheckpointSplits[cpIdx]) / 1000;
          const faster = deltaSec <= 0;
          this.splitDeltaEl.textContent = `${faster ? '' : '+'}${deltaSec.toFixed(2)}s`;
          this.splitDeltaEl.classList.toggle('faster', faster);
          this.splitDeltaEl.classList.toggle('slower', !faster);
          this.splitDeltaEl.classList.add('show');
          this.splitDeltaTimer = 2.6;
        }

        this.uiSounds.playCheckpoint();
        this.showToast(`SECTOR ${this.nextCheckpointIdx} / ${cps.length} CLEAR`, 1.7);
      }
    } else {
      // Crossing start/finish line
      if (this.prevTrackT > 0.85 && trackT < 0.15) {
        const finishedMs = this.lapTimeMs;
        const lapDriftPts = this.totalDriftPts - this.lapStartDriftPts;
        const prevBest = this.bestLapMs;
        const isNewBest = prevBest === null || finishedMs < prevBest;

        if (isNewBest) {
          this.saveBestLap(finishedMs);
          this.uiSounds.playNewBest();
        } else {
          this.uiSounds.playCheckpoint();
        }

        this.showLapSummary(this.lap, finishedMs, prevBest, lapDriftPts, isNewBest);

        this.lap++;
        this.lapCounterEl.textContent = String(this.lap);
        this.lapTimeMs = 0;
        this.nextCheckpointIdx = 0;
        this.currentCheckpointSplits = [];
        this.lapStartDriftPts = this.totalDriftPts;
        if (this.checkpointPipsEl) {
          this.checkpointPipsEl.querySelectorAll('.cp-pip').forEach((el) => el.classList.remove('cleared'));
        }
      }
    }

    this.prevTrackT = trackT;
  }

  private showLapSummary(
    completedLap: number,
    timeMs: number,
    prevBestMs: number | null,
    lapDriftPts: number,
    isNewBest: boolean
  ): void {
    if (!this.lapSummaryEl) return;
    if (this.lapSummaryTitleEl) {
      this.lapSummaryTitleEl.textContent = isNewBest
        ? `NEW RECORD・LAP ${completedLap}`
        : `LAP ${completedLap} COMPLETE`;
    }
    if (this.lapSummaryTimeEl) {
      this.lapSummaryTimeEl.textContent = formatRaceTime(timeMs);
    }
    if (this.lapSummaryDeltaEl) {
      if (prevBestMs === null) {
        this.lapSummaryDeltaEl.textContent = 'FIRST RECORD SET';
        this.lapSummaryDeltaEl.className = 'lap-summary-delta faster';
      } else {
        const deltaSec = (timeMs - prevBestMs) / 1000;
        this.lapSummaryDeltaEl.textContent = `${deltaSec <= 0 ? '' : '+'}${deltaSec.toFixed(2)}s vs BEST`;
        this.lapSummaryDeltaEl.className = `lap-summary-delta ${deltaSec <= 0 ? 'faster' : 'slower'}`;
      }
    }
    if (this.lapSummaryDriftEl) {
      this.lapSummaryDriftEl.textContent = `${lapDriftPts.toLocaleString()} PTS`;
    }
    if (this.lapSummaryRankEl) {
      const rank = isNewBest || lapDriftPts >= 6000 ? 'S' : lapDriftPts >= 2500 ? 'A' : 'B';
      this.lapSummaryRankEl.textContent = rank;
    }

    this.lapSummaryEl.classList.add('show');
    this.lapSummaryTimer = 4.2;
  }

  private showBankPopup(text: string, lost = false): void {
    if (!this.driftBankPopupEl) return;
    this.driftBankPopupEl.textContent = text;
    this.driftBankPopupEl.classList.toggle('lost', lost);
    this.driftBankPopupEl.classList.remove('show');
    void this.driftBankPopupEl.offsetWidth;
    this.driftBankPopupEl.classList.add('show');
    this.bankPopupTimer = 1.35;
  }

  private updateDriftScore(dt: number, state: CarState): void {
    if (state.collisionImpact > 0.35 && this.currentDriftPts > 0) {
      this.currentDriftPts = 0;
      this.driftMultiplier = 1.0;
      this.driftDuration = 0;
      this.driftGraceTimer = 0;
      this.driftPanelEl.classList.remove('active');
      this.uiSounds.playDriftLost();
      this.showBankPopup('DRIFT LOST', true);
      return;
    }

    if (state.isDrifting && state.speedAbs > 10) {
      this.driftDuration += dt;
      this.driftGraceTimer = this.driftGraceMax;
      this.driftMultiplier = Math.min(5.0, 1.0 + Math.floor(this.driftDuration / 1.35) * 0.5);
      const rate = (145 + state.speedAbs * 9.5) * state.driftIntensity;
      this.currentDriftPts += rate * dt;

      const slipDeg = Math.min(68, Math.round(Math.abs((state.slipAngle * 180) / Math.PI)));
      this.driftCurrentEl.textContent = Math.round(this.currentDriftPts).toLocaleString();
      this.driftMultEl.textContent = `×${this.driftMultiplier.toFixed(1)}`;
      if (this.driftAngleEl) this.driftAngleEl.textContent = `${slipDeg}°`;
      if (this.driftTagEl) {
        this.driftTagEl.textContent = getDriftRankLabel(this.currentDriftPts, this.driftMultiplier);
      }
      if (this.driftDecayFillEl) {
        this.driftDecayFillEl.style.width = '100%';
      }
      this.driftPanelEl.classList.add('active');
    } else if (this.currentDriftPts > 0) {
      this.driftGraceTimer -= dt;
      if (this.driftDecayFillEl) {
        const pct = Math.max(0, (this.driftGraceTimer / this.driftGraceMax) * 100);
        this.driftDecayFillEl.style.width = `${pct.toFixed(0)}%`;
      }
      if (this.driftGraceTimer <= 0) {
        const banked = Math.round(this.currentDriftPts * this.driftMultiplier);
        this.totalDriftPts += banked;
        this.totalDriftEl.textContent = this.totalDriftPts.toLocaleString();
        if (this.driftTierEl) {
          this.driftTierEl.textContent = getTotalDriftTier(this.totalDriftPts);
        }
        this.uiSounds.playDriftBank(this.driftMultiplier);
        this.showBankPopup(`+${banked.toLocaleString()} BANKED`);
        this.currentDriftPts = 0;
        this.driftMultiplier = 1.0;
        this.driftDuration = 0;
        this.driftPanelEl.classList.remove('active');
      }
    }
  }

  private drawMinimap(state: CarState): void {
    const liveDpr = Math.min(window.devicePixelRatio || 1, 2);
    if (liveDpr !== this.minimapDpr) {
      this.resizeCanvases();
    }

    const ctx = this.minimapCtx;
    const w = this.minimapCanvas.width;
    const h = this.minimapCanvas.height;
    const dpr = this.minimapDpr;

    ctx.clearRect(0, 0, w, h);

    if (this.minimapMode === 'radar') {
      this.drawRadarMinimap(ctx, w, h, dpr, state);
    } else {
      this.drawCourseMinimap(ctx, w, h, dpr, state);
    }
  }

  private drawRadarMinimap(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    dpr: number,
    state: CarState
  ): void {
    const cx = w * 0.5;
    const cy = h * 0.58;
    const zoom = 0.52 * dpr * (w / (156 * dpr));

    // Subtle radar grid rings
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1 * dpr;
    ctx.beginPath();
    ctx.arc(cx, cy, w * 0.24, 0, Math.PI * 2);
    ctx.arc(cx, cy, w * 0.44, 0, Math.PI * 2);
    ctx.stroke();

    // Rotate world so car forward vector points straight UP (-Y in canvas)
    const headingAngle = Math.atan2(state.forward.x, -state.forward.z);
    ctx.translate(cx, cy);
    ctx.rotate(-headingAngle);
    ctx.scale(zoom, zoom);
    ctx.translate(-state.position.x, -state.position.z);

    if (this.trackCenterPoints.length > 1) {
      // Road outer glow
      ctx.beginPath();
      ctx.moveTo(this.trackCenterPoints[0][0], this.trackCenterPoints[0][1]);
      for (let i = 1; i < this.trackCenterPoints.length; i++) {
        ctx.lineTo(this.trackCenterPoints[i][0], this.trackCenterPoints[i][1]);
      }
      ctx.closePath();
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(180, 210, 235, 0.25)';
      ctx.lineWidth = 16;
      ctx.stroke();

      ctx.strokeStyle = 'rgba(20, 28, 38, 0.9)';
      ctx.lineWidth = 12;
      ctx.stroke();

      ctx.strokeStyle = this.routeAccent;
      ctx.lineWidth = 2.6;
      ctx.stroke();

      // Start gate
      const [sx, sy] = this.trackCenterPoints[0];
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(sx, sy, 8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Headlight vision cone (pointing straight up)
    const coneGrad = ctx.createRadialGradient(cx, cy, 2 * dpr, cx, cy - 32 * dpr, 42 * dpr);
    coneGrad.addColorStop(0, 'rgba(255, 255, 255, 0.24)');
    coneGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = coneGrad;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, 42 * dpr, -Math.PI * 0.72, -Math.PI * 0.28);
    ctx.closePath();
    ctx.fill();

    // Crisp motorsport player chevron
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = state.isDrifting ? '#ff9f1c' : '#00e5ff';
    ctx.shadowColor = state.isDrifting ? '#ff9f1c' : '#00e5ff';
    ctx.shadowBlur = 10 * dpr;
    ctx.beginPath();
    ctx.moveTo(0, -8 * dpr);
    ctx.lineTo(5.8 * dpr, 6 * dpr);
    ctx.lineTo(0, 3 * dpr);
    ctx.lineTo(-5.8 * dpr, 6 * dpr);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.2 * dpr;
    ctx.stroke();
    ctx.restore();
  }

  private drawCourseMinimap(
    ctx: CanvasRenderingContext2D,
    _w: number,
    _h: number,
    dpr: number,
    state: CarState
  ): void {
    if (this.mapPoints.length > 1) {
      ctx.beginPath();
      ctx.moveTo(this.mapPoints[0][0], this.mapPoints[0][1]);
      for (let i = 1; i < this.mapPoints.length; i++) {
        ctx.lineTo(this.mapPoints[i][0], this.mapPoints[i][1]);
      }
      ctx.closePath();
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(220, 235, 248, 0.22)';
      ctx.lineWidth = 6 * dpr;
      ctx.stroke();

      ctx.strokeStyle = this.routeAccent;
      ctx.lineWidth = 1.8 * dpr;
      ctx.stroke();

      // Checkpoint diamonds
      for (let i = 0; i < this.checkpointMapPoints.length; i++) {
        const [cx, cy] = this.checkpointMapPoints[i];
        const cleared = i < this.nextCheckpointIdx;
        ctx.fillStyle = cleared ? '#2ec4b6' : '#ffd166';
        ctx.beginPath();
        ctx.arc(cx, cy, 2.5 * dpr, 0, Math.PI * 2);
        ctx.fill();
      }

      // Start/Finish gate
      const [sx, sy] = this.mapPoints[0];
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(sx, sy, 3.8 * dpr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Player chevron
    const [px, py] = this.projectToMap(state.position.x, state.position.z);
    const angle = Math.atan2(state.forward.z, state.forward.x) + Math.PI * 0.5;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(angle);
    ctx.fillStyle = state.isDrifting ? '#ff9f1c' : '#00e5ff';
    ctx.beginPath();
    ctx.moveTo(0, -6.5 * dpr);
    ctx.lineTo(4.6 * dpr, 4.8 * dpr);
    ctx.lineTo(0, 2.2 * dpr);
    ctx.lineTo(-4.6 * dpr, 4.8 * dpr);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.2 * dpr;
    ctx.stroke();
    ctx.restore();
  }
}
