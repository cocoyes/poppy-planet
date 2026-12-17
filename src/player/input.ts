// Keyboard + mouse + pointer lock. Only ever constructed in 'play' mode.
import type { MoveInput } from './controller';

const SENS = 0.0022; // radians per pixel

export interface InputEvents {
  onFly(): void;
  onMute(): void;
  onLockChange(locked: boolean): void;
  onLockError(): void;
}

export class Input {
  readonly keys = new Set<string>();
  private dx = 0;
  private dy = 0;
  private jumpEdge = false;
  private stickX = 0;
  private stickZ = 0;
  private resetTouch?: () => void;
  /** true while we are playing without pointer lock (lock refused): look by dragging. */
  dragLook = false;
  private dragging = false;
  enabled = false;
  private off: (() => void)[] = [];

  constructor(private canvas: HTMLCanvasElement, private ev: InputEvents) {
    const on = <K extends keyof WindowEventMap>(t: K, f: (e: WindowEventMap[K]) => void, o?: AddEventListenerOptions) => {
      window.addEventListener(t, f as EventListener, o);
      this.off.push(() => window.removeEventListener(t, f as EventListener, o));
    };
    const onDoc = <K extends keyof DocumentEventMap>(t: K, f: (e: DocumentEventMap[K]) => void) => {
      document.addEventListener(t, f as EventListener);
      this.off.push(() => document.removeEventListener(t, f as EventListener));
    };
    on('keydown', (e) => {
      if (!this.enabled) return;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ControlLeft', 'ControlRight'].includes(e.code)) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(e.code);
      if (e.code === 'Space') this.jumpEdge = true;
      if (e.code === 'KeyF') this.ev.onFly();
      if (e.code === 'KeyM') this.ev.onMute();
    });
    on('keyup', (e) => this.keys.delete(e.code));
    on('blur', () => this.release());
    onDoc('visibilitychange', () => document.hidden && this.release());
    on('mousemove', (e) => {
      if (!this.enabled) return;
      if (!this.locked && !(this.dragLook && this.dragging)) return;
      // Clamp the occasional giant spike browsers emit right after locking.
      this.dx += Math.max(-250, Math.min(250, e.movementX));
      this.dy += Math.max(-250, Math.min(250, e.movementY));
    });
    on('mousedown', () => (this.dragging = true));
    on('mouseup', () => (this.dragging = false));
    onDoc('pointerlockchange', () => this.ev.onLockChange(this.locked));
    onDoc('pointerlockerror', () => this.ev.onLockError());
  }

  get locked() {
    return document.pointerLockElement === this.canvas;
  }

  bindTouch(root: HTMLElement, pause: () => void) {
    this.dragLook = true;
    root.classList.add('tp-touch');
    const pad = document.createElement('div');
    pad.className = 'tp-pad';
    pad.innerHTML = `<div class="tp-stick tp-glass"><span></span></div>
      <div class="tp-actions">
        <button data-action="pause">Pause</button><button data-action="sound">Sound</button>
        <button data-action="fly">Fly</button><button data-action="Space">Jump</button>
        <button data-action="KeyC">Down</button>
      </div>`;
    root.appendChild(pad);
    const stick = pad.querySelector<HTMLElement>('.tp-stick')!;
    const knob = stick.querySelector('span')!;
    let moveId = -1, lookId = -1, x = 0, y = 0;
    const resetStick = () => {
      moveId = -1;
      this.stickX = this.stickZ = 0;
      knob.style.transform = '';
    };
    this.resetTouch = () => { resetStick(); lookId = -1; };
    stick.onpointermove = e => {
      if (moveId !== e.pointerId) return;
      const box = stick.getBoundingClientRect();
      const dx = e.clientX-box.left-box.width/2, dy = e.clientY-box.top-box.height/2;
      const scale = Math.max(36, Math.hypot(dx,dy));
      this.stickX = dx/scale;
      this.stickZ = -dy/scale;
      knob.style.transform = `translate(${this.stickX*36}px,${-this.stickZ*36}px)`;
    };
    stick.onpointerdown = e => {
      if (moveId !== -1) return;
      stick.setPointerCapture(moveId = e.pointerId);
      stick.onpointermove!(e);
    };
    stick.onlostpointercapture = e => { if (moveId === e.pointerId) resetStick(); };
    this.canvas.onpointerdown = e => {
      if (!this.enabled || e.pointerType === 'mouse' || lookId !== -1) return;
      this.canvas.setPointerCapture(lookId = e.pointerId);
      x = e.clientX;
      y = e.clientY;
    };
    this.canvas.onpointermove = e => {
      if (lookId !== e.pointerId) return;
      this.dx += (e.clientX-x)*2;
      this.dy += (e.clientY-y)*2;
      x = e.clientX;
      y = e.clientY;
    };
    this.canvas.onlostpointercapture = e => { if (lookId === e.pointerId) lookId = -1; };
    for (const btn of pad.querySelectorAll('button')) {
      const action = btn.dataset.action!;
      if (action === 'pause') btn.onclick = pause;
      else if (action === 'sound') btn.onclick = () => this.ev.onMute();
      else if (action === 'fly') btn.onclick = () => this.ev.onFly();
      else {
        btn.onpointerdown = e => {
          btn.setPointerCapture(e.pointerId);
          this.keys.add(action);
          if (action === 'Space') this.jumpEdge = true;
        };
        btn.onlostpointercapture = () => this.keys.delete(action);
      }
    }
  }

  requestLock() {
    // Refusals arrive as a 'pointerlockerror' event (handled in the constructor); the promise form
    // rejects too, so swallow that to avoid an unhandled rejection.
    try {
      const p = this.canvas.requestPointerLock() as unknown as Promise<void> | undefined;
      p?.catch?.(() => {});
    } catch {
      this.ev.onLockError();
    }
  }

  release() {
    this.resetTouch?.();
    this.dx = this.dy = 0;
    this.keys.clear();
    this.jumpEdge = false;
    this.dragging = false;
  }

  /** Consume mouse delta (radians). */
  takeLook(): [number, number] {
    const r: [number, number] = [this.dx * SENS, this.dy * SENS];
    this.dx = this.dy = 0;
    return r;
  }

  read(out: MoveInput): MoveInput {
    const k = this.keys;
    const a = (...c: string[]) => (c.some((x) => k.has(x)) ? 1 : 0);
    out.z = this.stickZ || a('KeyW', 'ArrowUp') - a('KeyS', 'ArrowDown');
    out.x = this.stickX || a('KeyD', 'ArrowRight') - a('KeyA', 'ArrowLeft');
    out.y = a('Space') - a('KeyC', 'ControlLeft', 'ControlRight');
    out.run = !!a('ShiftLeft', 'ShiftRight') || Math.hypot(this.stickX,this.stickZ) > .92;
    out.jump = this.jumpEdge;
    this.jumpEdge = false;
    return out;
  }

  dispose() {
    for (const f of this.off) f();
  }
}
