import * as T from 'three';

export const PI = Math.PI;
export function joint(parent:T.Object3D,x=0,y=0,z=0) {
  const node=new T.Object3D();
  node.position.set(x,y,z);
  parent.add(node);
  return node;
}

// Batch rigid pieces by shape. Joints stay in a lightweight transform tree
// outside the render scene, so a whole crowd costs only a few draw calls.
export function parts(scene:T.Object3D) {
  const root=new T.Object3D();
  const lit=new T.MeshPhongMaterial({shininess:32,specular:0x342541});
  const neon=new T.MeshBasicMaterial({toneMapped:false});
  const shapes={
    sphere:new T.SphereGeometry(1,20,14),
    ball:new T.SphereGeometry(1,10,8),
    box:new T.BoxGeometry(),
    cone:new T.CylinderGeometry(.55,1,1,20),
    rod:new T.CylinderGeometry(1,1,1,12),
    bulb:new T.SphereGeometry(1,12,8),
    line:new T.BoxGeometry(),
    ring:new T.TorusGeometry(1,.013,6,80),
  };
  type Shape=keyof typeof shapes;
  const groups=new Map<Shape,{node:T.Object3D;color:T.Color}[]>();
  function add(parent:T.Object3D,shape:Shape,color:number,x:number,y:number,z:number,w:number,h:number,d:number) {
    const node=joint(parent,x,y,z);
    node.scale.set(w,h,d);
    if(!groups.has(shape)) groups.set(shape,[]);
    groups.get(shape)!.push({node,color:new T.Color(color)});
    return node;
  }
  function build(dynamic=true) {
    const batches=Array.from(groups,([shape,items])=>{
      const material=['line','bulb','ring'].includes(shape)?neon:lit;
      const mesh=new T.InstancedMesh(shapes[shape],material,items.length);
      mesh.frustumCulled=false;
      if(dynamic) mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      items.forEach(({color},i)=>mesh.setColorAt(i,color));
      scene.add(mesh);
      return {mesh,items};
    });
    function sync() {
      root.updateMatrixWorld();
      for(const {mesh,items} of batches) {
        for(let i=0;i<items.length;i++) mesh.setMatrixAt(i,items[i].node.matrixWorld);
        mesh.instanceMatrix.needsUpdate=true;
      }
    }
    sync();
    return sync;
  }
  return {root,add,build};
}
export type Parts=ReturnType<typeof parts>;
