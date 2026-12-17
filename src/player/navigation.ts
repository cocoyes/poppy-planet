import { Vector3 as V } from 'three';
import { heightAt, R, slopeAt } from '../core/terrain';

type Obstacle = { pos: V; radius: number };
const clearance = .64;
const cell = (x: number) => Math.floor(x / 5);
const key = (x: number, y: number, z: number) => (x * 256 + y) * 256 + z;
const sample = new V(), ground = new V();

export class WalkMap {
  private buckets = new Map<number, Obstacle[]>();

  constructor(obstacles: Obstacle[]) {
    for (const o of obstacles) {
      const { x, y, z } = o.pos;
      const r = o.radius + 2.1; // includes spawn clearance
      for (let i = cell(x-r); i <= cell(x+r); i++)
        for (let j = cell(y-r); j <= cell(y+r); j++)
          for (let k = cell(z-r); k <= cell(z+r); k++) {
            const id = key(i,j,k);
            if (!this.buckets.has(id)) this.buckets.set(id, []);
            this.buckets.get(id)!.push(o);
          }
    }
  }

  // All callers supply unit directions, including intermediate points on each arc.
  clear(d: V, margin = clearance) {
    const h = heightAt(d);
    if (h < .31 || slopeAt(d) > .135) return false;
    ground.copy(d).multiplyScalar(R+h);
    const list = this.buckets.get(key(cell(ground.x), cell(ground.y), cell(ground.z)));
    return !list?.some(o => ground.distanceToSquared(o.pos) <= (o.radius + margin) ** 2);
  }

  private segment(a: V, b: V, spacing: number) {
    if (a.dot(b) < .8) return false; // longer trips go through the graph
    const steps = Math.ceil(a.angleTo(b) * R / spacing);
    for (let i = 1; i <= steps; i++)
      if (!this.clear(sample.lerpVectors(a,b,i/steps).normalize())) return false;
    return true;
  }

  // Bidirectional weighted A*. Expanding both ends lets an isolated island
  // exhaust its own frontier without searching the entire mainland.
  *route(start: V, end: V, spacing = .24): Generator<void, V[] | null> {
    if (!this.clear(start) || !this.clear(end)) return null;
    if (this.segment(start,end,spacing)) return [end];
    const fronts = [new Frontier(start,end), new Frontier(end,start)];
    for (let i = 0; i < 12000; i++) {
      yield; // caller budgets work per animation frame
      const side = i % 2;
      const front = fronts[side], other = fronts[1-side];
      const node = front.pop();
      if (!node) return null;
      const { x,y,z } = node.grid;
      for (let a=x-1; a<=x+1; a++)
        for (let b=y-1; b<=y+1; b++)
          for (let c=z-1; c<=z+1; c++) {
            // A cube shell projected onto the sphere shares vertices at
            // seams and corners, with no special cases at either pole.
            if (Math.max(Math.abs(a),Math.abs(b),Math.abs(c)) !== N) continue;
            const id = key(a,b,c);
            const prev = front.best.get(id);
            if (prev?.closed) continue;
            const grid = new V(a,b,c), p = grid.clone().normalize();
            const cost = node.cost + node.p.distanceTo(p);
            if ((prev && prev.cost <= cost) || !this.segment(node.p,p,spacing)) continue;
            const next = front.add(grid,p,cost,node);
            front.best.set(id,next);
            const match = other.best.get(id);
            if (!match) continue;
            const left = trace(side ? match : next);
            const path = left.reverse().concat(trace(side ? next : match).slice(1));
            // Skip redundant turns only across verified walkable ground.
            const result: V[] = [];
            for (let j=0; j<path.length-1;) {
              yield;
              let k=j+1;
              while (k+1<path.length && k-j<8 && this.segment(path[j],path[k+1],spacing)) k++;
              result.push(path[k]);
              j=k;
            }
            return result;
          }
    }
    return null;
  }
}

const N = 60;
type Step = { grid: V; p: V; cost: number; score: number; parent?: Step; closed?: boolean };
function trace(node: Step) {
  const path = [node.p];
  while (node.parent) {
    node = node.parent;
    path.push(node.p);
  }
  return path;
}

class Frontier {
  readonly best = new Map<number, Step>();
  private heap: Step[] = [];

  constructor(start: V, private goal: V) {
    const scale = N / Math.max(Math.abs(start.x),Math.abs(start.y),Math.abs(start.z));
    this.add(start.clone().multiplyScalar(scale).round(),start,0);
  }

  add(grid: V, p: V, cost: number, parent?: Step) {
    const node = { grid,p,cost,parent,score: cost + 1.3 * p.angleTo(this.goal) };
    const heap = this.heap;
    let i = heap.length;
    while (i && heap[(i-1)>>1].score > node.score) {
      heap[i] = heap[(i-1)>>1];
      i = (i-1)>>1;
    }
    heap[i] = node;
    return node;
  }

  pop(): Step | undefined {
    const heap = this.heap;
    while (heap.length) {
      const node = heap[0], tail = heap.pop()!;
      if (heap.length) {
        let i = 0;
        while (2*i+1 < heap.length) {
          let j = 2*i+1;
          if (j+1 < heap.length && heap[j+1].score < heap[j].score) j++;
          if (heap[j].score >= tail.score) break;
          heap[i] = heap[j];
          i = j;
        }
        heap[i] = tail;
      }
      const {x,y,z} = node.grid;
      if (node.parent && this.best.get(key(x,y,z)) !== node) continue;
      node.closed = true;
      return node;
    }
  }
}
