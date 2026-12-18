import { PerspectiveCamera, Raycaster, Sphere, Vector2, Vector3 } from 'three';
import { heightAt, MAX_HEIGHT, R, surfacePoint } from '../core/terrain';

// Stop at the first terrain or sea surface, never the shore behind it.
export function pickSurface(camera: PerspectiveCamera, x: number, y: number) {
  const caster = new Raycaster();
  caster.setFromCamera(new Vector2(x,y),camera);
  const ray = caster.ray;
  const p = new Vector3(), d = new Vector3();
  const shell = new Sphere(new Vector3(),R+MAX_HEIGHT);
  let t = 0;
  if (!shell.containsPoint(ray.origin)) {
    if (!ray.intersectSphere(shell,p)) return null;
    t = ray.origin.distanceTo(p);
  }
  const limit = -ray.direction.dot(ray.origin) + R+MAX_HEIGHT;
  const gap = (at: number) => {
    ray.at(at,p);
    d.copy(p).normalize();
    return p.length()-R-Math.max(0,heightAt(d));
  };
  for (; t<=limit; t+=.18) {
    if (gap(t)>0) continue;
    let lo = Math.max(0,t-.18), hi = t;
    for (let i=0;i<10;i++) {
      const mid = (lo+hi)/2;
      if (gap(mid)>0) lo=mid;
      else hi=mid;
    }
    return d;
  }
  return null;
}

export class Destination {
  private marker = document.getElementById('destination')!;
  private status = document.getElementById('walk-status')!;
  private point = new Vector3();
  private screen = new Vector3();
  private timer = 0;

  private pulse?: Animation;

  mark(d: Vector3 | null) {
    this.pulse?.cancel();
    this.marker.hidden = !d;
    if (!d) return;
    surfacePoint(d,this.point,.06);
    this.pulse = this.marker.animate([
      {transform:'scale(.55)',opacity:1},
      {transform:'scale(1)',opacity:1,offset:.3},
      {transform:'scale(1.6)',opacity:0}
    ],{duration:850,fill:'forwards'});
    this.pulse.onfinish = () => this.marker.hidden = true;
  }

  message(message = '') {
    window.clearTimeout(this.timer);
    this.status.textContent = message;
    this.status.hidden = !message;
    if (message) this.timer = window.setTimeout(()=>this.status.hidden=true,2200);
  }

  update(cam: PerspectiveCamera) {
    if (this.marker.hidden) return;
    const p = this.screen.copy(this.point).project(cam);
    const visible = this.point.dot(cam.position) > this.point.lengthSq() && Math.abs(p.z)<1;
    this.marker.style.visibility = visible ? 'visible' : 'hidden';
    this.marker.style.left = (1+p.x)*50+'%';
    this.marker.style.top = (1-p.y)*50+'%';
  }
}
