import { MathUtils as M, PerspectiveCamera, Vector3 } from 'three';

export class VenueCamera {
  readonly camera=new PerspectiveCamera(40,1,.08,110);
  private yaw=0;
  private pitch=0;
  private zoom=0;
  private goal=0;
  private turn=0;
  private tilt=0;
  private tracking=0;
  private offset=0;
  private bearing=Math.atan2(-3.72,9.32);
  private focus=new Vector3();
  private whole=new Vector3(0,0,8);
  private map=document.getElementById('show-map')!;

  constructor(){
    this.map.hidden=false;
    this.map.onclick=()=>{
      this.goal=this.goal>.65?0:1;
      this.turn=0;
      this.yaw=Math.atan2(Math.sin(this.yaw),Math.cos(this.yaw));
      this.tilt=0;
      this.map.setAttribute('aria-pressed',String(this.goal===1));
    };
  }
  drag(dx:number,dy:number) {
    this.turn-=dx;
    this.tilt=M.clamp(this.tilt+dy,-.27,.82);
    this.tracking=1;
  }
  scroll(delta:number) {
    this.goal=M.clamp(this.goal+delta*1.65,-.42,1);
    this.map.setAttribute('aria-pressed',String(this.goal>.65));
  }
  update(dt:number,player:Vector3,aspect:number,moving:boolean,leadZ:number) {
    const cam=this.camera;
    cam.aspect=aspect;
    if(moving) this.tracking=1;
    this.yaw=M.damp(this.yaw,this.turn,16,dt);
    this.pitch=M.damp(this.pitch,this.tilt,16,dt);
    this.zoom=M.damp(this.zoom,this.goal,7,dt);
    const wide=M.smoothstep(aspect,.54,1.66);
    const overview=M.smoothstep(this.zoom,.1,1);
    const halfFov=M.lerp(.49,.341,wide);
    const mapDistance=Math.max(15,15/aspect)/Math.tan(halfFov);
    this.offset=M.damp(this.offset,this.tracking,4,dt);
    // Give the runway extra room on tall screens. Stop reframing as soon
    // as the player takes over the camera or starts walking.
    const runway=M.smoothstep(leadZ,1.14,6)*(1-wide)*(1-this.offset)*(1-overview);
    const distance=M.lerp(M.lerp(6.54,8.04,wide)*(1+Math.min(this.zoom,.1)*.85),mapDistance,overview)+.86*runway;
    // Keep the stage ahead when walking around the room, preserving the
    // user's orbit relative to that bearing. Map north stays at the stage.
    this.bearing=M.damp(this.bearing,Math.atan2(player.x,player.z),6,dt);
    const angle=this.yaw+M.lerp(-M.lerp(.311,.066,wide),this.bearing,this.offset)*(1-overview)-.029*runway;
    const s=Math.sin(angle),c=Math.cos(angle);
    let elevation=M.lerp(M.clamp(M.lerp(.575,.35,wide)+this.pitch,.2,1.23),1.47,overview);
    // Frame the lead singer over Poppy's shoulder on entry. Once exploring,
    // gradually bring Poppy to the centre of the orbit.
    const lateral=M.lerp(.64,2.46,wide)*(1-this.offset)*(1-overview)+.31*runway;
    this.focus.copy(player).setY(1.02).lerp(this.whole,overview);
    // Lift the orbit over the performers before it can pass through
    // the stage backdrop when looking back at the audience.
    if(c<0) {
      const reach=(this.focus.z-lateral*s+.6)/(-c*distance);
      elevation=Math.max(elevation,Math.acos(M.clamp(reach,0,1)));
    }
    const d=distance*Math.cos(elevation);
    cam.position.set(this.focus.x+d*s+lateral*c,this.focus.y+distance*Math.sin(elevation),this.focus.z+d*c-lateral*s);
    const pitch=elevation-(1-overview)*halfFov*M.lerp(.565,.18,this.offset)+.033*runway;
    cam.rotation.set(-pitch,angle,0,'YXZ');
    cam.fov=M.radToDeg(2*halfFov);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    return overview;
  }
  dispose(){
    this.map.hidden=true;
    this.map.onclick=null;
    this.map.setAttribute('aria-pressed','false');
  }
}
