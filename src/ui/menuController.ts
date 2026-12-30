import { BgmTrackId } from '../core/bgm';
import { CAMERA_VIEW_LABELS, CAMERA_VIEW_ORDER, CameraViewMode } from '../core/cameraRig';
import { MobileSteerMode } from '../core/input';
import {
  COASTAL_LIGHT_LABELS,
  CoastalLightMode,
  OLDSTREET_LIGHT_LABELS,
  ROUTE_CONFIGS,
  ROUTE_ORDER,
  RouteId,
} from '../track/routeConfig';
import { BIKE_POSE_LABELS, BikePoseMode } from '../vehicle/bikeModel';
import { VehicleType } from '../vehicle/carPhysics';
import { outfitsFor } from '../vehicle/outfits';
import { BGM_META, ROUTE_META, VEHICLE_META, VEHICLE_ORDER } from './catalog';
import { formatRaceTime, getStoredBestLapMs } from './hud';
import { UiSoundEngine } from './uiSounds';

export type UiState = 'launch' | 'driving' | 'garage';
export type GarageTab = 'route' | 'garage' | 'audio' | 'controls';

export interface MenuSnapshot {
  routeId: RouteId;
  lightMode: CoastalLightMode;
  vehicleType: VehicleType;
  isAltPaint: boolean;
  outfitIndex: number;
  bikePoseMode: BikePoseMode;
  cameraViewMode: CameraViewMode;
  bgmTrackId: BgmTrackId;
  sfxMuted: boolean;
  uiSoundEnabled: boolean;
  mobileSteerMode: MobileSteerMode;
  autoGas: boolean;
  hapticsEnabled: boolean;
}

export interface MenuCallbacks {
  onStartRun: () => void;
  onResume: () => void;
  onOpenGarage: (tab?: GarageTab) => void;
  onSelectRoute: (routeId: RouteId) => void;
  onSelectVehicle: (vehicle: VehicleType) => void;
  onSelectPaint: (isAlt: boolean) => void;
  onSelectOutfit: (index: number) => void;
  onSelectLight: (mode: CoastalLightMode) => void;
  onSelectBikePose: (mode: BikePoseMode) => void;
  onSelectCamera: (mode: CameraViewMode) => void;
  onSelectBgm: (id: BgmTrackId) => void;
  onToggleSfx: () => void;
  onToggleUiSound: () => void;
  onResetLap: () => void;
  onSelectMobileSteerMode: (mode: MobileSteerMode) => void;
  onToggleAutoGas: () => void;
  onToggleHaptics: () => void;
  onCycleCamera: () => void;
  onCycleBikePose: () => void;
  onCyclePaint: () => void;
  onCycleOutfit: () => void;
  onCycleBgm: () => void;
  onCycleVehicle: () => void;
  onCycleRoute: () => void;
  onToggleLight: () => void;
}

const BIKE_POSE_ORDER: BikePoseMode[] = [
  'auto',
  'seated',
  'standing',
  'tuck',
  'forearm',
  'supertuck',
  'superman',
];

export class MenuController {
  private uiState: UiState = 'launch';
  private lastFocusedBeforeGarage: HTMLElement | null = null;

  private readonly launchOverlayEl = document.getElementById('launch-overlay');
  private readonly garageOverlayEl = document.getElementById('garage-overlay');
  private readonly hudEl = document.getElementById('hud');
  private readonly mobileControlsEl = document.getElementById('mobile-controls');

  private readonly launchRouteList = document.getElementById('launch-route-list')!;
  private readonly launchVehicleList = document.getElementById('launch-vehicle-list')!;
  private readonly launchSpecCard = document.getElementById('launch-spec-card')!;
  private readonly launchRouteShield = document.getElementById('launch-route-shield');
  private readonly launchRouteTag = document.getElementById('launch-route-tag');

