import * as T from 'three';
import { rng } from '../core/noise';
import { joint, parts, PI } from './parts';

export function audience(scene:T.Scene) {
  const random=rng(728);
  const {root,add,build}=parts(scene);
  const sticks:{node:T.Object3D;phase:number;side:number}[]=[];
  const glow=[0xff6df3,0xc383ff,0x7eeaff,0xffadfb];
  for(const side of [-1,1]) {
    for(let row=0;row<14;row++) for(let i=0;i<(row<6?9:5);i++) {
      const z=4.58+row*.89;
      const x=((row<6?3.65:2.1)+i*.92+random()*.29)*side;
      const body=joint(root,x,random()*.24-.12,z+random()*.22);
      body.rotation.y=side*.45;
      const color=[0x241733,0x302044,0x1c1634,0x392047][Math.floor(random()*4)];
      add(body,'ball',color,0,.45,0,.43,.544,.3);
      add(body,'ball',color,0,1,0,.437,.463,.423);
      if(random()<.4) for(const s of [-1,1])
        add(body,'cone',color,s*.27,1.355,0,.128,.258,.127).rotation.z=-s*.44;
      if(random()<.25) add(body,'rod',0x58317c,0,1.186,0,.467,.093,.469);
      add(body,'box',0x151127,0,.36,.36,.84,.73,.157);
      if(random()<.88) {
        const s=random()<.5?-1:1;
        const arm=joint(body,s*.32,.71,-.11);
        add(arm,'ball',color,0,.33,0,.118,.435,.14);
        add(arm,'ball',0x4d3662,0,.752,0,.124,.13,.127);
        add(arm,'bulb',glow[Math.floor(random()*4)],0,1.072,0,.057,.337,.057);
        add(arm,'bulb',0xffefff,0,1.072,.022,.037,.317,.038);
        sticks.push({node:arm,phase:random()*PI*2,side:s});
      }
    }
  }
  const sync=build();
  return (beat:number)=>{
    for(const {node,phase,side} of sticks) {
      node.rotation.z=-side*.37+.34*Math.sin(beat*PI+phase*.55);
      node.rotation.x=-.26+.17*Math.cos(beat*PI+phase);
    }
    sync();
  };
}
