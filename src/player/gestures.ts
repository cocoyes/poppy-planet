import { Vector2 } from 'three';

type Controls = {
  drag(dx: number, dy: number): void;
  zoom(delta: number): void;
  tap(x: number, y: number): void;
};

export function bindGestures(canvas: HTMLCanvasElement, controls: Controls) {
  const points = new Map<number, Vector2>();
  const start = new Vector2();
  let moved = false;
  canvas.onpointerdown = e => {
    if (e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    points.set(e.pointerId, new Vector2(e.clientX,e.clientY));
    moved = points.size > 1;
    start.set(e.clientX,e.clientY);
  };
  canvas.onpointermove = e => {
    const p = points.get(e.pointerId);
    if (!p) return;
    const next = new Vector2(e.clientX,e.clientY);
    if (points.size === 2) {
      const [a,b] = points.values();
      const old = Math.max(12,a.distanceTo(b));
      p.copy(next);
      controls.zoom(Math.log(old / Math.max(12,a.distanceTo(b))) / 3);
    } else if (points.size === 1) {
      if (!moved && start.distanceTo(next) < (e.pointerType === 'mouse' ? 5 : 10)) return;
      moved = true;
      const scale = Math.PI / Math.max(270,Math.min(canvas.clientWidth,canvas.clientHeight) * .78);
      controls.drag((next.x-p.x)*scale,(next.y-p.y)*scale);
    }
    p.copy(next);
  };
  canvas.onpointerup = e => {
    if (!points.delete(e.pointerId) || moved || points.size) return;
    const bounds = canvas.getBoundingClientRect();
    controls.tap(2*(e.clientX-bounds.left)/bounds.width-1,1-2*(e.clientY-bounds.top)/bounds.height);
  };
  canvas.onpointercancel = canvas.onlostpointercapture = e => { points.delete(e.pointerId); };
  window.addEventListener('blur', () => points.clear());
  canvas.addEventListener('wheel', e => {
    e.preventDefault();
    const units = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? canvas.clientHeight : 1;
    controls.zoom(e.deltaY * units * (e.ctrlKey ? .003 : .00085));
  }, { passive:false });
}