  private readonly garageRouteGrid = document.getElementById('garage-route-grid')!;
  private readonly garageLightSection = document.getElementById('garage-light-section')!;
  private readonly garageLightButtons = document.getElementById('garage-light-buttons')!;
  private readonly garageVehicleGrid = document.getElementById('garage-vehicle-grid')!;
  private readonly garagePaintRow = document.getElementById('garage-paint-row')!;
  private readonly garageOutfitSection = document.getElementById('garage-outfit-section')!;
  private readonly garageOutfitGrid = document.getElementById('garage-outfit-grid')!;
  private readonly garagePoseSection = document.getElementById('garage-pose-section')!;
  private readonly garagePoseGrid = document.getElementById('garage-pose-grid')!;
  private readonly garageCameraGrid = document.getElementById('garage-camera-grid')!;
  private readonly garageBgmGrid = document.getElementById('garage-bgm-grid')!;

  private readonly sfxToggleBtn = document.getElementById('toggle-sfx');
  private readonly uiSoundToggleBtn = document.getElementById('toggle-ui-sound');
  private readonly autoGasToggleBtn = document.getElementById('toggle-auto-gas');
  private readonly hapticsToggleBtn = document.getElementById('toggle-haptics');
  private readonly steerPadBtn = document.getElementById('btn-steer-pad');
  private readonly steerWheelBtn = document.getElementById('btn-steer-wheel');

  // Quick Dock buttons in driving HUD
  private readonly dockRouteVal = document.getElementById('dock-route-val');
  private readonly dockVehicleVal = document.getElementById('dock-vehicle-val');
  private readonly dockCamVal = document.getElementById('dock-cam-val');
  private readonly dockBgmVal = document.getElementById('dock-bgm-val');
  private readonly dockLightBtn = document.getElementById('dock-btn-light');
  private readonly dockLightVal = document.getElementById('dock-light-val');
  private readonly dockOutfitBtn = document.getElementById('dock-btn-outfit');
  private readonly dockOutfitVal = document.getElementById('dock-outfit-val');
  private readonly dockPoseBtn = document.getElementById('dock-btn-pose');
  private readonly dockPoseVal = document.getElementById('dock-pose-val');
  private readonly mobilePoseBtn = document.getElementById('mobile-quick-pose');
  private readonly mobileCamLabel = document.getElementById('mobile-quick-cam-label');

  constructor(
    private readonly cb: MenuCallbacks,
    private readonly uiSounds: UiSoundEngine
  ) {
    this.buildStaticControls();
    this.bindStaticButtons();
    window.addEventListener('keydown', this.onOverlayFocusTrap, true);
    this.setUiState('launch');
  }

  public getUiState(): UiState {
    return this.uiState;
  }

  private setRegionInert(el: HTMLElement | null, isInert: boolean): void {
    if (!el) return;
    el.inert = isInert;
    if (isInert) {
      el.setAttribute('aria-hidden', 'true');
    } else {
      el.removeAttribute('aria-hidden');
    }
  }

  private getFocusableElements(container: HTMLElement | null): HTMLElement[] {
    if (!container) return [];
    const selector =
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    return Array.from(container.querySelectorAll<HTMLElement>(selector)).filter((el) => {
      if (el.closest('[inert]') || el.closest('[aria-hidden="true"]')) return false;
      const style = window.getComputedStyle(el);
      return (
        style.display !== 'none' &&
        style.visibility !== 'hidden' &&
        el.getClientRects().length > 0
      );
    });
  }

  private getActiveOverlay(): HTMLElement | null {
    if (this.uiState === 'launch') return this.launchOverlayEl;
    if (this.uiState === 'garage') return this.garageOverlayEl;
    return null;
  }

  private onOverlayFocusTrap = (e: KeyboardEvent): void => {
    if (e.key !== 'Tab') return;
    const overlay = this.getActiveOverlay();
    if (!overlay) return;

    const focusables = this.getFocusableElements(overlay);
    if (focusables.length === 0) return;

    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    const active = document.activeElement as HTMLElement | null;

    if (!active || !overlay.contains(active)) {
      e.preventDefault();
      (e.shiftKey ? last : first).focus();
      return;
    }

    if (e.shiftKey && active === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && active === last) {
      e.preventDefault();
      first.focus();
    }
  };

