import * as T from 'three';
import type { Ctx } from '../core/context';
import { heightAt, LANDMARKS, R, slopeAt, smoothstep, surfacePoint, tangentFrame } from '../core/terrain';
import type { PlayerSystem } from '../systems/player';
import { getTreePositions, trailObstacles } from '../systems/forest';
import { getColliders } from '../systems/village';
import { Ambience } from '../audio/ambience';
import { nightAt } from '../core/lighting';
import { createPoppy } from './poppy';
import { Speech } from './speech';
import { planetLines } from './lines';
import { WalkMap } from './navigation';
import { INTRO_SECONDS, WalkCamera } from './walkCamera';
import { bindGestures } from './gestures';
import { Destination, pickSurface } from './destination';
import type { concert } from '../concert/concert';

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
  const origin = new V(), sunrise = new V();
  const probe = new V(), direction = new V();
  const position = root.position;
  let nearby: ReturnType<typeof obstacles> = [];
  let all: typeof nearby = [];
  let lastFrame=0;
  let age=-1, phase=0, turn=0, nextTurn=0, nextScan=0;
  let paused=false, audio: Ambience | undefined, muted=true;
  const camera = new WalkCamera(ctx.camera,document.getElementById('planet')!,document.getElementById('locate')!);
  const destination = new Destination();
  const speech = new Speech(poppy.head);
  function lines() {
    const frame = ctx.scene.getObjectByName('Poptix')?.userData.frame;
    const byHall = !!frame && probe.setFromMatrixPosition(frame).distanceTo(position) < 12;
    const a = .68 + age * TAU / 300;
    const rising = up.dot(sunrise)*Math.cos(a) > up.dot(origin)*Math.sin(a);
    return planetLines(position, up, up.dot(ctx.sunDir), rising, byHall);
  }
  let map: WalkMap;
  let search: ReturnType<WalkMap['route']> | undefined;
  let route: T.Vector3[] = [];
  let retried = false;
  let restUntil = 0;
  let resumeRoamingAt = 0;

  function finish(message = '') {
    search = undefined;
    route = [];
    retried = false;
    turn = 0;
    restUntil = age + 3;
    nextTurn = restUntil + 3;
    destination.message(message);
  }

  function ahead(distance:number, angle:number) {
    direction.copy(forward).applyAxisAngle(up,angle);
    return probe.copy(up).multiplyScalar(R).addScaledVector(direction,distance).normalize();
  }
  function spawn() {
    speech.reset(0);
    destination.mark(null);
    all=obstacles();
    nearby=all;
    map=new WalkMap(all);
    finish();
    restUntil=0;
    resumeRoamingAt=0;
    let found=false;
    for(let i=0;i<800;i++) {
      up.randomDirection();
      if(!map.clear(up,2.1) || slopeAt(up)>.048) continue;
      tangentFrame(up,forward);
      forward.applyAxisAngle(up,Math.random()*TAU);
      found=[1,2,3,4,5].every(d=>map.clear(ahead(d,0),1.55));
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
    camera.reset(forward);
    lastFrame=performance.now();
    age=phase=turn=nextScan=0;
    nextTurn=4;
  }

  function advance(next:T.Vector3, speed:number, dt:number) {
    if (!map.clear(next)) return 0;
    up.copy(next);
    forward.projectOnPlane(up).normalize();
    surfacePoint(up,position);
    const prev=phase;
    phase+=speed*dt*10.4;
    if(Math.floor(prev/Math.PI)!==Math.floor(phase/Math.PI))
      audio?.footstep(heightAt(up)<1?'sand':'grass',.5);
    return speed;
  }

  function follow(dt:number) {
    const goal=route[0];
    const distance=up.angleTo(goal)*R;
    if(distance<.001) {
      route.shift();
      if(!route.length) {
        finish();
        resumeRoamingAt = performance.now() + 40_000;
        speech.say('到啦！', 2000);
      }
      return 0;
    }
    direction.copy(goal).projectOnPlane(up).normalize();
    const angle=Math.atan2(right.crossVectors(forward,direction).dot(up),forward.dot(direction));
    forward.applyAxisAngle(up,T.MathUtils.clamp(angle,-dt*5,dt*5));
    if(Math.abs(angle)>.25) return 0;
    const step=Math.min(distance,dt*1.65);
    probe.copy(up).applyAxisAngle(right.crossVectors(up,direction).normalize(),step/R);
    const speed=advance(probe,step/dt,dt);
    if(!speed) {
      // A narrow obstruction can fall between planning samples. Retry once
      // from the last safe position with more closely spaced probes.
      if(retried) finish('前面走不通，换个地方吧');
      else {
        retried=true;
        search=map.route(up.clone(),route[route.length-1],.05);
        route=[];
      }
    }
    return speed;
  }

  function walk(dt:number) {
    if(age>=nextScan) {
      nearby=all.filter(o=>o.pos.distanceToSquared(position)<(o.radius+12)**2);
      nextScan=age+.3;
    }
    if(search || age<restUntil || dt<=0) return 0;
    if(route.length) return follow(dt);
    if(performance.now() < resumeRoamingAt) return 0;
    if(age<INTRO_SECONDS) return 0;
    if(Math.abs(turn)<.04) {
      if(!map.clear(ahead(.55,0),.76) || !map.clear(ahead(1.35,0),.85)) {
        // Choose the smallest safe turn, checking both sides before turning back.
        const side = Math.random()<.5 ? 1 : -1;
        turn=Math.PI*side;
        chooseTurn: for(let i=1;i<=8;i++) for(const s of [side,-side]) {
          const a=i*s*Math.PI/8;
          if([.45,1,1.6].every(d=>map.clear(ahead(d,a),.72))) {
            turn=a;
            break chooseTurn;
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
    return speed ? advance(ahead(speed*dt,0),speed,dt) : 0;
  }

  function plan() {
    const deadline=performance.now()+2.5;
    while(search) {
      const step=search.next();
      if(step.done) {
        search=undefined;
        if(!step.value) finish('没有找到陆路，换个地方吧');
        else {
          route=step.value;
          destination.message(paused ? '已选好路线，继续漫游后出发' : '');
        }
        break;
      }
      if(performance.now()>=deadline) break;
    }
  }

  const hud=document.getElementById('walk')!;
  const hideHud=new URLSearchParams(location.search).get('hud')==='0';
  hud.hidden=hideHud;
  let show:ReturnType<typeof concert>|undefined;
  const loading=document.getElementById('show-loading')!;
  const back=document.getElementById('exit-show')!;
  let pending:AbortController|undefined;
  function cancelLoading() {
    pending?.abort();
    pending=undefined;
    back.onclick=null;
    loading.hidden=back.hidden=true;
    hud.hidden=hideHud;
    audio?.setMuted(muted);
    lastFrame=performance.now();
  }
  function leave() {
    if(!show) return;
    loading.hidden=true;
    show.dispose();
    speech.reset();
    show=undefined;
    hud.hidden=hideHud;
    const frame=ctx.scene.getObjectByName('Poptix')!.userData.frame as T.Matrix4;
    // Try the doorstep first, then fan out around props on the square.
    exit: for(const z of [4,4.6,5.2,5.8]) for(const x of [0,-.8,.8,-1.6,1.6]) {
      probe.set(x,0,z).applyMatrix4(frame).normalize();
      if(map.clear(probe)) { up.copy(probe);break exit; }
    }
    forward.set(0,0,1).transformDirection(frame).projectOnPlane(up).normalize();
    surfacePoint(up,position);
    nearby=all.filter(o=>o.pos.distanceToSquared(position)<(o.radius+12)**2);
    age=Math.max(age,INTRO_SECONDS);
    lastFrame=performance.now();
    finish();
    nextScan=0;
    camera.reset(forward,false);
    audio?.setMuted(muted);
  }
  async function enter() {
    if(show || pending || age<0 || !ctx.scene.getObjectByName('Poptix')) return;
    finish();
    hud.hidden=true;
    speech.reset();
    destination.mark(null);
    audio?.setMuted(true);
    const controller=pending=new AbortController();
    loading.hidden=back.hidden=false;
    back.onclick=cancelLoading;
    try {
      const {concert,loadScreens}=await import('../concert/concert');
      if(controller.signal.aborted) return;
      const screens=await loadScreens();
      if(controller.signal.aborted) { screens.dispose();return; }
      show=concert(ctx,leave,!muted,screens);
      pending=undefined;
    } catch(error) {
      if(controller.signal.aborted) return;
      cancelLoading();
      destination.message('场馆加载失败，请重试');
      console.warn('Poptix',error);
    }
  }
  document.getElementById('concert')!.onclick=enter;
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
  document.addEventListener('visibilitychange',()=>{
    if(!audio) return;
    if(document.hidden) void audio.ac.suspend();
    else audio.resume();
  });
  toggle('pause',()=>paused=!paused);
  document.getElementById('shuffle')!.onclick=()=>{
    if(paused) document.getElementById('pause')!.click();
    spawn();
  };
  bindGestures(ctx.canvas,{
    drag:(x,y)=>(show??camera).drag(x,y),
    zoom:delta=>(show??camera).scroll(delta),
    tap(x,y) {
      if(age<0) return;
      if(show) return show.tap(x,y);
      const hall=ctx.scene.getObjectByName('Poptix');
      if(hall) {
        const ray=new T.Raycaster();
        ray.setFromCamera(new T.Vector2(x,y),ctx.camera);
        const hit=ray.intersectObject(hall)[0];
        if(hit && hit.point.dot(ctx.camera.position)>R*R) {
          ray.far=hit.distance;
          const village=ctx.scene.getObjectByName('village');
          if(!village || !ray.intersectObject(village,false).length) return enter();
        }
      }
      const goal=pickSurface(ctx.camera,x,y);
      if(!goal) return;
      if(!map.clear(goal)) {
        destination.mark(null);
        finish(heightAt(goal)<.31 ? '请选择远离海水的陆地' : '这里无法落脚，换个地方吧');
        return;
      }
      finish();
      restUntil=0;
      search=map.route(up.clone(),goal);
      destination.mark(goal);
      destination.message('正在找路…');
    }
  });

  return {position,flying:false,altitude:0,
    renderInterior(dt) {
      if(!show) return !!pending;
      show.render(dt);
      if(!loading.hidden) loading.hidden=true;
      return true;
    },
    beforeFrame({dt,sunDir}) {
      if(age<0) spawn();
      const now=performance.now();
      const elapsed=(now-lastFrame)/1000;
      lastFrame=now;
      if(!paused) age+=age<INTRO_SECONDS ? Math.min(.5,Math.max(dt,elapsed)) : dt;
      const a=.68+age*TAU/300;
      sunDir.copy(origin).multiplyScalar(Math.cos(a)).addScaledVector(sunrise,Math.sin(a));
    },
    update({dt,sunDir}) {
      if(search) plan();
      const speed=!paused ? walk(dt) : 0;
      right.crossVectors(up,forward);
      root.quaternion.setFromRotationMatrix(basis.makeBasis(right,up,forward));

      if(!paused) poppy.animate(phase,age,Math.min(1.1,speed));
      camera.update(dt,age,up,forward,position,nearby);
      destination.update(ctx.camera);
      if(!hideHud) speech.update(ctx.camera,lines,!paused && age>=INTRO_SECONDS,position.dot(ctx.camera.position)>position.lengthSq());
      audio?.update(dt,{coast:1-smoothstep(0,3,heightAt(up)),foliage:.7,
        night:nightAt(position,sunDir),altitude:0,speed,flying:false,paused});
    }
  };
}
