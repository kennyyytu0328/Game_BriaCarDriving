export interface InputState {
  throttle: number; // 0..1
  brake: number; // 0..1
  steer: number; // -1 (right) .. +1 (left)
  handbrake: boolean;
  resetPressed: boolean;
  toggleColorPressed: boolean;
  cycleBgmPressed: boolean;
  toggleVehiclePressed: boolean;
  toggleBikePosePressed: boolean;
  toggleRoutePressed: boolean;
  toggleLightPressed: boolean;
}

export class InputManager {
  private keys = new Set<string>();
  private touchState = {
    left: false,
    right: false,
    throttle: false,
    brake: false,
    handbrake: false,
  };
  private resetQueued = false;
  private toggleColorQueued = false;
  private cycleBgmQueued = false;
  private toggleVehicleQueued = false;
  private toggleBikePoseQueued = false;
  private toggleRouteQueued = false;
  private toggleLightQueued = false;
  private steerSmoothed = 0;

  public readonly state: InputState = {
    throttle: 0,
    brake: 0,
    steer: 0,
    handbrake: false,
    resetPressed: false,
    toggleColorPressed: false,
    cycleBgmPressed: false,
    toggleVehiclePressed: false,
    toggleBikePosePressed: false,
    toggleRoutePressed: false,
    toggleLightPressed: false,
  };

  constructor() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    this.bindTouchButtons();
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Space'
    ) {
      e.preventDefault();
    }
    if (code === 'KeyR' && !e.repeat) {
      this.resetQueued = true;
    }
    if (code === 'KeyC' && !e.repeat) {
      this.toggleColorQueued = true;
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
  };

  private bindTouchButtons(): void {
    const buttons = document.querySelectorAll<HTMLButtonElement>('#mobile-controls [data-control]');
    buttons.forEach((btn) => {
      const ctrl = btn.dataset.control as keyof typeof this.touchState | undefined;
      if (!ctrl) return;

      const setActive = (active: boolean) => {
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
  }

  public triggerReset(): void {
    this.resetQueued = true;
  }

  public update(dt: number): InputState {
    const throttle =
      this.keys.has('KeyW') || this.keys.has('ArrowUp') || this.touchState.throttle ? 1 : 0;
    const brake =
      this.keys.has('KeyS') || this.keys.has('ArrowDown') || this.touchState.brake ? 1 : 0;
    const left =
      this.keys.has('KeyA') || this.keys.has('ArrowLeft') || this.touchState.left ? 1 : 0;
    const right =
      this.keys.has('KeyD') || this.keys.has('ArrowRight') || this.touchState.right ? 1 : 0;
    const handbrake = this.keys.has('Space') || this.touchState.handbrake;

    const rawSteer = left - right; // +1 left, -1 right
    const steerRate = rawSteer !== 0 ? 7.5 : 10.0;
    this.steerSmoothed += (rawSteer - this.steerSmoothed) * Math.min(1, dt * steerRate);
    if (Math.abs(this.steerSmoothed) < 0.005 && rawSteer === 0) {
      this.steerSmoothed = 0;
    }

    this.state.throttle = throttle;
    this.state.brake = brake;
    this.state.steer = this.steerSmoothed;
    this.state.handbrake = handbrake;
    this.state.resetPressed = this.resetQueued;
    this.state.toggleColorPressed = this.toggleColorQueued;
    this.state.cycleBgmPressed = this.cycleBgmQueued;
    this.state.toggleVehiclePressed = this.toggleVehicleQueued;
    this.state.toggleBikePosePressed = this.toggleBikePoseQueued;
    this.state.toggleRoutePressed = this.toggleRouteQueued;
    this.state.toggleLightPressed = this.toggleLightQueued;
    this.resetQueued = false;
    this.toggleColorQueued = false;
    this.cycleBgmQueued = false;
    this.toggleVehicleQueued = false;
    this.toggleBikePoseQueued = false;
    this.toggleRouteQueued = false;
    this.toggleLightQueued = false;

    return this.state;
  }

  public dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
  }
}
