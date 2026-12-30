export type MobileSteerMode = 'pad' | 'wheel';

export interface InputState {
  throttle: number; // 0..1
  brake: number; // 0..1
  steer: number; // -1 (right) .. +1 (left)
  handbrake: boolean;
  resetPressed: boolean;
  toggleColorPressed: boolean;
  cycleOutfitPressed: boolean;
  cycleBgmPressed: boolean;
  toggleVehiclePressed: boolean;
  toggleBikePosePressed: boolean;
  toggleRoutePressed: boolean;
  toggleLightPressed: boolean;
  cycleCameraPressed: boolean;
  toggleMenuPressed: boolean;
  confirmPressed: boolean;
}

const STORAGE_STEER_MODE = 'tai9_mobile_steer_mode';
const STORAGE_AUTO_GAS = 'tai9_mobile_auto_gas';
const STORAGE_HAPTICS = 'tai9_mobile_haptics';

export class InputManager {
  private keys = new Set<string>();
  private touchState = {
    left: false,
    right: false,
    throttle: false,
    brake: false,
    handbrake: false,
  };
  private wheelSteerValue = 0; // analog -1..+1 when using virtual steering wheel
  private wheelPointerId: number | null = null;
  private padPointerId: number | null = null;

  private mobileSteerMode: MobileSteerMode = 'pad';
  private autoGas = false;
  private hapticsEnabled = true;
  private drivingBlocked = false;

  private resetQueued = false;
  private toggleColorQueued = false;
  private cycleOutfitQueued = false;
  private cycleBgmQueued = false;
  private toggleVehicleQueued = false;
  private toggleBikePoseQueued = false;
  private toggleRouteQueued = false;
  private toggleLightQueued = false;
  private cycleCameraQueued = false;
  private toggleMenuQueued = false;
  private confirmQueued = false;
  private steerSmoothed = 0;

  private wheelDiscEl: HTMLElement | null = null;
  private steerBarFillEl: HTMLElement | null = null;

  public readonly state: InputState = {
    throttle: 0,
    brake: 0,
    steer: 0,
    handbrake: false,
    resetPressed: false,
    toggleColorPressed: false,
    cycleOutfitPressed: false,
    cycleBgmPressed: false,
    toggleVehiclePressed: false,
    toggleBikePosePressed: false,
    toggleRoutePressed: false,
    toggleLightPressed: false,
    cycleCameraPressed: false,
    toggleMenuPressed: false,
    confirmPressed: false,
  };

  constructor() {
    this.loadPreferences();
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    this.bindTouchControls();
    this.applyMobileControlMode();
  }

  private loadPreferences(): void {
    try {
      const savedMode = localStorage.getItem(STORAGE_STEER_MODE);
      if (savedMode === 'pad' || savedMode === 'wheel') {
        this.mobileSteerMode = savedMode;
      }
      this.autoGas = localStorage.getItem(STORAGE_AUTO_GAS) === '1';
      const savedHaptics = localStorage.getItem(STORAGE_HAPTICS);
      if (savedHaptics === '0') this.hapticsEnabled = false;
    } catch {
      // Ignore storage access restrictions
    }
  }

