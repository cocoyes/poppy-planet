import * as T from 'three';
import { parts, PI } from './parts';

// A continuous upper gallery on the two sides and rear of the auditorium.
export function gallery(scene:T.Scene) {
  const walls:T.Group[]=[];
  for(const side of [-1,0,1]) {
    const group=new T.Group();
    scene.add(group);
    group.position.set(side*18,0,side?8:23);
    group.rotation.y=side?-side*PI/2:PI;
    walls.push(group);
    const {root,add,build}=parts(group);
    const bar=(color:number,x:number,y:number,z:number,w:number,h:number,d:number,bright=false)=>
      add(root,bright?'line':'box',color,x,y,z,w,h,d);
    bar(0x261438,0,5,-.22,37,12,.4);
    for(let i=-6;i<=6;i++) {
      const x=i*2.84;
      bar(0x48275b,x,5.2,.08,2.52,10.4,.19);
      bar(i%2?0x955eff:0xf589d8,x-1.33,5.2,.15,.041,10.4,.05,true);
      bar(0x1d102f,x,1.46,.19,2.06,2.92,.14);
      bar(0xffbf97,x,3.12,.315,1.84,.064,.05,true);
      for(const s of [-1,1]) bar(0x62386d,x+s*.46,1.4,.275,.862,2.7,.08);
      for(let j=0;j<3;j++){
        const px=x+(j-1)*.9;
        add(root,'ball',0x1a1130,px,5.37,1.2,.345,.375,.36);
        bar(0x211532,px,4.93,1.2,.53,.49,.34);
        bar([0xff93ec,0x83daff,0xc378ff][j],px+.39,5.63,1.32,.065,.66,.07,true).rotation.z=Math.sin(i+j)*.46;
      }
    }
    bar(0x2e1d4c,0,4.32,1.25,37,1.24,2.6);
    for(const y of [3.74,4.9]) bar(0xbc73ff,0,y,2.568,37,.054,.053,true);
    bar(0x9264dd,0,.075,1.45,37,.09,.1,true);
    build(false);
  }
  // A high, cutaway view may move outside the shell.
  return (camera:T.Camera)=>{
    const {x,y,z}=camera.position;
    walls[0].visible=x>-15 && y<10;
    walls[1].visible=z<20 && y<10;
    walls[2].visible=x<15 && y<10;
  };
}
