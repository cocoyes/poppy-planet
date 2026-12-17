import * as T from 'three';
import { parts, PI } from './parts';
import { gallery } from './gallery';
import type { Pose } from './choreography';
import screenUrl from './screens.webp';

const pink=0xff72eb, ice=0x7ddfff, violet=0xb66aff;
const colors=[pink,violet,ice,0xffc4e5];

export function softMap() {
  const c=document.createElement('canvas');
  c.width=c.height=128;
  const g=c.getContext('2d')!;
  const gradient=g.createRadialGradient(64,64,0,64,64,64);
  for(const [stop,a] of [[0,1],[.12,.76],[.39,.26],[.75,.04],[1,0]])
    gradient.addColorStop(stop,'rgba(255,255,255,'+a+')');
  g.fillStyle=gradient;g.fillRect(0,0,128,128);
  return new T.CanvasTexture(c);
}

export const loadScreens=()=>new T.TextureLoader().loadAsync(screenUrl);

export function stage(scene:T.Scene,soft:T.Texture,screens:T.Texture) {
  const {root,add,build}=parts(scene);
  const box=(color:number,x:number,y:number,z:number,w:number,h:number,d:number,lit=false)=>
    add(root,lit?'line':'box',color,x,y,z,w,h,d);
  const walls=gallery(scene);
  const roof=new T.Group();
  scene.add(roof);
  const rig=parts(roof);
  const dark=0x211637;
  screens.colorSpace=T.SRGBColorSpace;
  const led=new T.MeshBasicMaterial({map:screens,toneMapped:false});
  for(const s of [-1,0,1]) {
    const w=s?4.55:10, h=s?3.02:3.16;
    const screen=new T.PlaneGeometry(w,h);
    const uv=screen.attributes.uv;
    for(let i=0;i<uv.count;i++)
      uv.setXY(i,s?(s===1?.5:0)+uv.getX(i)*.5:uv.getX(i),s?.005+.48*uv.getY(i):.542+.448*uv.getY(i));
    const panel=new T.Mesh(screen,led);
    panel.position.set(s*7.44,4.38,s?-4.54:-5.64);
    panel.rotation.y=-s*.45;
    scene.add(panel);
    box(0x09091e,panel.position.x,4.38,panel.position.z-.14,w+.19,h+.18,.18).rotation.y=-s*.45;
  }
  box(0x1c1036,0,5,-6.6,42,18,.35);
  rig.add(rig.root,'box',0x170e2a,0,11,7,40,.26,36);
  for(let i=0;i<12;i++){
    rig.add(rig.root,'box',0x35214c,0,10.7,i*1.8-6,40,.36,.36);
    rig.add(rig.root,'line',i%2?0x853bbf:0x613093,0,10.48,i*1.8-6,40,.042,.065);
  }
  box(0x211336,0,-.16,8,36,.28,30);
  for(const s of [-1,1]) {
    for(const x of [6.64,8.2,11.93,13.91]){
      box(0x8a52af,s*x,.003,10.24,.036,.014,14.14,true);
    }
    for(const z of [3.87,8.7,10.2,16.15,18.23]) {
      box(0x8153a7,7.61*s,.003,z,12.62,.012,.035,true);
    }
  }
  for(const s of [-1,1]) {
    box(0x281545,s*11,4,-3,2.1,9,.3);
    for(let i=0;i<5;i++) {
      box(0x3d2255,s*(10+i*1.4),4,-2.1+i,1,9,.6);
      box(pink,s*(10+i*1.4),4,-1.75+i,.045,8,.04,true);
      box(0x141122,s*8.81,6.63-i*.42,-.33+i*.06,.65,.39,.7);
    }
    for(let j=0;j<2;j++) box(violet,s*(9.32+j*1.54),4.6,-1.76,.048,6.7,.05,true);
    box(pink,s*10.09,1.27,-1.76,1.55,.04,.05,true);
    for(let i=0;i<6;i++) {
      box(dark,s*4.6,1+i*.206,-3.13-i*.408,6,.24,.415);
      box(i%2?pink:ice,s*4.6,1.12+i*.206,-2.93-i*.408,6,.023,.03,true);
    }
  }

  const clock={value:0};
  const floor=new T.ShaderMaterial({
    uniforms:{beat:clock},
    vertexShader:`
      varying vec3 p;
      void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}
    `,
    fragmentShader:`
      varying vec3 p;
      uniform float beat;
      void main(){
        vec2 q=p.xz;
        vec2 grid=abs(fract(q*.82)-.5);
        float seam=smoothstep(.476,.5,max(grid.x,grid.y));
        vec3 c=vec3(.052,.016,.105)+.025*cos(q.y*1.6+beat*.71);
        for(int i=0;i<7;i++){
          float f=float(i);
          float x=(f-3.)*2.25+.72*sin(beat*.81+f*2.);
          float stripe=exp(-pow(abs(q.x-x+.17*sin(q.y*.61+f)),2.)*2.3);
          c+=mix(vec3(.26,.036,.32),vec3(.048,.14,.43),mod(f,2.))*stripe*(.56+.44*cos(q.y+f+beat*.4));
        }
        c+=vec3(.15,.065,.19)*seam;
        c+=vec3(.09,.04,.135)*pow(abs(sin(3.1*q.x+beat*.38+sin(q.y*1.75)*.15)),12.);
        c+=vec3(.79,.12,.77)*exp(-abs(length(q-vec2(0.,1.))-1.42)*21.);
        c+=vec3(.45,.11,.47)*exp(-abs(abs(q.x)-1.39)*6.)*smoothstep(1.,3.,q.y);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  });
  // Swept-back wings frame the catwalk. The fascia and its LEDs use
  // the same edge equation as the floor to keep their seams aligned.
  const sweep=(x:number)=>.31*Math.max(0,Math.abs(x)-1.4);
  function deck(width:number,back:number,front:number,wings=false) {
    const z=(back+front)/2, depth=front-back;
    const base=new T.Mesh(new T.BoxGeometry(width,.85,depth,3),new T.MeshPhongMaterial({color:dark}));
    base.position.set(0,.423,z);
    scene.add(base);
    const surface=new T.Mesh(new T.PlaneGeometry(width,depth,3),floor);
    if(wings) {
      for(const obj of [base,surface]){
        const p=obj.geometry.attributes.position;
        for(let i=0;i<p.count;i++){
          const x=Math.abs(p.getX(i))<4 ? Math.sign(p.getX(i))*1.4 : p.getX(i);
          p.setX(i,x);
          if(obj===surface && p.getY(i)<0) p.setY(i,p.getY(i)+sweep(x));
          if(obj===base && p.getZ(i)>0) p.setZ(i,p.getZ(i)-sweep(x));
        }
        obj.geometry.computeVertexNormals();
      }
    }
    surface.rotation.x=-PI/2;
    surface.position.set(0,.86,z);
    scene.add(surface);
    for(const s of [-1,1]) {
      const inset=wings?sweep(width/2):0;
      box(0xffc1ff,s*width/2,.868,z-inset/2,.055,.056,depth-inset,true);
      box(violet,s*width/2,.19,z-inset/2,.028,.025,depth-inset,true);
    }
  }
  deck(16.4,-6,2.53,true);
  deck(2.8,2.53,7.18);
  const reflection=new T.Mesh(new T.PlaneGeometry(2.8,9),floor);
  reflection.position.set(0,0,11.68);
  reflection.rotation.x=-PI/2;
  scene.add(reflection);
  for(const s of [-1,1]) {
    box(0xbd65eb,s*1.4,.01,11.68,.04,.01,9,true);
    box(0xde70ff,s*1.4,.436,7.19,.04,.87,.02,true);
  }
  for(const s of [-1,1]) {
    box(0xffc1ff,s*4.8,.868,2.53-sweep(4.8),7.12,.052,.05,true).rotation.y=s*Math.atan(.31);
    box(0x9d51ee,s*4.8,.753,2.532-sweep(4.8),7.12,.03,.035,true).rotation.y=s*Math.atan(.31);
  }
  box(pink,0,.87,7.18,2.85,.043,.05,true);
  // A light-lined ramp connects the stage extension to the central aisle.
  const rampDepth=1.47;
  const rampLength=Math.hypot(rampDepth,.86);
  const ramp=new T.Mesh(new T.PlaneGeometry(2.8,rampLength),floor);
  ramp.rotation.x=-PI/2+Math.atan2(.86,rampDepth);
  ramp.position.set(0,.43,7.18+rampDepth/2);
  scene.add(ramp);
  const edge=new T.Shape();
  edge.moveTo(0,0);
  edge.lineTo(rampDepth,0);
  edge.lineTo(0,.86);
  edge.closePath();
  const sidePanel=new T.ShapeGeometry(edge);
  for(const s of [-1,1]) {
    const side=new T.Mesh(sidePanel,new T.MeshPhongMaterial({color:dark,side:T.DoubleSide}));
    side.rotation.y=-PI/2;
    side.position.set(s*1.4,0,7.18);
    scene.add(side);
    box(0xffc1ff,s*1.4,.445,ramp.position.z,.045,.043,rampLength,true).rotation.x=Math.atan2(.86,rampDepth);
  }
  for(let i=0;i<14;i++) {
    const x=(i-6.5)*1.19;
    box(0x100719,x,1.065,-2.39,.37,.41,.37);
    add(root,'bulb',colors[i%4],x,1.19,-2.16,.118,.117,.07);
  }
  for(const radius of [2.74,3.15,5.8,6.13]) {
    rig.add(rig.root,'ring',radius===3.15?pink:0x874bd2,0,6.68,-.9,radius,radius,radius).rotation.x=PI/2;
    rig.add(rig.root,'ring',0x413870,0,7.04,-.9,radius,radius,radius).rotation.x=PI/2;
    for(let i=0;i<40;i++) {
      const a=i*PI/20;
      rig.add(rig.root,'box',0x40365f,Math.cos(a)*radius,6.86,Math.sin(a)*radius-.9,.06,.47,.055).rotation.z=i%2?.62:-.62;
    }
  }
  rig.build(false);
  build(false);
  const equalizer=parts(scene);
  const bars=Array.from({length:100},(_,i)=>{
    const x=(i%50)*.129+1.58;
    return equalizer.add(equalizer.root,'line',colors[Math.floor(i/8)%4],i<50?-x:x,.28,2.56-sweep(x),.089,.2,.02);
  });
  const sync=equalizer.build();

  const glow=(color:number,x:number,y:number,z:number,size:number)=>{
    const sprite=new T.Sprite(new T.SpriteMaterial({map:soft,color,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));
    sprite.position.set(x,y,z);
    sprite.scale.setScalar(size);roof.add(sprite);return sprite;
  };
  const shaftGeometry=new T.PlaneGeometry(1,1,1,24);
  shaftGeometry.translate(0,-.5,0);
  const lights=Array.from({length:18},(_,i)=>{
    const a=i*PI/9, r=i%2?5.8:2.92;
    const x=r*Math.cos(a),z=-.9+r*Math.sin(a)*.61;
    const color=colors[i%4];
    const material=new T.ShaderMaterial({
      uniforms:{tint:{value:new T.Color(color)},gain:{value:1}},
      transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,forceSinglePass:true,
      vertexShader:`varying vec2 v;
        void main(){
          v=uv;
          vec4 centre=modelViewMatrix*vec4(0.,position.y,0.,1.);
          vec2 axis=modelViewMatrix[1].xy;
          centre.xy+=normalize(vec2(axis.y,-axis.x))*position.x*4.1*(1.04-uv.y);
          gl_Position=projectionMatrix*centre;
        }`,
      fragmentShader:`varying vec2 v;uniform vec3 tint;uniform float gain;
        void main(){float a=exp(-15.*pow(abs(v.x-.5),2.))*v.y;
        gl_FragColor=vec4(tint,gain*a);}`
    });
    const shaft=new T.Mesh(shaftGeometry,material);
    shaft.position.set(x,6.52,z);shaft.scale.set(4.1,7,1);roof.add(shaft);
    const halo=glow(color,x,6.52,z,1.7);
    glow(0xffffff,x,6.52,z,.38);
    return {shaft,halo};
  });
  const pools=[-3.28,0,3.28].map((x,i)=>{
    const shadow=new T.Mesh(new T.PlaneGeometry(2.7,1.6),new T.MeshBasicMaterial({map:soft,color:0x070219,transparent:true,depthWrite:false}));
    shadow.rotation.x=-PI/2; shadow.position.set(x,.875,i===1?1.14:-.12);scene.add(shadow);
    return shadow;
  });
  const dust=new T.BufferGeometry();
  const points=Array.from({length:300},()=>[(Math.random()-.5)*22,Math.random()*10,Math.random()*8-5]).flat();
  dust.setAttribute('position',new T.Float32BufferAttribute(points,3));
  const glitter=new T.Points(dust,new T.PointsMaterial({map:soft,size:.103,color:0xffc4ff,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));
  scene.add(glitter);
  return (beat:number,camera:T.Camera,poses:Pose[])=>{
    walls(camera);
    roof.visible=camera.position.y<6.26;
    clock.value=beat;
    glitter.position.y=Math.sin(beat*.26)*.84;
    glitter.rotation.y=.08*Math.sin(beat*.21);
    pools.forEach((p,i)=>{
      const {position,jump}=poses[i];
      p.position.set(position.x,.875,position.z);
      p.scale.setScalar(1-.28*jump);
    });
    bars.forEach((bar,i)=>{
      const h=.093+.424*Math.pow(Math.sin(i*.32+beat*1.53)*Math.cos(i*.41-beat*.76),2);
      bar.scale.y=h;bar.position.y=.152+h/2;
    });
    sync();
    lights.forEach(({shaft,halo},i)=>{
      const pulse=.5+.5*Math.cos(beat*PI*2+i*.45);
      shaft.rotation.z=.36*Math.sin(beat*.72+i*1.67)-shaft.position.x*.048;
      shaft.material.uniforms.gain.value=.138+.22*pulse;
      halo.material.opacity=.63+.36*pulse;
    });
  };
}
