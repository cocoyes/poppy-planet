import { MathUtils, Matrix4, PerspectiveCamera, Quaternion, Vector3 as V } from 'three';
import { heightAt, R, smoothstep } from '../core/terrain';

const X = new V(1,0,0), Y = new V(0,1,0);
const overhead = .56;
export const INTRO_SECONDS = 5.6;

export class WalkCamera {
  private zoom = 1;
  private goal = 0;
  private intro = true;
  private detached = false;
  private view = new V();
  private orbit = new Quaternion();
  private local = new Quaternion();
  private rotation = new Quaternion();
  private basis = new Matrix4();
  private right = new V();
  private probe = new V();
  private direction = new V();
  private tilt = .23;
  private yaw = 0;
  private pan = 0;
  private pitch = 0;

  constructor(private cam: PerspectiveCamera, private planet: HTMLElement, private locate: HTMLElement) {
    planet.onclick = () => this.setZoom(1);
    locate.onclick = () => this.setZoom(0);
  }

  reset(forward: V, intro = true) {
    this.view.copy(forward);
    this.setZoom(0);
    this.pan = this.yaw = this.pitch = 0;
    this.zoom = intro ? 1 : .2;
    this.intro = intro;
    this.detached = false;
    this.tilt = .23;
  }

  private setZoom(goal: number) {
    this.intro = false;
    this.goal = MathUtils.clamp(goal,-.1,1);
    this.planet.setAttribute('aria-pressed',String(this.goal >= overhead));
    this.locate.setAttribute('aria-pressed',String(this.goal < overhead));
  }

  scroll(delta: number) {
    this.setZoom((this.intro ? this.zoom : this.goal) + delta);
  }

  drag(dx: number, dy: number) {
    if (this.intro) this.setZoom(this.zoom);
    if (this.zoom >= overhead) {
      if (this.goal < overhead) this.setZoom(this.zoom);
      this.detached = true;
      this.orbit.multiply(this.rotation.setFromAxisAngle(Y,-dx))
        .multiply(this.rotation.setFromAxisAngle(X,-dy)).normalize();
    } else {
      this.yaw -= dx;
      this.pan -= dx;
      this.pitch = MathUtils.clamp(this.pitch+dy,-.12,1.1);
    }
  }

  update(dt: number, age: number, up: V, forward: V, position: V, nearby: {pos: V; radius: number}[]) {
    const {cam,view,direction,probe,right} = this;
    if (this.intro) this.zoom = 1-smoothstep(0,INTRO_SECONDS,age);
    else {
      // Stay above the surface while returning from the opposite hemisphere.
      const goal = this.detached ? Math.max(overhead,this.goal) : this.goal;
      this.zoom += MathUtils.clamp((goal-this.zoom)*(1-Math.exp(-9*dt)),-dt*.85,dt*.85);
    }
    const z = this.zoom;
    const bearing = this.yaw + .44*Math.sin(age*.28-1.4)+.4;
    direction.copy(forward).applyAxisAngle(up,bearing);
    view.projectOnPlane(up).normalize();
    view.applyAxisAngle(up,this.pan);
    this.pan = 0;
    const angle = Math.atan2(right.crossVectors(view,direction).dot(up),view.dot(direction));
    const follow = 1-smoothstep(.15,.42,z);
    view.applyAxisAngle(up,angle*(1-Math.exp(-dt*4*follow)));
    // Local camera axes at the overhead transition. The detached frame can
    // turn past either pole without a world-up singularity.
    this.basis.makeBasis(right.crossVectors(up,view),direction.copy(view).negate(),up);
    this.local.setFromRotationMatrix(this.basis);
    if (this.detached && this.goal < overhead) {
      this.orbit.rotateTowards(this.local,dt*3.8);
      if (this.orbit.angleTo(this.local)<.001) this.detached = false;
    }
    if (!this.detached) this.orbit.copy(this.local);

    const near = 4.55*Math.max(1,.66/cam.aspect);
    const far = 168*Math.max(1,1/cam.aspect) - R;
    const distance = near*Math.pow(far/near,z);
    let elevation = .225 + this.pitch;
    if (z < overhead) {
      for (let i=.5; i<Math.min(distance,12); i+=.45) {
        probe.copy(position).addScaledVector(view,i);
        const rise = R+heightAt(direction.copy(probe).normalize())-probe.length();
        elevation = Math.max(elevation,Math.atan2(rise-.56,i));
        if (nearby.some(o=>probe.distanceToSquared(o.pos)<(o.radius+.45)**2)) {
          elevation = Math.max(elevation,Math.acos(Math.min(1,(i-.45)/distance)));
          break;
        }
      }
    }
    this.tilt = MathUtils.damp(this.tilt,Math.min(1.32,elevation),6,dt);
    const pitch = MathUtils.lerp(this.tilt,Math.PI/2,smoothstep(0,overhead,z));
    const anchor = MathUtils.lerp(position.length()+1.04,R,smoothstep(.35,.85,z));
    cam.position.set(0,-distance*Math.cos(pitch),anchor+distance*Math.sin(pitch)).applyQuaternion(this.orbit);
    cam.quaternion.copy(this.orbit).multiply(this.rotation.setFromAxisAngle(X,Math.PI/2-pitch));
    cam.up.copy(Y).applyQuaternion(cam.quaternion);
    cam.fov = 46+9*Math.max(0,z);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
  }
}
