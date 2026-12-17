import { Plane, Raycaster, Vector2, Vector3, type Camera } from 'three';

// Seat footprints drive both placement and navigation. Leave cross aisles
// between blocks and continuous routes around the outer walls.
type Rect = [number,number,number,number]; // left, right, front, back
export const seats: Rect[] = [];
for(const side of [-1,1]) {
  for(const [front,back,inner] of [[4.24,8.34,3.24],[10.56,15.8,1.67]]) {
    for(const [a,b] of [[inner,6.34],[8.5,11.56]]) {
      seats.push(side<0?[-b,-a,front,back]:[a,b,front,back]);
    }
  }
}

const bounds:Rect=[-13.2,13.2,1.6,17.65];
const blocked:Rect[]=[
  [-8.6,8.6,-6,2.99],[-1.88,1.88,2,8.89],
  ...seats.map(([l,r,f,b]):Rect=>[l-.47,r+.47,f-.47,b+.47]),
];
const floor=new Plane(new Vector3(0,1,0),0);
const contains=([l,r,f,b]:Rect,x:number,z:number)=>x>l && x<r && z>f && z<b;
const allowed=(p:Vector3)=>!blocked.some(rect=>contains(rect,p.x,p.z));

function clear(a:Vector3,b:Vector3) {
  // Open rectangles allow a route to follow a boundary exactly.
  for(const [l,r,f,k] of blocked) {
    if(Math.max(a.x,b.x)<=l || Math.min(a.x,b.x)>=r ||
       Math.max(a.z,b.z)<=f || Math.min(a.z,b.z)>=k) continue;
    const x0=(l-a.x)/(b.x-a.x),x1=(r-a.x)/(b.x-a.x);
    const z0=(f-a.z)/(b.z-a.z),z1=(k-a.z)/(b.z-a.z);
    if(Math.max(0,Math.min(x0,x1),Math.min(z0,z1)) <
       Math.min(1,Math.max(x0,x1),Math.max(z0,z1))) return false;
  }
  return true;
}

const corners=blocked.flatMap(([l,r,f,b])=>[l,r].flatMap(x=>[f,b].map(z=>new Vector3(x,0,z))))
  .filter(p=>contains(bounds,p.x,p.z)&&allowed(p));

export function route(start:Vector3,goal:Vector3) {
  const [l,r,f,b]=bounds;
  const clamp=(x:number,z:number)=>new Vector3(Math.max(l,Math.min(r,x)),0,Math.max(f,Math.min(b,z)));
  // Tap a seat or the stage to select the closest accessible aisle.
  const p=clamp(goal.x,goal.z);
  const candidates=[p,...corners];
  for(const [x0,x1,z0,z1] of blocked)
    candidates.push(clamp(x0,p.z),clamp(x1,p.z),clamp(p.x,z0),clamp(p.x,z1));
  const end=candidates.filter(allowed).sort((a,b)=>a.distanceToSquared(p)-b.distanceToSquared(p))[0];
  if(clear(start,end)) return [end];
  // Dijkstra on the visibility graph, fewer than 40 vertices per click.
  const nodes=[start,end,...corners],cost=nodes.map(()=>Infinity),prev:number[]=[];
  const remaining=new Set(nodes.keys());
  cost[0]=0;
  while(remaining.size) {
    let i=-1;
    for(const j of remaining) if(i<0 || cost[j]<cost[i]) i=j;
    if(!Number.isFinite(cost[i])) break;
    if(i===1) {
      const path:Vector3[]=[];
      for(let k=1;k!==0;k=prev[k]) path.unshift(nodes[k]);
      return path;
    }
    remaining.delete(i);
    for(const j of remaining) {
      const d=cost[i]+nodes[i].distanceTo(nodes[j]);
      if(d<cost[j] && clear(nodes[i],nodes[j])) {
        cost[j]=d;
        prev[j]=i;
      }
    }
  }
  return [];
}

export function walkTo(camera:Camera,start:Vector3,x:number,y:number) {
  const ray=new Raycaster();
  ray.setFromCamera(new Vector2(x,y),camera);
  const hit=ray.ray.intersectPlane(floor,new Vector3());
  return hit ? route(start,hit) : [];
}
