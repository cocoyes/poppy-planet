import * as T from 'three';

function faceMap() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const c = canvas.getContext('2d')!;
  c.scale(2, 2);
  c.fillStyle = '#fff6ff';
  c.fillRect(0, 0, 512, 512);
  const oval = (x: number, y: number, w: number, h: number, fill: string | CanvasGradient) => {
    c.fillStyle = fill;
    c.beginPath();
    c.ellipse(x,y,w,h,0,0,Math.PI*2);
    c.fill();
  };
  c.lineCap = 'round';
  for (const x of [114,398]) {
    const blush = c.createRadialGradient(x,333,0,x,333,62);
    blush.addColorStop(0,'#ff9bbd');
    blush.addColorStop(1,'#ffacc800');
    oval(x,333,65,58,blush);
    c.strokeStyle = '#ff719e';
    c.lineWidth = 12;
    for (const i of [-13,13]) {
      c.beginPath();
      c.moveTo(x+i-5,343);
      c.lineTo(x+i+5,324);
      c.stroke();
    }
  }
  const mouth = new Path2D('M214 274 Q234 287 256 268 Q278 287 298 274 C310 410 202 410 214 274');
  c.fillStyle='#a4073b';
  c.fill(mouth);
  c.clip(mouth);
  oval(256,354,47,47,'#ff567d');
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}

