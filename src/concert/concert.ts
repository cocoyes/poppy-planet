import * as T from 'three';
import type { Ctx } from '../core/context';
import { createPoppy } from '../player/poppy';
import { Speech } from '../player/speech';
import { VenueCamera } from './camera';
import { walkTo } from './aisles';
import { parts, PI } from './parts';
import { idol } from './idol';
import { audience } from './audience';
import { softMap, stage } from './stage';
export { loadScreens } from './stage';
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

export function concert(ctx:Ctx,leave:()=>void,sound:boolean,screens:T.Texture) {
  const scene=new T.Scene(),rig=new VenueCamera(),camera=rig.camera;
  scene.background=new T.Color(0x100926);
  const soft=softMap();
  const post=finishPass(ctx.renderer);
  const show=stage(scene,soft,screens);
  const wave=audience(scene);
  const band=parts(scene);
  const dancers=[0,1,2].map(i=>idol(band,i));
  const poses=dancers.map(d=>d.pose);
  const lead=poses[1];
  function lines() {
    if(lead.singAlong>.3) return ['这句一起唱！','轮到我们啦！','大声唱出来！'];
    if(lead.wave>.3) return ['在跟我们挥手耶！','这里！这里！','快挥挥手！'];
    if(poses[0].solo>0 || poses[2].solo>0) return ['这段独舞好帅！','这个动作我也想学！'];
    return ['荧光棒举高高！','跟我一起摇！','哇，一片星海！','这束光好美！','小爪子拍起来！','一起跳！'];
  }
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
  const speech=new Speech(poppy.head);
  root.scale.setScalar(.445);
  scene.add(root);
  const wand=new T.Group();
  hand.add(wand);wand.position.set(0,-.54,.026);
  const stick=new T.Mesh(new T.CapsuleGeometry(.063,.592,5,12),new T.MeshBasicMaterial({color:0xffafff,toneMapped:false}));
  stick.position.y=.515;
  const halo=new T.Sprite(new T.SpriteMaterial({map:soft,color:0xff40f5,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));
  halo.position.y=.53;
  halo.scale.set(1.32,1.42,1);
  wand.add(stick,halo);
  const shadow=new T.Mesh(new T.PlaneGeometry(2.15,1.12),new T.MeshBasicMaterial({color:0x060015,map:soft,transparent:true,depthWrite:false}));
  shadow.rotation.x=-PI/2;
  scene.add(shadow);

  root.position.set(-3.72,0,9.32);
  const marker=new T.Mesh(new T.RingGeometry(.26,.32,48),new T.MeshBasicMaterial({color:0xffb2f6,side:T.DoubleSide}));
  marker.rotation.x=-PI/2;
  marker.visible=false;
  scene.add(marker);
  const locator=new T.Mesh(marker.geometry,new T.MeshBasicMaterial({color:0x83faff}));
  locator.rotation.x=-PI/2;
  scene.add(locator);
  let path:T.Vector3[]=[];
  let phase=0,cheer=1,time=0;
  const direction=new T.Vector3(),lightTarget=new T.Vector3();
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
    drag:(dx:number,dy:number)=>rig.drag(dx,dy),
    scroll:(delta:number)=>rig.scroll(delta),
    tap(x:number,y:number) {
      const next=walkTo(camera,root.position,x,y);
      if(!next.length) return;
      path=next;
      marker.position.copy(next[next.length-1]).setY(.025);
      marker.visible=true;
    },
    render(dt:number) {
      time=track?track.update():time+dt;
      const beat=time*2;
      const distance=path.length?root.position.distanceTo(path[0]):0;
      const step=Math.min(dt*3.55,distance);
      if(path.length) {
        direction.subVectors(path[0],root.position).normalize();
        if(step>=distance) root.position.copy(path.shift()!);
        else root.position.addScaledVector(direction,step);
      }
      const moving=step>0;
      const {x,z}=root.position;
      const aspect=ctx.camera.aspect;
      const spacing=T.MathUtils.lerp(2.22,3.28,T.MathUtils.smoothstep(aspect,.48,1.2));
      for(const dancer of dancers) dancer.dance(beat,spacing);
      const overview=rig.update(dt,root.position,aspect,moving,lead.position.z);
      locator.visible=overview>.34;
      locator.position.set(x,.018,z);
      locator.scale.setScalar(2.75*overview);
      marker.visible=path.length>0;
      marker.scale.setScalar(1+overview+.16*Math.sin(beat*PI));
      show(beat,camera,poses);
      wave(beat,camera,root.position,lead.wave,lead.singAlong);
      sync();
      rim.intensity=2.28+.94*Math.cos(beat*PI*2);
      const focus=poses[0].solo>0?poses[0]:poses[2].solo>0?poses[2]:lead;
      fill.position.lerp(lightTarget.copy(focus.position).setY(4),1-Math.exp(-dt*6));
      fill.intensity=14+5*(lead.singAlong+lead.wave+focus.solo);
      shadow.position.set(x,.001,z);
      const yaw=moving?Math.atan2(direction.x,direction.z):-.68*Math.tanh(x);
      const diff=yaw-root.rotation.y;
      root.rotation.y+=Math.atan2(Math.sin(diff),Math.cos(diff))*(1-Math.exp(-11*dt));
      phase+=Math.abs(step)*7.7;
      cheer=T.MathUtils.damp(cheer,moving?0:1,9,dt);
      poppy.animate(phase,time,moving?1:0,cheer);
      speech.update(camera,lines);
      wand.quaternion.copy(hand.quaternion).invert();
      wand.rotateZ(-.55+.32*Math.sin(beat*PI));
      wand.rotateX(.24);
      halo.material.opacity=.65+.31*Math.sin(beat*PI);
      post.draw(scene,camera);
    },
    dispose(){
      speech.reset();
      window.removeEventListener('keydown',keydown);
      back.hidden=music.hidden=true;
      back.onclick=music.onclick=null;
      track?.dispose();
      rig.dispose();
      post.dispose();
      release(scene);
    }
  };
}
