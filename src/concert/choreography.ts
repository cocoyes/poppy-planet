import { MathUtils as M, Vector3 } from 'three';
import { PI } from './parts';

const ramp=(t:number,start:number,end:number)=>M.smoothstep(t,start,end);
const cue=(t:number,a:number,b:number,c:number,d:number)=>ramp(t,a,b)-ramp(t,c,d);

// Trapezoidal velocity profile: one beat to accelerate and brake, six
// cruising beats. The derivative also drives the legs and arm swing.
function travel(t:number) {
  const u=M.clamp(t,0,8);
  return (u<1 ? .5*u*u : u>7 ? 7-.5*(8-u)**2 : u-.5)/7;
}
function speed(t:number) {
  return M.clamp(Math.min(t,8-t),0,1);
}

// A 12-bar score shared by the dancers, follow light and audience.
// Each dancer reuses its pose and position vector throughout the show.
export class Pose {
  readonly position=new Vector3();
  yaw=0;
  stride=0;
  wave=0;
  singAlong=0;
  solo=0;
  kick=0;
  jump=0;

  constructor(readonly index:number) {}

  update(beat:number,spacing:number) {
    const t=beat%48, side=this.index-1;
    const a=beat*PI;
    const advance=travel(t-4)-travel(t-20);
    this.jump=cue(t,7,7.5,7.5,8)+cue(t,39,39.5,39.5,40)+cue(t,47,47.5,47.5,48);
    if(!side) {
      this.stride=speed(t-4)-speed(t-20);
      this.wave=cue(t,11.5,12.5,15,16);
      this.singAlong=cue(t,15,16,19,20);
      this.yaw=-.68*this.wave+.74*this.singAlong;
      this.jump*=1-advance;
      const fallBack=cue(t,27,30,38,41);
      const left=M.clamp((3.28-spacing)/1.06,0,1);
      this.position.set(
        .16*Math.sin(a)*(1-.72*advance)-(.29+.31*left)*advance+.16*this.singAlong,
        .852,1.14+4.86*advance-1.79*fallBack
      );
    } else {
      const soloBeat=t-(side<0?27:33);
      this.solo=cue(soloBeat,0,2,5,7);
      this.kick=side>0?this.solo*Math.max(0,Math.sin(soloBeat*PI)):0;
      const turn=side<0?ramp(soloBeat,2,4):0;
      this.yaw=side*(.36*advance+.25*this.solo)+2*PI*turn;
      this.jump+=side<0?.82*cue(soloBeat,4,4.5,4.5,5):0;
      const spread=cue(t,5,9,14,18)-.36*cue(t,18,21,24,27)+cue(t,40,42,44,47);
      const drift=M.clamp((spacing-2.22)/1.06,0,1);
      const fanOut=side>0 ? .54*advance*(1-drift) : 0;
      const x=spacing+fanOut+spread*(.14+1.26*drift)-this.solo*(.52+1.17*drift);
      this.position.set(side*x+.16*Math.sin(a),.852,
        -.12+1.17*this.solo+.68*advance+.23*Math.cos(a*.5+side));
    }
    this.position.y+=.022*(1-Math.cos(a*2))+.32*this.jump-.078*this.singAlong;
  }
}
