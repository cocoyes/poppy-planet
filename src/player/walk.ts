import * as T from 'three';
import type { Ctx } from '../core/context';
import { heightAt, LANDMARKS, R, slopeAt, smoothstep, surfacePoint, tangentFrame } from '../core/terrain';
import type { PlayerSystem } from '../systems/player';
import { getTreePositions, trailObstacles } from '../systems/forest';
import { getColliders } from '../systems/village';
import { Ambience } from '../audio/ambience';
import { nightAt } from '../core/lighting';
import { createPoppy } from './poppy';

const V = T.Vector3;
const TAU = Math.PI * 2;

function obstacles() {
  const list = getColliders().map(c => ({pos:new V(c.x,c.y,c.z),radius:c.r}));
  const trees = getTreePositions();
  for(let i=0;i<trees.length;i+=3) list.push({pos:new V().fromArray(trees,i),radius:.88});
  return list.concat(trailObstacles);
}

export function createWalk(ctx:Ctx): PlayerSystem {
  const poppy = createPoppy();
  const {root} = poppy;
  root.scale.setScalar(.61);
  ctx.scene.add(root);
  const up = new V(), forward = new V(), right = new V(), basis = new T.Matrix4();
  const origin = new V(), sunrise = new V(), target = new V(), view = new V();
  const probe = new V(), ground = new V(), direction = new V();
  const position = root.position;
  let nearby: ReturnType<typeof obstacles> = [];
  let all: typeof nearby = [];
  let lastFrame=0;
  let age=-1, phase=0, turn=0, nextTurn=0, nextScan=0, tilt=.23;
  let paused=false, audio: Ambience | undefined, muted=true;
  let yaw=0, zoom=1, dragging=false, lastX=0;
  const planet=document.getElementById('planet')!;
  const locate=document.getElementById('locate')!;
  let overview=false, cameraProgress=0, intro=true;

  function setOverview(enabled:boolean) {
    overview=enabled;
    intro=false;
    planet.setAttribute('aria-pressed', String(enabled));
    locate.setAttribute('aria-pressed', String(!enabled));
  }
  planet.onclick=()=>setOverview(true);
  locate.onclick=()=>setOverview(false);

  function clear(d:T.Vector3, margin:number) {
    if(heightAt(d)<.31 || slopeAt(d)>.135) return false;
    surfacePoint(d,ground);
    return nearby.every(o=>ground.distanceToSquared(o.pos)>(o.radius+margin)**2);
  }
  function ahead(distance:number, angle:number) {
    direction.copy(forward).applyAxisAngle(up,angle);
    return probe.copy(up).multiplyScalar(R).addScaledVector(direction,distance).normalize();
  }
  function spawn() {
    all=obstacles();
    nearby=all;
    let found=false;
    for(let i=0;i<800;i++) {
      up.randomDirection();
      if(!clear(up,2.1) || slopeAt(up)>.048) continue;
      tangentFrame(up,forward);
      forward.applyAxisAngle(up,Math.random()*TAU);
      found=[1,2,3,4,5].every(d=>clear(ahead(d,0),1.55));
      if(found) break;
    }
    if(!found) {
      up.copy(LANDMARKS.spawn);
      tangentFrame(up,forward);
    }
    forward.projectOnPlane(up).normalize();
    origin.copy(up);
    sunrise.crossVectors(up,forward).normalize().addScaledVector(forward,.6).normalize();
    surfacePoint(up,position);
    view.copy(forward);
    lastFrame=performance.now();
    age=phase=turn=nextScan=yaw=0;
    setOverview(false);
    intro=true;
    cameraProgress=0;
    zoom=1;
    nextTurn=4;
    tilt=.23;
  }

  function walk(dt:number) {
    if(age>=nextScan) {
      nearby=all.filter(o=>o.pos.distanceToSquared(position)<(o.radius+12)**2);
      nextScan=age+.3;
    }
    if(Math.abs(turn)<.04) {
      if(!clear(ahead(.55,0),.76) || !clear(ahead(1.35,0),.85)) {
        // Choose the smallest safe turn, checking both sides before turning back.
        const side = Math.random()<.5 ? 1 : -1;
        turn=Math.PI*side;
        search: for(let i=1;i<=8;i++) for(const s of [side,-side]) {
          const a=i*s*Math.PI/8;
          if([.45,1,1.6].every(d=>clear(ahead(d,a),.72))) {
            turn=a;
            break search;
          }
        }
        nextTurn=age+3;
      } else if(age>=nextTurn) {
        turn=(Math.random()-.5)*1.45;
        nextTurn=age+3+Math.random()*5;
      }
    }
    const delta=T.MathUtils.clamp(turn,-dt*1.8,dt*1.8);
    turn-=delta;
    forward.applyAxisAngle(up,delta);
    const speed=1.05*Math.max(0,Math.cos(turn));
    if(speed && clear(ahead(speed*dt,0),.64)) {
      up.copy(probe);
      forward.projectOnPlane(up).normalize();
      surfacePoint(up,position);
      const prev=phase;
      phase+=speed*dt*10.4;
      if(Math.floor(prev/Math.PI)!==Math.floor(phase/Math.PI))
        audio?.footstep(heightAt(up)<1?'sand':'grass',.5);
      return speed;
    }
    return 0;
  }

  function frameCamera(dt:number) {
    const cam=ctx.camera;
    const t=smoothstep(0,1,cameraProgress);
    const wide=Math.max(1,1/cam.aspect);
    const bearing=yaw+.44*Math.sin(age*.28-1.4)+.4;
    // Hold the wide shot steady when Poppy turns, then track the live heading on descent.
    view.lerp(direction.copy(forward).applyAxisAngle(up,bearing),1-Math.exp(-dt*3*t))
        .projectOnPlane(up).normalize();
    const distance=4.55*zoom*Math.max(1,.66/cam.aspect);
    // Raise the camera above nearby obstacles on its line of sight.
    let elevation=.225;
    for(let i=.5;i<distance;i+=.45) {
      probe.copy(position).addScaledVector(view,i);
      const rise=R+heightAt(direction.copy(probe).normalize())-probe.length();
      elevation=Math.max(elevation, Math.atan2(rise-.56,i));
      if(nearby.some(o=>probe.distanceToSquared(o.pos)<(o.radius+.45)**2)) {
        elevation=Math.max(elevation,Math.acos(Math.min(1,(i-.45)/distance)));
        break;
      }
    }
    tilt=T.MathUtils.damp(tilt,Math.min(1.32,elevation),6,dt);
    const pitch=T.MathUtils.lerp(1.07,tilt,smoothstep(.12,1,t));
    const radius=distance*Math.pow(168*wide/distance,1-t);
    target.copy(position).addScaledVector(up,1.04).multiplyScalar(smoothstep(0,.65,t));
    cam.position.copy(target).addScaledVector(up,radius*Math.sin(pitch))
      .addScaledVector(direction.copy(view).applyAxisAngle(up,(1-t)*.86),radius*Math.cos(pitch));
    cam.up.copy(up);
    cam.lookAt(target);
    cam.fov=55-9*t;
    cam.updateProjectionMatrix();
  }

  const hud=document.getElementById('walk')!;
  if(new URLSearchParams(location.search).get('hud')!=='0') hud.hidden=false;
  function toggle(id:string,action:()=>boolean) {
    const el=document.getElementById(id)!;
    el.onclick=()=>el.setAttribute('aria-pressed',String(action()));
  }
  toggle('sound',()=>{
    audio ??= new Ambience();
    audio.resume();
    muted=!muted;
    audio.setMuted(muted);
    return !muted;
  });
  toggle('pause',()=>paused=!paused);
  document.getElementById('shuffle')!.onclick=()=>{
    if(paused) document.getElementById('pause')!.click();
    spawn();
  };
  const canvas=ctx.canvas;
  canvas.onpointerdown=e=>{
    dragging=true;
    lastX=e.clientX;
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove=e=>{
    if(!dragging) return;
    const delta=(lastX-e.clientX)*.009;
    if(overview) view.applyAxisAngle(up,delta);
    else yaw+=delta;
    lastX=e.clientX;
  };
  canvas.onlostpointercapture=()=>dragging=false;
  canvas.onwheel=e=>{
    if(!overview) zoom=T.MathUtils.clamp(zoom+e.deltaY*.001,.72,1.55);
  };

  return {position,flying:false,altitude:0,
    beforeFrame({dt,sunDir}) {
      if(age<0) spawn();
      const now=performance.now();
      const elapsed=(now-lastFrame)/1000;
      lastFrame=now;
      if(!paused) age+=age<5.6 ? Math.min(.5,Math.max(dt,elapsed)) : dt;
      // Manual camera travel is independent of walking, even while paused.
      if(intro) cameraProgress=Math.min(1,age/5.6);
      else cameraProgress=T.MathUtils.clamp(cameraProgress+(overview ? -1 : 1)*dt/2.2,0,1);
      const a=.68+age*TAU/300;
      sunDir.copy(origin).multiplyScalar(Math.cos(a)).addScaledVector(sunrise,Math.sin(a));
    },
    update({dt,sunDir}) {
      const speed=!paused && age>5.6 ? walk(dt) : 0;
      right.crossVectors(up,forward);
      root.quaternion.setFromRotationMatrix(basis.makeBasis(right,up,forward));

      if(!paused) poppy.animate(phase,age,speed);
      frameCamera(dt);
      audio?.update(dt,{coast:1-smoothstep(0,3,heightAt(up)),foliage:.7,
        night:nightAt(position,sunDir),altitude:0,speed,flying:false,paused});
    }
  };
}

