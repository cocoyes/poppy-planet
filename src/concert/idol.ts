import { joint, PI, type Parts } from './parts';
import { Pose } from './choreography';
import { MathUtils as M, type Object3D } from 'three';

const skin=0xffd2bc, ink=0x211633, gold=0xffb942, white=0xfff6fe;
const palette=[
  [0x7643ca,0x40205e,0xbd77ff],
  [0xff469d,0xea4589,0xff96d3],
  [0x249de5,0x3e62ce,0x75eaff],
];

export function idol({root,add}:Parts,index:number) {
  const [costume,hair,shine]=palette[index];
  const pose=new Pose(index);
  const base=joint(root);
  const torso=joint(base,0,1);
  const head=joint(torso,0,1.01,.02);
  const lead=index===1;
  base.scale.setScalar(lead?.86:.785);
  const oval=(parent:Object3D,color:number,x:number,y:number,z:number,w:number,h:number,d:number)=>
    add(parent,'sphere',color,x,y,z,w,h,d);
  // Layered jacket, pleated skirt, gold trim and star brooch.
  oval(torso,costume,0,.27,0,.343,.41,.235);
  oval(torso,white,0,.34,.072,.205,.29,.19);
  add(torso,'cone',ink,0,.014,0,.45,.27,.373);
  add(torso,'cone',costume,0,-.072,0,.475,.169,.391);
  add(torso,'rod',gold,0,.132,0,.32,.048,.246);
  for(let i=0;i<14;i++){
    const a=i*2*PI/14;
    const pleat=joint(torso,Math.sin(a)*.368,-.016,Math.cos(a)*.306);
    pleat.rotation.y=a;
    add(pleat,'box',i%2?ink:costume,0,0,0,.155,.224,.045).rotation.x=-.48;
  }
  oval(torso,gold,0,.406,.277,.078,.078,.035);
  for(const s of [-1,1]) oval(torso,costume,s*.103,.403,.24,.096,.065,.043).rotation.z=s*.3;

  oval(head,hair,0,.077,-.12,.702,.675,.605);
  oval(head,skin,0,-.046,.075,.604,.54,.537);
  const sides=[-1,1].map(s=>{
    const eye=joint(head,s*.248,-.112,.56);
    eye.rotation.y=s*.34;
    oval(eye,ink,0,0,0,.113,.157,.042);
    oval(eye,costume,0,-.046,.021,.091,.101,.032);
    oval(eye,ink,0,.026,.027,.082,.098,.03);
    oval(eye,white,-.035,.063,.062,.038,.039,.016);
    oval(eye,white,.044,-.079,.046,.019,.018,.009);
    oval(eye,ink,s*.074,.118,0,.083,.022,.019).rotation.z=s*.35;
    oval(head,0xff89a0,s*.38,-.233,.454,.085,.04,.026).rotation.y=s*.63;
    oval(head,hair,s*.566,.081,.133,.135,.413,.306).rotation.z=s*.11;
    oval(head,shine,s*.57,.145,.38,.059,.247,.059).rotation.z=s*.18;
    const pony=joint(head,s*.604,.33,-.2);
    if(index===2) {
      add(head,'cone',ink,s*.45,.58,0,.197,.343,.172).rotation.z=-s*.45;
      oval(head,shine,s*.469,.591,.118,.096,.149,.031).rotation.z=-s*.45;
      oval(head,ink,s*.663,-.032,0,.149,.238,.239);
      oval(head,shine,s*.728,-.032,.041,.107,.179,.174);
    } else {
      oval(pony,gold,0,0,0,.166,.21,.167);
      oval(pony,hair,s*.241,-.138,-.08,.298,.435,.318).rotation.z=s*.42;
      oval(pony,shine,s*.26,-.052,.153,.176,.272,.097).rotation.z=s*.42;
      oval(pony,hair,s*.504,-.458,-.134,.187,.351,.232).rotation.z=s*.89;
      oval(pony,hair,s*.72,-.573,-.151,.212,.139,.2).rotation.z=s*.4;
    }
    const leg=joint(base,s*.19,.955,0);
    oval(leg,skin,0,-.21,0,.122,.264,.12);
    const shin=joint(leg,0,-.406,0);
    add(shin,'rod',ink,0,-.205,0,.128,.422,.13);
    add(shin,'rod',shine,0,-.112,0,.137,.054,.14);
    oval(shin,ink,0,-.395,.048,.158,.151,.219);
    oval(shin,costume,0,-.478,.055,.174,.072,.234);
    for(const y of [-.24,-.31]) add(shin,'box',gold,0,y,.13,.17,.027,.03);
    const arm=joint(torso,s*.294,.402,0);
    oval(arm,costume,0,-.152,0,.144,.225,.136);
    const elbow=joint(arm,0,-.313,0);
    oval(elbow,skin,0,-.118,0,.083,.192,.081);
    add(elbow,'rod',ink,0,-.214,0,.108,.123,.105);
    add(elbow,'rod',gold,0,-.266,0,.109,.031,.107);
    oval(elbow,skin,0,-.34,.018,.103,.124,.086);
    const mic=s===-1?joint(elbow,0,-.347,.062):null;
    if(mic) {
      mic.rotation.x=PI*.44;
      add(mic,'rod',ink,0,0,0,.046,.356,.046);
      oval(mic,ink,0,.212,0,.106,.116,.106);
      add(mic,'rod',shine,0,.117,0,.075,.034,.075);
    }
    return {s,leg,shin,arm,elbow,eye,pony,mic};
  });
  const mouth=oval(head,0x821c46,0,-.296,.551,.093,.081,.03);
  oval(head,0xff688c,0,-.329,.569,.065,.033,.016);
  for(let i=-2;i<=2;i++) {
    const edge=Math.abs(i);
    const lock=joint(head,i*.196,.346-edge*.026,.467-edge*edge*.033);
    lock.rotation.z=i*.148-.21;
    oval(lock,hair,0,0,0,.181,.268+.034*edge,.123);
    oval(lock,shine,0,.054,.104,.12,.051,.023);
  }
  add(head,'box',gold,.421,.238,.531,.231,.052,.056).rotation.z=.83;
  add(head,'box',gold,.421,.238,.531,.231,.052,.056).rotation.z=-.74;

  function dance(beat:number,spacing:number) {
    pose.update(beat,spacing);
    const {stride,jump,wave,singAlong,solo,kick}=pose;
    const a=beat*PI, sway=Math.sin(a), bounce=Math.sin(2*a);
    const walk=Math.abs(stride), danceWeight=1-walk;
    base.position.copy(pose.position);
    base.rotation.y=pose.yaw;
    torso.rotation.set(.055*bounce+.32*singAlong-.17*kick,
      -.19*sway+.12*wave,-.095*sway+.14*solo);
    head.rotation.set(.06*bounce-.12*singAlong,.11*sway,.12*Math.cos(a)-.12*wave);
    mouth.scale.y=.056+.039*(.5+.5*bounce)+.024*singAlong;
    for(const {s,leg,shin,arm,elbow,eye,pony,mic} of sides) {
      const step=Math.max(0,s*sway);
      const reach=.5+.5*(beat%8<4?s*sway:bounce);
      const legKick=s>0?kick:0;
      // Alternate planted and swinging feet. The ankle travels backwards
      // during contact; solve the two leg joints for the raised return arc.
      const footZ=stride*s*.405*(2/PI)*Math.asin(Math.cos(a));
      const footY=.774-.18*Math.max(0,-s*sway);
      const knee=Math.acos(Math.min(1,Math.hypot(footY,footZ)/.812));
      leg.rotation.z=s*((.16+.31*step)*danceWeight+.05*walk);
      leg.rotation.x=(-.46*step-.27*jump)*danceWeight-
        walk*(Math.atan2(footZ,footY)+knee)-.94*legKick;
      shin.rotation.x=(.68*step+.64*jump)*danceWeight+walk*2*knee-.24*legKick;

      let spread=(.72+1.62*reach+.31*jump)*danceWeight+.27*walk;
      let swing=(-.42-.38*(1-reach))*danceWeight+.68*stride*s*Math.cos(a);
      let bend=-.43-.67*(1-reach);
      let wrist=s*(.24+.16*bounce);
      if(lead) {
        // Wave over the left section, then offer the mic to the right.
        const interaction=wave+singAlong;
        spread=M.lerp(spread,mic ? .18 : 2.31+.38*bounce,interaction);
        swing=M.lerp(swing,mic ? -1.45-.38*wave : -.26,interaction);
        bend=M.lerp(bend,mic ? -.17 : -.47,interaction);
        wrist=M.lerp(wrist,mic ? -.05 : .4*sway,interaction);
        if(mic) mic.rotation.x=PI*.44+1.13*singAlong;
      } else if(index===0) {
        spread+=(1.58+.43*jump-spread)*solo;
        swing*=1-solo;
        bend*=1-solo;
      } else {
        spread+=(1.24+s*.81*sway-spread)*solo;
        swing-=.51*solo;
        bend-=.38*solo;
      }
      arm.rotation.set(swing,0,s*spread,'ZXY');
      elbow.rotation.set(bend,0,wrist);
      pony.rotation.z=s*(.16*bounce+.16*jump+.21*solo);
      eye.scale.y=1-.94*Math.pow(Math.max(0,Math.cos(a*.5+index*.26)),70);
    }
  }
  return {dance,pose};
}
