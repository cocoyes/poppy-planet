import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector3 } from 'three';
import { createServer } from 'vite';

const server = await createServer({ server: { middlewareMode: true, hmr: false, watch: null } });
try {
  const { WalkMap } = await server.ssrLoadModule('/src/player/navigation.ts');
  const { WalkCamera } = await server.ssrLoadModule('/src/player/walkCamera.ts');
  const { pickSurface } = await server.ssrLoadModule('/src/player/destination.ts');
  const { LANDMARKS, R, offsetDir, surfacePoint, heightAt } = await server.ssrLoadModule('/src/core/terrain.ts');
  const { village, spawn } = LANDMARKS;
  const dir = (x,y,z) => new Vector3(x,y,z).normalize();

  function route(map, start, end) {
    const search = map.route(start,end);
    let step;
    do { step = search.next(); } while (!step.done);
    if (step.value) {
      let prev = start;
      for (const p of step.value) {
        const n = Math.ceil(prev.angleTo(p)*R/.04);
        for (let i=0; i<=n; i++) {
          assert.ok(map.clear(prev.clone().lerp(p,i/n).normalize()), 'route crossed blocked terrain');
        }
        prev = p;
      }
      assert.ok(prev.distanceTo(end)<1e-8);
    }
    return step.value;
  }

  const map = new WalkMap([]);
  assert.equal(route(map,spawn,village).length,1);
  const blocked = new WalkMap([{pos:surfacePoint(village),radius:2}]);
  assert.equal(route(blocked,spawn,village),null);
  assert.ok(route(blocked,offsetDir(village,-6,0),offsetDir(village,6,0)).length>1);

  // A bay in the western hills. The direct arc goes below sea level.
  const west = dir(-10,-5,8), east = dir(-2,-4,8);
  const sea = west.clone().lerp(east,.5).normalize();
  assert.ok(heightAt(sea)<0);
  assert.equal(route(map,west,sea),null);
  assert.ok(route(map,west,east).length>1);
  const island = dir(.2,-.25,-1);
  assert.ok(map.clear(island));
  assert.equal(route(map,village,island),null);

  const cam = new PerspectiveCamera(55,375/790,.15,3000);
  const planet = {setAttribute() {}}, locate = {setAttribute() {}};
  const rig = new WalkCamera(cam,planet,locate);
  const forward = new Vector3(1,0,0), position = surfacePoint(village);
  const tick = () => rig.update(.05,7,village,forward,position,[]);
  const settle = () => { for (let i=0; i<80; i++) tick(); };
  rig.reset(forward);
  tick();
  let radius = cam.position.length();
  for (let i=0; i<10; i++) {
    rig.scroll(.1);
    tick();
    assert.ok(cam.position.length()>radius);
    radius = cam.position.length();
  }
  settle();
  assert.ok(cam.position.length()>300);
  assert.ok(pickSurface(cam,0,0).distanceTo(village)<.001);
  assert.equal(pickSurface(cam,1,1),null);
  for (const [dx,dy] of [[Math.PI,0],[0,Math.PI]]) {
    rig.drag(dx,dy);
    tick();
    assert.ok(cam.position.clone().normalize().dot(village)<-.999);
    rig.drag(dx,dy);
    tick();
    assert.ok(cam.position.clone().normalize().dot(village)>.999);
  }
  rig.drag(Math.PI,0);
  locate.onclick();
  settle();
  assert.ok(cam.position.distanceTo(position)<9);
  console.log('Walk navigation, surface picking and camera checks passed.');
} finally {
  await server.close();
}
