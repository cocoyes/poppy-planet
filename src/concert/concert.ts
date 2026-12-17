import * as T from 'three';
import type { Ctx } from '../core/context';
import { createPoppy } from '../player/poppy';
import { parts, PI } from './parts';
import { idol } from './idol';
import { audience } from './audience';
import { softMap, stage } from './stage';
import { soundtrack } from './music';
import { finishPass } from './finish';

function release(scene:T.Scene) {
  const geometries=new Set<T.BufferGeometry>(),materials=new Set<T.Material>(),textures=new Set<T.Texture>();
  scene.traverse(obj=>{
    if(obj instanceof T.InstancedMesh) obj.dispose();
    if(obj instanceof T.Mesh || obj instanceof T.Points || obj instanceof T.Sprite) {
      if(!(obj instanceof T.Sprite)) geometries.add(obj.geometry);
      for(const m of Array.isArray(obj.material)?obj.material:[obj.material]) {
        materials.add(m);
        if(m.map) textures.add(m.map);
      }
    }
  });
  for(const resource of [...textures,...materials,...geometries]) resource.dispose();
  scene.clear();
}

export function concert(ctx:Ctx,leave:()=>void,sound:boolean) {
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(40,1,.1,60);
  scene.background=new T.Color(0x100926);
  const soft=softMap();
  const post=finishPass(ctx.renderer);
  const show=stage(scene,soft);
  const wave=audience(scene);
  const band=parts(scene);
  const dancers=[0,1,2].map(i=>idol(band,i));
  const sync=band.build();
  scene.add(new T.HemisphereLight(0xffebff,0x964dcb,1.12));
  const key=new T.DirectionalLight(0xffebdf,1.63);
  key.position.set(-2,5,6);
  const rim=new T.DirectionalLight(0xde8dff,3);
  rim.position.set(1,3,-4);
  const fill=new T.PointLight(0x899aff,16,12);
  fill.position.set(3,4,1);
  scene.add(key,rim,fill);

  const poppy=createPoppy(true), {root,hand}=poppy;
  root.scale.setScalar(.56);
  scene.add(root);
  const wand=new T.Group();
  hand.add(wand);wand.position.set(0,-.54,.026);
  const stick=new T.Mesh(new T.CapsuleGeometry(.063,.592,5,12),new T.MeshBasicMaterial({color:0xffafff,toneMapped:false}));
  stick.position.y=.515;
  const halo=new T.Sprite(new T.SpriteMaterial({map:soft,color:0xff40f5,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));
  halo.position.y=.53;
  halo.scale.set(1.32,1.42,1);
  wand.add(stick,halo);
  const shadow=new T.Mesh(new T.PlaneGeometry(2.65,1.35),new T.MeshBasicMaterial({color:0x060015,map:soft,transparent:true,depthWrite:false}));
  shadow.rotation.x=-PI/2;
  scene.add(shadow);

  // The clear aisle wraps around the thrust stage. Interpolate by arc length
  // so a tap on the opposite side can never cut across the platform.
  const path=new T.CurvePath<T.Vector3>();
  const aisle=[[-7.4,3.49],[-3,3.49],[-2.45,4.04],[-2.45,7.4],[-1.9,8.11],[1.9,8.11],[2.45,7.4],[2.45,4.04],[3,3.49],[7.4,3.49]]
    .map(([x,z])=>new T.Vector3(x,0,z));
  for(let i=1;i<aisle.length;i++) path.add(new T.LineCurve3(aisle[i-1],aisle[i]));
  const length=path.getLength(),probe=new T.Vector3();
  let at=7.84,goal=at,phase=0,cheer=1,time=0;
  root.rotation.y=.72;
  const back=document.getElementById('exit-show')!, music=document.getElementById('show-music')!;
  back.hidden=music.hidden=false;
  back.onclick=leave;
  let track:ReturnType<typeof soundtrack>|undefined;
  function toggle() {
    if(track) {track.dispose();track=undefined;}
    else {
      try {track=soundtrack(time);} catch {music.hidden=true;}
    }
    music.setAttribute('aria-pressed',String(!!track));
  }
  music.onclick=toggle;
  music.setAttribute('aria-pressed','false');
  if(sound) toggle();
  const keydown=(e:KeyboardEvent)=>{if(e.key==='Escape')leave();};
  window.addEventListener('keydown',keydown);
  return {
    tap(x:number,y:number) {
      let best=Infinity;
      for(let i=0;i<=160;i++){
        path.getPoint(i/160,probe);
        probe.y=.33;
        probe.project(camera);
        const score=((probe.x-x)*camera.aspect)**2+(probe.y-y)**2;
        if(score<best){best=score;goal=i/160*length;}
      }
    },
    render(dt:number) {
      time=track?track.update():time+dt;
      const beat=time*2;
      show(beat);wave(beat);
      for(const dance of dancers) dance(beat);
      sync();
      rim.intensity=2.28+.94*Math.cos(beat*PI*2);
      fill.position.x=4*Math.sin(beat*.83);
      const step=T.MathUtils.clamp(goal-at,-dt*2.32,dt*2.32);
      at+=step;
      path.getPoint(at/length,root.position);
      const {x,z}=root.position;
      shadow.position.set(x,.001,z);
      const moving=Math.abs(step)>.0001;
      const tangent=path.getTangent(at/length);
      const yaw=moving?Math.atan2(tangent.x*Math.sign(step),tangent.z*Math.sign(step)):-Math.sign(x||-1)*.7;
      const diff=yaw-root.rotation.y;
      root.rotation.y+=Math.atan2(Math.sin(diff),Math.cos(diff))*(1-Math.exp(-11*dt));
      phase+=Math.abs(step)*7.7;
      cheer=T.MathUtils.damp(cheer,moving?0:1,9,dt);
      poppy.animate(phase,time,moving?1:0,cheer);
      wand.quaternion.copy(hand.quaternion).invert();
      wand.rotateZ(-.55+.32*Math.sin(beat*PI));
      wand.rotateX(.24);
      halo.material.opacity=.65+.31*Math.sin(beat*PI);
      const aspect=camera.aspect=ctx.camera.aspect;
      const portrait=Math.max(0,1-aspect);
      camera.fov=T.MathUtils.radToDeg(2*Math.atan(Math.max(.354,.55/Math.max(.86,aspect))));
      const pan=Math.sign(x)*Math.max(0,Math.abs(x)-3.4+portrait*1.7)*(.84+portrait*.34);
      camera.position.set(pan*.6,3.72+portrait*4,14.64+portrait*10+Math.max(0,z-6.72));
      camera.lookAt(pan,1.66+portrait,0);
      camera.updateProjectionMatrix();
      post.draw(scene,camera);
    },
    dispose(){
      window.removeEventListener('keydown',keydown);
      back.hidden=music.hidden=true;
      back.onclick=music.onclick=null;
      track?.dispose();
      post.dispose();
      release(scene);
    }
  };
}