  public setUiState(state: UiState, openTab?: GarageTab): void {
    const prevState = this.uiState;

    // Remember which control triggered the garage overlay so focus restores cleanly on close
    if (state === 'garage' && prevState !== 'garage') {
      const active = document.activeElement;
      if (active instanceof HTMLElement && active !== document.body) {
        this.lastFocusedBeforeGarage = active;
      } else if (prevState === 'driving') {
        this.lastFocusedBeforeGarage = document.getElementById('btn-hud-garage');
      } else {
        this.lastFocusedBeforeGarage = null;
      }
    }

    this.uiState = state;
    document.body.dataset.uiState = state;
    if (openTab) {
      this.setActiveTab(openTab);
    }

    // Strict focus & screen-reader isolation between overlays and underlying HUD/controls
    this.setRegionInert(this.launchOverlayEl, state !== 'launch');
    this.setRegionInert(this.garageOverlayEl, state !== 'garage');
    this.setRegionInert(this.hudEl, state !== 'driving');
    this.setRegionInert(this.mobileControlsEl, state !== 'driving');

    // Move focus into opened overlay, or restore previous trigger when closing
    if (state === 'launch' || state === 'garage') {
      const overlay = state === 'launch' ? this.launchOverlayEl : this.garageOverlayEl;
      const focusFirst = () => {
        if (this.uiState !== state) return;
        const focusables = this.getFocusableElements(overlay);
        focusables[0]?.focus({ preventScroll: true });
      };
      focusFirst();
      requestAnimationFrame(focusFirst);
    } else if (prevState === 'garage') {
      const restoreTarget = this.lastFocusedBeforeGarage;
      this.lastFocusedBeforeGarage = null;
      const restoreFocus = () => {
        if (this.uiState !== 'driving') return;
        if (
          restoreTarget &&
          restoreTarget.isConnected &&
          !restoreTarget.closest('[inert]') &&
          restoreTarget.getClientRects().length > 0
        ) {
          restoreTarget.focus({ preventScroll: true });
        }
      };
      restoreFocus();
      requestAnimationFrame(restoreFocus);
    }
  }

