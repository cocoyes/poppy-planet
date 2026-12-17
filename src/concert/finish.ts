import * as T from 'three';

// Reuse the mip chain for a wide halo and soft edge filter. One full-screen
// pass, no extra scene draws or floating point framebuffer requirement.
export function finishPass(renderer:T.WebGLRenderer) {
  const target=new T.WebGLRenderTarget(1,1,{
    minFilter:T.LinearMipmapLinearFilter,generateMipmaps:true,
  });
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const size=new T.Vector2();
  const mat=new T.ShaderMaterial({
    depthTest:false,depthWrite:false,toneMapped:false,
    uniforms:{image:{value:target.texture},size:{value:size}},
    vertexShader:`varying vec2 coords;
      void main(){coords=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`varying vec2 coords;
      uniform sampler2D image;
      uniform vec2 size;
      void main(){
        vec2 px=.65/size;
        vec3 color=texture2D(image,coords).rgb;
        vec3 crossAvg=(texture2D(image,coords+vec2(px.x,0.)).rgb+
          texture2D(image,coords-vec2(px.x,0.)).rgb+
          texture2D(image,coords+vec2(0.,px.y)).rgb+
          texture2D(image,coords-vec2(0.,px.y)).rgb)*.25;
        color=mix(color,crossAvg,.47);
        vec3 blur=textureLod(image,coords,2.6).rgb*.36+textureLod(image,coords,4.3).rgb*.4+
          textureLod(image,coords,5.8).rgb*.24;
        vec3 haze=blur*vec3(.64,.44,.74);
        color=color*.82+haze*sqrt(blur)+vec3(.009,.003,.017);
        color*=1.08-.44*dot(coords-.5,coords-.5);
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`
  });
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),mat);
  scene.add(quad);
  return {
    draw(world:T.Scene,view:T.Camera){
      renderer.getDrawingBufferSize(size);
      target.setSize(size.x,size.y);
      renderer.setRenderTarget(target);
      renderer.render(world,view);
      renderer.setRenderTarget(null);
      renderer.render(scene,camera);
    },
    dispose(){
      target.dispose();
      quad.geometry.dispose();
      mat.dispose();
    }
  };
}