  public vibrate(ms: number | number[]): void {
    if (!this.hapticsEnabled) return;
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(ms);
      }
    } catch {
      // Ignore on unsupported platforms
    }
  }

  public setDrivingBlocked(blocked: boolean): void {
    this.drivingBlocked = blocked;
    if (blocked) {
      this.touchState.left = false;
      this.touchState.right = false;
      this.touchState.throttle = false;
      this.touchState.brake = false;
      this.touchState.handbrake = false;
      this.wheelSteerValue = 0;
    }
  }

  public getMobileSteerMode(): MobileSteerMode {
    return this.mobileSteerMode;
  }

  public setMobileSteerMode(mode: MobileSteerMode): void {
    this.mobileSteerMode = mode;
    this.wheelSteerValue = 0;
    this.touchState.left = false;
    this.touchState.right = false;
    try {
      localStorage.setItem(STORAGE_STEER_MODE, mode);
    } catch {
      // Ignore
    }
    this.applyMobileControlMode();
  }

  public getAutoGas(): boolean {
    return this.autoGas;
  }

  public setAutoGas(enabled: boolean): void {
    this.autoGas = enabled;
    try {
      localStorage.setItem(STORAGE_AUTO_GAS, enabled ? '1' : '0');
    } catch {
      // Ignore
    }
    const gasBtn = document.querySelector<HTMLElement>('#mobile-controls [data-control="throttle"]');
    gasBtn?.classList.toggle('auto-active', enabled);
  }

  public getHapticsEnabled(): boolean {
    return this.hapticsEnabled;
  }

  public setHapticsEnabled(enabled: boolean): void {
    this.hapticsEnabled = enabled;
    try {
      localStorage.setItem(STORAGE_HAPTICS, enabled ? '1' : '0');
    } catch {
      // Ignore
    }
  }

  private applyMobileControlMode(): void {
    const mobileRoot = document.getElementById('mobile-controls');
    if (mobileRoot) {
      mobileRoot.dataset.steerMode = this.mobileSteerMode;
    }
    const gasBtn = document.querySelector<HTMLElement>('#mobile-controls [data-control="throttle"]');
    gasBtn?.classList.toggle('auto-active', this.autoGas);
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (
      !this.drivingBlocked &&
      (code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight' ||
        code === 'Space')
    ) {
      e.preventDefault();
    }
    if (code === 'Escape' && !e.repeat) {
      this.toggleMenuQueued = true;
    }
    if (code === 'Enter' && !e.repeat) {
      this.confirmQueued = true;
    }
    if (code === 'KeyR' && !e.repeat) {
      this.resetQueued = true;
    }
    if (code === 'KeyC' && !e.repeat) {
      this.toggleColorQueued = true;
    }
    if (code === 'KeyO' && !e.repeat) {
      this.cycleOutfitQueued = true;
    }
    if (code === 'KeyM' && !e.repeat) {
      this.cycleBgmQueued = true;
    }
    if (code === 'KeyV' && !e.repeat) {
      this.toggleVehicleQueued = true;
    }
    if (code === 'KeyP' && !e.repeat) {
      this.toggleBikePoseQueued = true;
    }
    if (code === 'KeyT' && !e.repeat) {
      this.toggleRouteQueued = true;
    }
    if (code === 'KeyL' && !e.repeat) {
      this.toggleLightQueued = true;
    }
    if (code === 'KeyK' && !e.repeat) {
      this.cycleCameraQueued = true;
    }
    this.keys.add(code);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private onBlur = (): void => {
    this.keys.clear();
    this.touchState.left = false;
    this.touchState.right = false;
    this.touchState.throttle = false;
    this.touchState.brake = false;
    this.touchState.handbrake = false;
    this.wheelSteerValue = 0;
    this.wheelPointerId = null;
    this.padPointerId = null;
  };

  private bindTouchControls(): void {
    // 1. Pedals & Handbrake buttons
    const pedalControls: Array<'throttle' | 'brake' | 'handbrake'> = [
      'throttle',
      'brake',
      'handbrake',
    ];
    pedalControls.forEach((ctrl) => {
      const btn = document.querySelector<HTMLButtonElement>(
        `#mobile-controls [data-control="${ctrl}"]`
      );
      if (!btn) return;
      const setActive = (active: boolean) => {
        if (active && !this.touchState[ctrl]) {
          this.vibrate(ctrl === 'handbrake' ? 14 : 8);
        }
        this.touchState[ctrl] = active;
        btn.classList.toggle('active', active);
      };
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        btn.setPointerCapture(e.pointerId);
        setActive(true);
      });
      btn.addEventListener('pointerup', (e) => {
        e.preventDefault();
        setActive(false);
      });
      btn.addEventListener('pointercancel', () => setActive(false));
      btn.addEventListener('lostpointercapture', () => setActive(false));
    });

    // 2. Precision Slide-Across Dual Steering Pad (seamless thumb slide between Left & Right)
    const steerZone = document.getElementById('touch-steer-pad');
    const leftBtn = document.querySelector<HTMLElement>('#mobile-controls [data-control="left"]');
    const rightBtn = document.querySelector<HTMLElement>('#mobile-controls [data-control="right"]');
    this.steerBarFillEl = document.getElementById('touch-steer-bar-fill');

    if (steerZone && leftBtn && rightBtn) {
      const updatePadFromClientX = (clientX: number) => {
        const rect = steerZone.getBoundingClientRect();
        const midX = rect.left + rect.width * 0.5;
        const deadZone = rect.width * 0.05;
        const isLeft = clientX < midX - deadZone;
        const isRight = clientX > midX + deadZone;
        if (isLeft && !this.touchState.left) this.vibrate(7);
        if (isRight && !this.touchState.right) this.vibrate(7);
        this.touchState.left = isLeft;
        this.touchState.right = isRight;
        leftBtn.classList.toggle('active', isLeft);
        rightBtn.classList.toggle('active', isRight);
      };

      const clearPad = () => {
        this.padPointerId = null;
        this.touchState.left = false;
        this.touchState.right = false;
        leftBtn.classList.remove('active');
        rightBtn.classList.remove('active');
      };

      steerZone.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.padPointerId = e.pointerId;
        steerZone.setPointerCapture(e.pointerId);
        updatePadFromClientX(e.clientX);
      });
      steerZone.addEventListener('pointermove', (e) => {
        if (e.pointerId !== this.padPointerId) return;
        e.preventDefault();
        updatePadFromClientX(e.clientX);
      });
      steerZone.addEventListener('pointerup', (e) => {
        if (e.pointerId !== this.padPointerId) return;
        e.preventDefault();
        clearPad();
      });
      steerZone.addEventListener('pointercancel', clearPad);
      steerZone.addEventListener('lostpointercapture', clearPad);
    }

    // 3. Analog Virtual Steering Wheel (proportional drag-steering)
    const wheelZone = document.getElementById('touch-steer-wheel');
    this.wheelDiscEl = document.getElementById('touch-wheel-disc');
    if (wheelZone) {
      const updateWheelFromClientX = (clientX: number) => {
        const rect = wheelZone.getBoundingClientRect();
        const centerX = rect.left + rect.width * 0.5;
        const maxRange = Math.max(36, rect.width * 0.44);
        // +1 = left, -1 = right
        const normalized = Math.max(-1, Math.min(1, (centerX - clientX) / maxRange));
        this.wheelSteerValue = Math.abs(normalized) < 0.06 ? 0 : normalized;
      };

      const clearWheel = () => {
        this.wheelPointerId = null;
        this.wheelSteerValue = 0;
        wheelZone.classList.remove('active');
      };

      wheelZone.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.wheelPointerId = e.pointerId;
        wheelZone.setPointerCapture(e.pointerId);
        wheelZone.classList.add('active');
        this.vibrate(8);
        updateWheelFromClientX(e.clientX);
      });
      wheelZone.addEventListener('pointermove', (e) => {
        if (e.pointerId !== this.wheelPointerId) return;
        e.preventDefault();
        updateWheelFromClientX(e.clientX);
      });
      wheelZone.addEventListener('pointerup', (e) => {
        if (e.pointerId !== this.wheelPointerId) return;
        e.preventDefault();
        clearWheel();
      });
      wheelZone.addEventListener('pointercancel', clearWheel);
      wheelZone.addEventListener('lostpointercapture', clearWheel);
    }
  }

  public triggerReset(): void {
    this.resetQueued = true;
  }

  public update(dt: number): InputState {
    const manualBrake =
      this.keys.has('KeyS') || this.keys.has('ArrowDown') || this.touchState.brake ? 1 : 0;
    const manualThrottle =
      this.keys.has('KeyW') || this.keys.has('ArrowUp') || this.touchState.throttle ? 1 : 0;

    // Auto-gas accelerates cleanly unless brake is pressed or menu is open
    const autoThrottle = this.autoGas && !manualBrake ? 1 : 0;
    const throttle = this.drivingBlocked ? 0 : Math.max(manualThrottle, autoThrottle);
    const brake = this.drivingBlocked ? 0 : manualBrake;

    const kbLeft = this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0;
    const kbRight = this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0;
    const kbSteer = kbLeft - kbRight;

    let touchSteer = 0;
    if (this.mobileSteerMode === 'wheel') {
      touchSteer = this.wheelSteerValue;
    } else {
      touchSteer = (this.touchState.left ? 1 : 0) - (this.touchState.right ? 1 : 0);
    }

    const rawSteer = this.drivingBlocked ? 0 : Math.max(-1, Math.min(1, kbSteer + touchSteer));
    const handbrake = this.drivingBlocked
      ? false
      : this.keys.has('Space') || this.touchState.handbrake;

    const steerRate = rawSteer !== 0 ? 8.2 : 10.5;
    this.steerSmoothed += (rawSteer - this.steerSmoothed) * Math.min(1, dt * steerRate);
    if (Math.abs(this.steerSmoothed) < 0.005 && rawSteer === 0) {
      this.steerSmoothed = 0;
    }

    // Animate visual virtual steering wheel & steer bar smoothly
    if (this.wheelDiscEl) {
      const deg = -this.steerSmoothed * 68;
      this.wheelDiscEl.style.transform = `rotate(${deg.toFixed(1)}deg)`;
    }
    if (this.steerBarFillEl) {
      const pct = Math.abs(this.steerSmoothed) * 50;
      const leftPct = this.steerSmoothed > 0 ? 50 - pct : 50;
      this.steerBarFillEl.style.left = `${leftPct.toFixed(1)}%`;
      this.steerBarFillEl.style.width = `${pct.toFixed(1)}%`;
    }

    this.state.throttle = throttle;
    this.state.brake = brake;
    this.state.steer = this.steerSmoothed;
    this.state.handbrake = handbrake;
    this.state.resetPressed = this.resetQueued;
    this.state.toggleColorPressed = this.toggleColorQueued;
    this.state.cycleOutfitPressed = this.cycleOutfitQueued;
    this.state.cycleBgmPressed = this.cycleBgmQueued;
    this.state.toggleVehiclePressed = this.toggleVehicleQueued;
    this.state.toggleBikePosePressed = this.toggleBikePoseQueued;
    this.state.toggleRoutePressed = this.toggleRouteQueued;
    this.state.toggleLightPressed = this.toggleLightQueued;
    this.state.cycleCameraPressed = this.cycleCameraQueued;
    this.state.toggleMenuPressed = this.toggleMenuQueued;
    this.state.confirmPressed = this.confirmQueued;

    this.resetQueued = false;
    this.toggleColorQueued = false;
    this.cycleOutfitQueued = false;
    this.cycleBgmQueued = false;
    this.toggleVehicleQueued = false;
    this.toggleBikePoseQueued = false;
    this.toggleRouteQueued = false;
    this.toggleLightQueued = false;
    this.cycleCameraQueued = false;
    this.toggleMenuQueued = false;
    this.confirmQueued = false;

    return this.state;
  }

  public dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
  }
}