  public setActiveTab(tab: GarageTab): void {
    document.querySelectorAll<HTMLButtonElement>('.garage-tab-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === tab);
    });
    document.querySelectorAll<HTMLElement>('.garage-panel-pane').forEach((pane) => {
      pane.classList.toggle('active', pane.dataset.pane === tab);
    });
  }

  private bindHoverSound(el: Element | null): void {
    if (!el) return;
    el.addEventListener('pointerenter', (e) => {
      if ((e as PointerEvent).pointerType === 'mouse') {
        this.uiSounds.playHover();
      }
    });
  }

  private buildStaticControls(): void {
    // 1. Launch Route Cards
    this.launchRouteList.innerHTML = ROUTE_ORDER.map((id) => {
      const cfg = ROUTE_CONFIGS[id];
      const meta = ROUTE_META[id];
      return `
        <button class="launch-route-card" type="button" data-route-id="${id}">
          <div class="launch-route-thumb" style="background-image: url('${meta.image}')"></div>
          <div class="launch-route-scrim"></div>
          <div class="launch-route-content">
            <div class="launch-route-top">
              <span class="mini-shield" style="background:${cfg.badgeColor}">${cfg.badgeText}</span>
              <span class="launch-route-dist">${meta.lengthLabel}</span>
            </div>
            <div class="launch-route-title">${cfg.shortLabel}</div>
            <div class="launch-route-best" data-best-route="${id}">BEST --:--.--</div>
          </div>
        </button>
      `;
    }).join('');

    this.launchRouteList.querySelectorAll<HTMLButtonElement>('[data-route-id]').forEach((btn) => {
      this.bindHoverSound(btn);
      btn.addEventListener('click', () => {
        const id = btn.dataset.routeId as RouteId;
        this.uiSounds.playSelect();
        this.cb.onSelectRoute(id);
      });
    });

    // 2. Launch Vehicle Chips
    this.launchVehicleList.innerHTML = VEHICLE_ORDER.map((id) => {
      const v = VEHICLE_META[id];
      return `
        <button class="launch-veh-chip" type="button" data-veh-id="${id}">
          <span class="veh-svg">${v.iconSvg}</span>
          <span class="veh-chip-name">${v.name}</span>
        </button>
      `;
    }).join('');

    this.launchVehicleList.querySelectorAll<HTMLButtonElement>('[data-veh-id]').forEach((btn) => {
      this.bindHoverSound(btn);
      btn.addEventListener('click', () => {
        const id = btn.dataset.vehId as VehicleType;
        this.uiSounds.playSelect();
        this.cb.onSelectVehicle(id);
      });
    });

    // 3. Garage Route Grid (Rich illustrated cards)
    this.garageRouteGrid.innerHTML = ROUTE_ORDER.map((id) => {
      const cfg = ROUTE_CONFIGS[id];
      const meta = ROUTE_META[id];
      const stars = '★'.repeat(meta.difficultyLevel) + '☆'.repeat(3 - meta.difficultyLevel);
      return `
        <button class="garage-route-card" type="button" data-g-route="${id}">
          <div class="garage-route-img" style="background-image: url('${meta.image}')">
            <span class="garage-route-tag">${meta.tag}</span>
            <span class="garage-route-len">${meta.lengthLabel}</span>
          </div>
          <div class="garage-route-body">
            <div class="garage-route-head">
              <span class="mini-shield" style="background:${cfg.badgeColor}">${cfg.badgeText}</span>
              <div>
                <div class="garage-route-name">${cfg.routeName}</div>
                <div class="garage-route-diff">${stars} ${meta.difficulty}</div>
              </div>
            </div>
            <p class="garage-route-desc">${meta.description}</p>
            <div class="garage-route-foot">
              <span class="garage-route-best-label">BEST LAP</span>
              <span class="garage-route-best-val" data-best-route="${id}">--:--.--</span>
            </div>
          </div>
        </button>
      `;
    }).join('');

    this.garageRouteGrid.querySelectorAll<HTMLButtonElement>('[data-g-route]').forEach((btn) => {
      this.bindHoverSound(btn);
      btn.addEventListener('click', () => {
        const id = btn.dataset.gRoute as RouteId;
        this.uiSounds.playSelect();
        this.cb.onSelectRoute(id);
      });
    });

    // 4. Garage Vehicle Cards
    this.garageVehicleGrid.innerHTML = VEHICLE_ORDER.map((id) => {
      const v = VEHICLE_META[id];
      return `
        <button class="garage-veh-card" type="button" data-g-veh="${id}">
          <div class="garage-veh-top">
            <div>
              <div class="garage-veh-brand">${v.brand}</div>
              <div class="garage-veh-name">${v.name}</div>
            </div>
            <div class="garage-veh-spd">${v.topSpeedKmh}<span>KM/H</span></div>
          </div>
          <div class="garage-veh-svg">${v.iconSvg}</div>
          <div class="garage-veh-cat">${v.category}</div>
          <div class="stat-bars">
            <div class="stat-row"><span>極速</span><div class="stat-track"><i style="width:${v.stats.speed}%"></i></div></div>
            <div class="stat-row"><span>操控</span><div class="stat-track"><i style="width:${v.stats.handling}%"></i></div></div>
            <div class="stat-row"><span>甩尾</span><div class="stat-track"><i style="width:${v.stats.drift}%"></i></div></div>
          </div>
        </button>
      `;
    }).join('');

    this.garageVehicleGrid.querySelectorAll<HTMLButtonElement>('[data-g-veh]').forEach((btn) => {
      this.bindHoverSound(btn);
      btn.addEventListener('click', () => {
        const id = btn.dataset.gVeh as VehicleType;
        this.uiSounds.playSelect();
        this.cb.onSelectVehicle(id);
      });
    });

    // 5. Garage Bike Pose Grid
    this.garagePoseGrid.innerHTML = BIKE_POSE_ORDER.map((pose) => {
      return `<button class="pill-choice" type="button" data-g-pose="${pose}">${BIKE_POSE_LABELS[pose]}</button>`;
    }).join('');

    this.garagePoseGrid.querySelectorAll<HTMLButtonElement>('[data-g-pose]').forEach((btn) => {
      this.bindHoverSound(btn);
      btn.addEventListener('click', () => {
        this.uiSounds.playClick();
        this.cb.onSelectBikePose(btn.dataset.gPose as BikePoseMode);
      });
    });

    // 6. Garage Camera Views
    this.garageCameraGrid.innerHTML = CAMERA_VIEW_ORDER.map((mode) => {
      return `<button class="pill-choice cam-choice" type="button" data-g-cam="${mode}">
        <span class="cam-choice-title">${CAMERA_VIEW_LABELS[mode]}</span>
        <span class="cam-choice-code">${mode.toUpperCase()}</span>
      </button>`;
    }).join('');

    this.garageCameraGrid.querySelectorAll<HTMLButtonElement>('[data-g-cam]').forEach((btn) => {
      this.bindHoverSound(btn);
      btn.addEventListener('click', () => {
        this.uiSounds.playClick();
        this.cb.onSelectCamera(btn.dataset.gCam as CameraViewMode);
      });
    });

    // 7. Garage BGM Radio Deck
    this.garageBgmGrid.innerHTML = BGM_META.map((track) => {
      return `
        <button class="radio-card" type="button" data-g-bgm="${track.id}">
          <div class="radio-eq" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
          <div class="radio-info">
            <div class="radio-title">${track.title}</div>
            <div class="radio-sub">${track.subtitle}</div>
          </div>
          <span class="radio-bpm">${track.bpm}</span>
        </button>
      `;
    }).join('');

    this.garageBgmGrid.querySelectorAll<HTMLButtonElement>('[data-g-bgm]').forEach((btn) => {
      this.bindHoverSound(btn);
      btn.addEventListener('click', () => {
        this.uiSounds.playSelect();
        this.cb.onSelectBgm(btn.dataset.gBgm as BgmTrackId);
      });
    });
  }

  private bindStaticButtons(): void {
    // Launch Primary CTA
    const startBtn = document.getElementById('btn-start-run');
    this.bindHoverSound(startBtn);
    startBtn?.addEventListener('click', () => {
      this.uiSounds.playLaunch();
      this.cb.onStartRun();
    });

    const launchGarageBtn = document.getElementById('btn-launch-garage');
    this.bindHoverSound(launchGarageBtn);
    launchGarageBtn?.addEventListener('click', () => {
      this.uiSounds.playClick();
      this.cb.onOpenGarage('controls');
    });

    // Garage tabs
    document.querySelectorAll<HTMLButtonElement>('.garage-tab-btn').forEach((btn) => {
      this.bindHoverSound(btn);
      btn.addEventListener('click', () => {
        this.uiSounds.playClick();
        this.setActiveTab(btn.dataset.tab as GarageTab);
      });
    });

    // Garage header close & footer resume/reset
    const closeBtns = [
      document.getElementById('btn-garage-close'),
      document.getElementById('btn-garage-resume'),
    ];
    closeBtns.forEach((b) => {
      this.bindHoverSound(b);
      b?.addEventListener('click', () => {
        this.uiSounds.playLaunch();
        this.cb.onResume();
      });
    });

    const garageResetBtn = document.getElementById('btn-garage-reset');
    this.bindHoverSound(garageResetBtn);
    garageResetBtn?.addEventListener('click', () => {
      this.uiSounds.playClick();
      this.cb.onResetLap();
      this.cb.onResume();
    });

    // HUD top-left Pause / Garage button
    const hudMenuBtn = document.getElementById('btn-hud-garage');
    this.bindHoverSound(hudMenuBtn);
    hudMenuBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.uiSounds.playClick();
      this.cb.onOpenGarage();
    });

    // Audio & Controls switches
    this.sfxToggleBtn?.addEventListener('click', () => {
      this.uiSounds.playClick();
      this.cb.onToggleSfx();
    });
    this.uiSoundToggleBtn?.addEventListener('click', () => {
      this.cb.onToggleUiSound();
      this.uiSounds.playClick();
    });
    this.autoGasToggleBtn?.addEventListener('click', () => {
      this.uiSounds.playClick();
      this.cb.onToggleAutoGas();
    });
    this.hapticsToggleBtn?.addEventListener('click', () => {
      this.uiSounds.playClick();
      this.cb.onToggleHaptics();
    });
    this.steerPadBtn?.addEventListener('click', () => {
      this.uiSounds.playSelect();
      this.cb.onSelectMobileSteerMode('pad');
    });
    this.steerWheelBtn?.addEventListener('click', () => {
      this.uiSounds.playSelect();
      this.cb.onSelectMobileSteerMode('wheel');
    });

    // Desktop Quick Dock actions
    const bindDock = (id: string, fn: () => void) => {
      const el = document.getElementById(id);
      this.bindHoverSound(el);
      el?.addEventListener('click', (e) => {
        e.stopPropagation();
        this.uiSounds.playClick();
        fn();
      });
    };
    bindDock('dock-btn-garage', () => this.cb.onOpenGarage());
    bindDock('dock-btn-route', () => this.cb.onCycleRoute());
    bindDock('dock-btn-vehicle', () => this.cb.onCycleVehicle());
    bindDock('dock-btn-paint', () => this.cb.onCyclePaint());
    bindDock('dock-btn-cam', () => this.cb.onCycleCamera());
    bindDock('dock-btn-light', () => this.cb.onToggleLight());
    bindDock('dock-btn-outfit', () => this.cb.onCycleOutfit());
    bindDock('dock-btn-pose', () => this.cb.onCycleBikePose());
    bindDock('dock-btn-bgm', () => this.cb.onCycleBgm());
    bindDock('dock-btn-reset', () => this.cb.onResetLap());

    // Mobile Quick Floating buttons (Cam & Bike Pose)
    document.getElementById('mobile-quick-cam')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.uiSounds.playClick();
      this.cb.onCycleCamera();
    });
    this.mobilePoseBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.uiSounds.playClick();
      this.cb.onCycleBikePose();
    });
  }

  private bindOutfitButtons(container: HTMLElement, key: 'launchOutfit' | 'gOutfit'): void {
    container.querySelectorAll<HTMLButtonElement>('button').forEach((btn) => {
      const index = btn.dataset[key];
      if (index === undefined) return;
      this.bindHoverSound(btn);
      btn.addEventListener('click', () => {
        // Enter starts the run and also clicks the focused colour again
        if (btn.classList.contains('active')) return;
        this.uiSounds.playClick();
        this.cb.onSelectOutfit(Number(index));
        // The menu was rebuilt; keep keyboard focus on the chosen colour
        Array.from(container.querySelectorAll<HTMLButtonElement>('button'))
          .find((el) => el.dataset[key] === index)
          ?.focus();
      });
    });
  }

  public sync(s: MenuSnapshot): void {
    const routeCfg = ROUTE_CONFIGS[s.routeId];
    const routeMeta = ROUTE_META[s.routeId];
    const vehMeta = VEHICLE_META[s.vehicleType];
    const outfits = outfitsFor(s.vehicleType);

    // Update launch hero badge
    if (this.launchRouteShield) {
      this.launchRouteShield.textContent = routeCfg.badgeText;
      this.launchRouteShield.style.background = routeCfg.badgeColor;
    }
    if (this.launchRouteTag) {
      this.launchRouteTag.textContent = `${routeMeta.tag}・${routeCfg.routeName}`;
    }

    // Active Route cards (Launch & Garage)
    this.launchRouteList.querySelectorAll<HTMLElement>('[data-route-id]').forEach((el) => {
      el.classList.toggle('active', el.dataset.routeId === s.routeId);
    });
    this.garageRouteGrid.querySelectorAll<HTMLElement>('[data-g-route]').forEach((el) => {
      el.classList.toggle('active', el.dataset.gRoute === s.routeId);
    });

    // Update Best Lap times on all route cards
    document.querySelectorAll<HTMLElement>('[data-best-route]').forEach((el) => {
      const rId = el.dataset.bestRoute as RouteId;
      const best = getStoredBestLapMs(rId);
      const formatted = best !== null ? formatRaceTime(best) : '--:--.--';
      el.textContent = el.classList.contains('launch-route-best') ? `BEST ${formatted}` : formatted;
    });

    // Active Vehicle chips (Launch & Garage)
    this.launchVehicleList.querySelectorAll<HTMLElement>('[data-veh-id]').forEach((el) => {
      el.classList.toggle('active', el.dataset.vehId === s.vehicleType);
    });
    this.garageVehicleGrid.querySelectorAll<HTMLElement>('[data-g-veh]').forEach((el) => {
      el.classList.toggle('active', el.dataset.gVeh === s.vehicleType);
    });

    // Render Launch Vehicle Spec + Paint Swatches Card
    this.launchSpecCard.innerHTML = `
      <div class="spec-card-head">
        <div>
          <span class="spec-cat">${vehMeta.category}</span>
          <div class="spec-name">${vehMeta.name}</div>
        </div>
        <div class="spec-swatches">
          ${vehMeta.paints
            .map(
              (p) => `
            <button class="swatch-btn ${p.isAlt === s.isAltPaint ? 'active' : ''}"
              type="button" data-launch-paint="${p.isAlt ? '1' : '0'}" title="${p.name}">
              <span class="swatch-dot" style="background:${p.hex}${p.accentHex ? `;box-shadow:inset 0 0 0 3px ${p.accentHex}` : ''}"></span>
              <span class="swatch-lbl">${p.name}</span>
            </button>`
            )
            .join('')}
        </div>
      </div>
      ${
        outfits.length
          ? `<div class="spec-outfit" role="group" aria-label="騎士服裝">
        <span class="spec-outfit-lbl">騎士服裝</span>
        ${outfits
          .map(
            (o, i) => `
          <button class="outfit-dot ${i === s.outfitIndex ? 'active' : ''}" type="button"
            data-launch-outfit="${i}" title="${o.name}" aria-label="${o.name}" aria-pressed="${i === s.outfitIndex}">
            <span style="background:${o.hex};box-shadow:inset 0 0 0 3px ${o.accentHex}"></span>
          </button>`
          )
          .join('')}
        <span class="spec-outfit-name">${outfits[s.outfitIndex].name}</span>
      </div>`
          : ''
      }
      <div class="spec-bars-inline">
        <div class="stat-row"><span>極速 ${vehMeta.topSpeedKmh}</span><div class="stat-track"><i style="width:${vehMeta.stats.speed}%"></i></div></div>
        <div class="stat-row"><span>操控</span><div class="stat-track"><i style="width:${vehMeta.stats.handling}%"></i></div></div>
        <div class="stat-row"><span>甩尾</span><div class="stat-track"><i style="width:${vehMeta.stats.drift}%"></i></div></div>
      </div>
    `;
    this.launchSpecCard.querySelectorAll<HTMLButtonElement>('[data-launch-paint]').forEach((btn) => {
      this.bindHoverSound(btn);
      btn.addEventListener('click', () => {
        this.uiSounds.playClick();
        this.cb.onSelectPaint(btn.dataset.launchPaint === '1');
      });
    });

    this.bindOutfitButtons(this.launchSpecCard, 'launchOutfit');

    // Garage Paint Swatches Row
    this.garagePaintRow.innerHTML = vehMeta.paints
      .map(
        (p) => `
      <button class="garage-swatch-card ${p.isAlt === s.isAltPaint ? 'active' : ''}"
        type="button" data-g-paint="${p.isAlt ? '1' : '0'}">
        <span class="swatch-dot lg" style="background:${p.hex}${p.accentHex ? `;box-shadow:inset 0 0 0 4px ${p.accentHex}` : ''}"></span>
        <span>${p.name}</span>
      </button>`
      )
      .join('');
    this.garagePaintRow.querySelectorAll<HTMLButtonElement>('[data-g-paint]').forEach((btn) => {
      this.bindHoverSound(btn);
      btn.addEventListener('click', () => {
        this.uiSounds.playClick();
        this.cb.onSelectPaint(btn.dataset.gPaint === '1');
      });
    });

    // Garage Rider Outfit Section (two-wheelers only)
    this.garageOutfitSection.style.display = outfits.length ? '' : 'none';
    this.garageOutfitGrid.innerHTML = outfits
      .map(
        (o, i) => `
      <button class="garage-swatch-card ${i === s.outfitIndex ? 'active' : ''}"
        type="button" data-g-outfit="${i}" aria-pressed="${i === s.outfitIndex}">
        <span class="swatch-dot lg" style="background:${o.hex};box-shadow:inset 0 0 0 4px ${o.accentHex}"></span>
        <span>${o.name}</span>
      </button>`
      )
      .join('');
    this.bindOutfitButtons(this.garageOutfitGrid, 'gOutfit');

    // Garage Light/Time-of-day Section
    if (routeMeta.supportsLight) {
      this.garageLightSection.style.display = '';
      const labels = s.routeId === 'oldstreet' ? OLDSTREET_LIGHT_LABELS : COASTAL_LIGHT_LABELS;
      const modes: CoastalLightMode[] = ['sunny', 'sunset'];
      this.garageLightButtons.innerHTML = modes
        .map(
          (m) => `
        <button class="pill-choice ${m === s.lightMode ? 'active' : ''}" type="button" data-g-light="${m}">
          ${m === 'sunny' ? '☀ ' : '🌇 '}${labels[m]}
        </button>`
        )
        .join('');
      this.garageLightButtons.querySelectorAll<HTMLButtonElement>('[data-g-light]').forEach((btn) => {
        this.bindHoverSound(btn);
        btn.addEventListener('click', () => {
          this.uiSounds.playSelect();
          this.cb.onSelectLight(btn.dataset.gLight as CoastalLightMode);
        });
      });
    } else {
      this.garageLightSection.style.display = 'none';
    }

    // Garage Bike Pose Section
    const isBike = s.vehicleType === 'bike';
    this.garagePoseSection.style.display = isBike ? '' : 'none';
    this.garagePoseGrid.querySelectorAll<HTMLElement>('[data-g-pose]').forEach((el) => {
      el.classList.toggle('active', el.dataset.gPose === s.bikePoseMode);
    });

    // Camera & BGM active states
    this.garageCameraGrid.querySelectorAll<HTMLElement>('[data-g-cam]').forEach((el) => {
      el.classList.toggle('active', el.dataset.gCam === s.cameraViewMode);
    });
    this.garageBgmGrid.querySelectorAll<HTMLElement>('[data-g-bgm]').forEach((el) => {
      el.classList.toggle('active', el.dataset.gBgm === s.bgmTrackId);
    });

    // Switches
    this.syncSwitch(this.sfxToggleBtn, !s.sfxMuted);
    this.syncSwitch(this.uiSoundToggleBtn, s.uiSoundEnabled);
    this.syncSwitch(this.autoGasToggleBtn, s.autoGas);
    this.syncSwitch(this.hapticsToggleBtn, s.hapticsEnabled);
    this.steerPadBtn?.classList.toggle('active', s.mobileSteerMode === 'pad');
    this.steerWheelBtn?.classList.toggle('active', s.mobileSteerMode === 'wheel');

    // Sync Desktop Quick Dock & Mobile Quick Buttons
    if (this.dockRouteVal) this.dockRouteVal.textContent = routeCfg.shortLabel;
    if (this.dockVehicleVal) this.dockVehicleVal.textContent = vehMeta.name;
    if (this.dockCamVal) this.dockCamVal.textContent = CAMERA_VIEW_LABELS[s.cameraViewMode];
    if (this.mobileCamLabel) this.mobileCamLabel.textContent = CAMERA_VIEW_LABELS[s.cameraViewMode];

    const bgmInfo = BGM_META.find((b) => b.id === s.bgmTrackId);
    if (this.dockBgmVal) this.dockBgmVal.textContent = bgmInfo ? bgmInfo.title : 'OFF';

    if (this.dockLightBtn) {
      this.dockLightBtn.style.display = routeMeta.supportsLight ? '' : 'none';
      if (this.dockLightVal) {
        this.dockLightVal.textContent =
          s.routeId === 'oldstreet'
            ? OLDSTREET_LIGHT_LABELS[s.lightMode]
            : COASTAL_LIGHT_LABELS[s.lightMode];
      }
    }
    if (this.dockOutfitBtn) {
      this.dockOutfitBtn.style.display = outfits.length ? '' : 'none';
      if (this.dockOutfitVal && outfits.length) this.dockOutfitVal.textContent = `服裝 ${outfits[s.outfitIndex].name}`;
    }
    if (this.dockPoseBtn) {
      this.dockPoseBtn.style.display = isBike ? '' : 'none';
      if (this.dockPoseVal) this.dockPoseVal.textContent = BIKE_POSE_LABELS[s.bikePoseMode];
    }
    if (this.mobilePoseBtn) {
      this.mobilePoseBtn.style.display = isBike ? '' : 'none';
    }
  }

  private syncSwitch(btn: HTMLElement | null, active: boolean): void {
    if (!btn) return;
    btn.classList.toggle('on', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    const lbl = btn.querySelector('.switch-state');
    if (lbl) lbl.textContent = active ? 'ON' : 'OFF';
  }
}
