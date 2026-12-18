import { Object3D, PerspectiveCamera, Vector3 } from 'three';

export class Speech {
  private bubble = document.getElementById('poppy-speech')!;
  private point = new Vector3();
  private next = 0;
  private until = 0;
  private previous = '';

  constructor(private head: Object3D) {
    this.reset();
  }

  reset(delayMs = 30000) {
    this.bubble.hidden = true;
    this.until = 0;
    this.next = performance.now() + delayMs;
  }

  say(line: string, duration: number) {
    this.bubble.textContent = line;
    this.until = performance.now() + duration;
  }

  update(camera: PerspectiveCamera, lines: () => string[], active = true, visible = true) {
    const now = performance.now();
    const el = this.bubble;
    if (!visible || document.hidden) {
      el.hidden = true;
      return;
    }
    if (active && now >= this.next && now >= this.until) {
      const choices = lines().filter(line => line !== this.previous);
      this.reset();
      const line = choices[Math.floor(Math.random() * choices.length)];
      this.previous = line;
      this.say(line, 2800 + line.length * 125);
    }
    if (now >= this.until) {
      el.hidden = true;
      return;
    }
    // Leave room for the ears even when looking down at Poppy.
    const p = this.head.getWorldPosition(this.point).applyMatrix4(camera.matrixWorldInverse);
    p.y += 1.23 * this.head.matrixWorld.getMaxScaleOnAxis();
    p.applyMatrix4(camera.projectionMatrix);
    el.hidden = Math.abs(p.x) > 1 || Math.abs(p.y) > 1 || Math.abs(p.z) > 1;
    if (el.hidden) return;
    const x = (1 + p.x) * innerWidth / 2;
    const margin = el.offsetWidth / 2 + 10;
    const center = Math.max(margin, Math.min(innerWidth - margin, x));
    el.style.left = center + 'px';
    el.style.top = Math.max(el.offsetHeight + 6, (1 - p.y) * innerHeight / 2 - 10) + 'px';
    el.style.setProperty('--tip', (x - center) + 'px');
    el.style.opacity = String(Math.min(1, (this.until - now) / 350));
  }
}
