import * as T from 'three';
import { col, MeshBuilder } from './builder';
import { villageMaterial } from './materials';

export function buildVenue(scene: T.Scene, frame: T.Matrix4) {
  const b = new MeshBuilder();
  b.begin(frame);
  const wall = col(0xa563cc), trim = col(0xffd693), dark = col(0x321953);
  b.box([5.9,3.7,3.65],[0,1.55,0],wall);
  b.box([6.2,.4,3.95],[0,.1,0],dark);
  b.box([6.3,.4,4],[0,3.5,0],dark);
  b.cyl(1.82,2.02,.4,[0,3.85,0],trim,32);
  b.blob([1.86,1.32,1.86],[0,4,0],col(0x9137d1),2);
  for(const s of [-1,1]) {
    b.box([.87,2.4,.15],[s*.48,1.2,1.9],dark);
    b.box([.12,.54,.15],[s*.15,1,2],trim);
    b.cyl(.4,.45,4.35,[s*2.6,1.97,1.6],dark,16);
    b.cyl(.12,.46,1,[s*2.6,4.65,1.6],trim,16);
    b.glow=[1,.18,.75,2];
    for(let i=0;i<6;i++) b.cyl(.45,.45,.1,[s*2.6,.65+i*.59,1.6],trim,16);
    for(let i=0;i<5;i++) {
      const h=.56+.7*Math.abs(Math.sin(i*2));
      b.box([.12,h,.15],[s*(1.2+i*.2),.6+h/2,1.86],trim);
    }
    b.glow=[0,0,0,0];
  }
  b.box([4.7,.23,1.28],[0,2.32,2.18],dark);
  b.glow=[2,.48,1,2];
  b.box([4.72,.09,1.3],[0,2.31,2.19],trim);
  b.cyl(2,2,.1,[0,4,0],trim,32);
  // Oversized illuminated double quaver, readable even from above the square.
  for(const s of [-1,1]) {
    b.blob([.47,.34,.24],[s*.58-.28,5.25+s*.16,.74],trim,2);
    b.box([.18,1.48,.2],[s*.58,5.99+s*.16,.74],trim);
  }
  b.box([1.38,.32,.2],[0,6.62,.74],trim,[0,0,.26]);
  const hall = new T.Mesh(b.build(),villageMaterial());
  hall.name='Poptix';
  hall.castShadow=hall.receiveShadow=true;
  hall.userData.frame=frame;
  scene.add(hall);

  const canvas=document.createElement('canvas');
  canvas.width=512; canvas.height=128;
  const c=canvas.getContext('2d')!;
  c.fillStyle='#301448'; c.fillRect(0,0,512,128);
  c.fillStyle='#fff4fb'; c.textAlign='center'; c.font='900 86px sans-serif';
  c.shadowBlur=16; c.shadowColor='#ff52ff';
  c.fillText('✦ Poptix ✦',256,93);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  const sign=new T.Mesh(new T.PlaneGeometry(4.35,1.09),new T.MeshBasicMaterial({map,toneMapped:false}));
  sign.position.set(0,3.01,2.04);
  sign.applyMatrix4(frame);
  hall.add(sign);
}
