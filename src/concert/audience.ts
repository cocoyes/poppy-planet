import * as T from 'three';
import { rng } from '../core/noise';
import { joint, parts, PI } from './parts';
import { seats } from './aisles';

export function audience(scene:T.Scene) {
  const random=rng(728);
  const {root,add,build}=parts(scene);
  const fans:{body:T.Object3D;arm:T.Object3D;phase:number;side:number}[]=[];
  const glow=[0xff6df3,0xc383ff,0x7eeaff,0xffadfb];
  for(const [left,right,front,back] of seats) {
    const rows=Math.round((back-front)/.91),columns=Math.round((right-left)/.94);
    for(let row=0;row<rows;row++) for(let i=0;i<columns;i++) {
      const z=front+(row+.5)*(back-front)/rows;
      const x=left+(i+.5)*(right-left)/columns;
      const body=joint(root,x,0,z);
      body.scale.setScalar(.9);
      body.rotation.y=Math.atan2(x,z)*.75;
      const color=[0x39234c,0x38284e,0x251933,0x40224e][Math.floor(random()*4)];
      const y=1.12+random()*.19;
      add(body,'ball',color,0,.59,0,.422,.514,.3);
      add(body,'ball',color,0,y,0,.47,.49,.45);
      if(random()<.43) for(const s of [-1,1])
        add(body,'cone',color,s*.27,y+.367,0,.153,.303,.163).rotation.z=-s*.44;
      else if(random()<.41) add(body,'rod',0x673d84,0,y+.16,0,.477,.099,.488);
      for(const s of [-1,1]) add(body,'ball',0xbda4d3,s*.158,y,-.418,.039,.071,.027);
      add(body,'box',0x28193b,0,.38,.36,.84,.73,.153);
      add(body,'ball',0x352348,0,.72,.36,.421,.131,.092);
      const side=random()<.5?-1:1;
      const arm=joint(body,side*.32,.81,-.13);
      add(arm,'ball',color,0,.33,0,.119,.437,.135);
      add(arm,'ball',0x543664,0,.758,0,.133,.135,.135);
      if(random()<.79) {
        add(arm,'bulb',glow[Math.floor(random()*4)],0,1.108,0,.058,.356,.058);
        add(arm,'bulb',0xffefff,0,1.108,.022,.037,.317,.038);
      }
      fans.push({body,arm,phase:random()*PI*2,side});
    }
  }
  const sync=build();
  const sight=new T.Vector3(),rel=new T.Vector3();
  return (beat:number,camera:T.Camera,poppy:T.Vector3,wave:number,singAlong:number)=>{
    sight.subVectors(camera.position,poppy);
    sight.y=0;
    const len=sight.length();
    sight.normalize();
    for(const {body,arm,phase,side} of fans) {
      const response=(body.position.x<0?wave:singAlong)*Math.max(0,Math.sin(beat*PI*2-phase*.15));
      arm.rotation.z=-side*.37+.34*Math.sin(beat*PI+phase*.55)+response*side*.23;
      arm.rotation.x=-.26+.17*Math.cos(beat*PI+phase);
      // Keep a clear sightline to the mascot in close tracking shots.
      rel.subVectors(body.position,poppy);
      const along=rel.dot(sight);
      const cross=Math.abs(rel.x*sight.z-rel.z*sight.x);
      const clearance=1+along*(camera.position.y-1)/Math.max(.1,len);
      const mask=along>0 && along<len+.5 ? (1-T.MathUtils.smoothstep(cross,.85,1.64))*
        (1-T.MathUtils.smoothstep(clearance,1.55,2.95)) : 0;
      body.scale.y=.9*(1-.36*mask)*(1+.024*Math.cos(beat*PI*2+phase)+.13*response);
      arm.rotation.x-=1.27*mask;
    }
    sync();
  };
}