export function createPoppy(live = false) {
  const group = (parent?: T.Object3D, x=0, y=0, z=0) => {
    const g = new T.Group();
    g.position.set(x,y,z);
    parent?.add(g);
    return g;
  };
  const root = group();
  root.name = 'Poppy';
  const body = group(root);
  const head = group(body,0,2.22);
  const sphere = new T.SphereGeometry(1,24,16);
  const paint = (color: string) => new T.MeshStandardMaterial({color, roughness:.61});
  const snow = paint('#fff6ff'), pink = paint('#ff76a9'), grape = paint('#7612cf');
  const violet = paint('#9825e2'), plum = paint('#530a98'), candy = paint('#fa24b5');
  function part(parent: T.Object3D, mat: T.Material, x:number,y:number,z:number,
                w=1,h=1,d=1, geometry:T.BufferGeometry=sphere) {
    const mesh = new T.Mesh(geometry, mat);
    mesh.position.set(x,y,z);
    mesh.scale.set(w,h,d);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  function tube(parent:T.Object3D, mat:T.Material, radius:number, points:number[][]) {
    const curve = new T.CatmullRomCurve3(points.map(([x,y,z])=>new T.Vector3(x,y,z)));
    return part(parent,mat,0,0,0,1,1,1,new T.TubeGeometry(curve,40,radius,16));
  }
  // Map the face in frontal projection, keeping the back of the head plain.
  const skull = new T.SphereGeometry(1,80,56);
  const {position:p,uv} = skull.attributes;
  for(let i=0;i<p.count;i++) {
    const y=p.getY(i);
    const x=p.getX(i)*(1-.11*y);
    p.setX(i,x);
    uv.setXY(i,p.getZ(i)>0 ? .5+x*.49 : 0,.5+y*.5);
  }
  skull.computeVertexNormals();
  const face = new T.MeshStandardMaterial({map:faceMap()});
  const blink = {value:0};
  part(head,face,0,0,0,.95,.74,.82,skull);
  const arch = Array.from({length:19},(_,i)=>{
    const a = i*Math.PI/18;
    return [Math.cos(a)*.99, Math.sin(a)*.824, .215+.12*Math.sin(a)];
  });
  tube(head,plum,.087,arch);
  tube(head,violet,.078,arch.map(([x,y,z])=>[x*1.044,y*1.058,z]));
  const star = new T.Shape();
  star.moveTo(0,.18);
  for (const s of [1,-1]) {
    star.quadraticCurveTo(.02*s,.025*s,.15*s,0);
    star.quadraticCurveTo(.02*s,-.025*s,0,-.18*s);
  }
  const sparkle = new T.MeshBasicMaterial({color:0xffffff,side:T.DoubleSide});
  sparkle.color.multiplyScalar(2);
  const limbs: {s:number;leg:T.Group;arm:T.Group}[] = [];
  for(const s of [-1,1]) {
    const ear = group(head,s*.64,.65,-.09);
    ear.rotation.z=-s*.42;
    const tip = sphere.clone();
    const v=tip.attributes.position;
    for(let i=0;i<v.count;i++) v.setX(i,v.getX(i)*(1-.47*v.getY(i)));
    tip.computeVertexNormals();
    part(ear,snow,0,0,0,.35,.54,.235,tip);
    part(ear,pink,0,.032,.121,.234,.4,.14,tip);
    const cup = group(head,s*.974,-.14,.075);
    cup.rotation.y = s*1.19;
    part(cup,plum,0,0,0,.44,.45,.18);
    part(cup,grape,0,0,.085,.423,.429,.16);
    const shell = sphere.clone();
    const colors = [];
    for(let i=0;i<shell.attributes.position.count;i++) {
      const t = shell.attributes.position.getY(i)*.5+.5;
      colors.push(...new T.Color('#7604eb').lerp(candy.color,t).lerp(new T.Color('#ff96bb'),t**5).toArray());
    }
    shell.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    part(cup,new T.MeshStandardMaterial({vertexColors:true,roughness:.32}),0,0,.18,.36,.37,.14,shell);
    part(cup,sparkle,0,0,.323,1,1,1,new T.ShapeGeometry(star));
    const arm = group(body,s*.501,1.23);
    arm.rotation.z=s*.63;
    part(arm,grape,0,-.21,0,.21,.355,.214);
    part(arm,violet,0,-.37,0,.21,.117,.21);
    part(arm,snow,0,-.539,0,.185,.215,.2);
    const leg = group(root,s*.286,.64);
    part(leg,snow,0,-.284,0,.256,.352,.24);
    part(leg,snow,0,-.475,.059,.246,.17,.296);
    for(const j of [-1,0,1]) part(leg,snow,j*.11,-.51,.245,.097,.119,.119);
    limbs.push({s,leg,arm});
    tube(body,snow,.035,[[s*.18,1.416,.478],[s*.21,1.28,.535],[s*.23,1.085,.55]]);
    part(body,snow,s*.23,1.08,.55,.073,.076,.07);
    part(body,violet,s*.322,1.457,.245,.483,.163,.33).rotation.z=s*.29;
  }
  part(body,grape,0,.988,0,.686,.641,.543);
  part(body,grape,0,.633,0,.656,.186,.514);
  part(body,violet,0,.836,.436,.451,.212,.137);
  part(body,grape,0,1.36,-.354,.741,.345,.389);
  const tail = group(body,0,.62,-.4);
  tube(tail,snow,.144,[[0,0,0],[.18,-.132,-.27],[.529,-.08,-.489],[.665,.142,-.6]]);
  part(tail,snow,.665,.142,-.6,.145,.162,.145);
  // The concert has its own colored fill lights and a linear bloom pass.
  // Reserve highlight headroom on the white fur before the 8-bit target.
  root.traverse(obj => {
    if (!(obj instanceof T.Mesh) || !(obj.material instanceof T.MeshStandardMaterial)) return;
    obj.material.onBeforeCompile = shader => {
      if (obj.material === face) {
        // Draw both eyes in face UV space. Only the eyelid uniform changes per frame.
        shader.uniforms.uBlink = blink;
        shader.fragmentShader = 'uniform float uBlink;\n' + shader.fragmentShader.replace(
          '#include <map_fragment>',
          `#include <map_fragment>
          vec2 eye = (vMapUv - vec2(.5, .5234)) * 512.;
          eye.x -= sign(eye.x) * 98.;
          eye.y += uBlink * (13. * pow(abs(eye.x / 46.), 2.) - 4.);
          eye /= vec2(46., mix(64., 7., uBlink));
          float edge = length(eye);
          float aa = max(fwidth(edge), .005);
          vec3 iris = mix(vec3(.034,.004,.062), vec3(.50,.023,.78),
            smoothstep(.08, 1., -eye.y) * (1. - uBlink));
          float glint = length(eye - vec2(.39,.44));
          iris = mix(iris, vec3(1.5), (1. - smoothstep(.23,.29,glint)) * (1. - uBlink));
          diffuseColor.rgb = mix(diffuseColor.rgb, iris, 1. - smoothstep(1.-aa*.5,1.+aa*.5,edge));`
        );
      }
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        reflectedLight.indirectDiffuse += diffuseColor.rgb *
          mix(vec3(.29,.19,.39), vec3(.72,.67,.79), normal.y * .5 + .5);
        ${live ? 'reflectedLight.indirectDiffuse *= .52; reflectedLight.directDiffuse *= .64;' : ''}`
      );
    };
  });
  let nextBlink=0, lastTime=Infinity;
  return {root, head, hand:limbs[1].arm, animate(phase:number,time:number,walk:number, cheer=0) {
    if(time < lastTime) nextBlink=(live ? time+1.6 : 6.5)+Math.random();
    lastTime=time;
    const t=time-nextBlink;
    blink.value=T.MathUtils.smoothstep(t,0,.075)*(1-T.MathUtils.smoothstep(t,.108,.225));
    if(t>.225) nextBlink=time+2.6+Math.random()*3.6;
    const swing=Math.sin(phase)*walk;
    body.position.y=.062*swing*swing+cheer*.085*Math.abs(Math.sin(time*2*Math.PI));
    body.rotation.z=.044*swing+cheer*.085*Math.sin(time*Math.PI);
    head.rotation.x=-.17*cheer;
    head.rotation.y=.13*Math.sin(time*1.38);
    head.rotation.z=.055*Math.cos(time*1.97);
    tail.rotation.y=.58*Math.sin(time*3.4);
    for(const {s,leg,arm} of limbs) {
      arm.rotation.z=s*(.63+cheer*(s>0 ? 1.42+.42*Math.sin(time*2*Math.PI) : .39));
      leg.rotation.x=.48*s*swing;
      leg.position.y=.64+.095*Math.max(0,-s*Math.cos(phase))*walk;
      arm.position.z=cheer*.235;
      arm.rotation.x=-.57*s*swing;
      if(s>0 && cheer>0) arm.rotation.set(-.98*cheer-.57*swing,0,arm.rotation.z,'ZXY');
    }
  }};
}


