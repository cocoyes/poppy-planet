import assert from 'node:assert/strict';
import { existsSync, mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { Vector3 } from 'three';

const server=await createServer({server:{host:'127.0.0.1',hmr:false,watch:null}});
let browser;
try {
  await server.listen();
  const { Pose }=await server.ssrLoadModule('/src/concert/choreography.ts');
  for(const spacing of [2.22,3.28]) {
    const poses=[0,1,2].map(i=>new Pose(i));
    const previous=poses.map(()=>new Vector3());
    for(let frame=0;frame<=48*30;frame++) {
      const beat=frame/30;
      for(const [i,pose] of poses.entries()) {
        pose.update(beat,spacing);
        const {x,z}=pose.position;
        const front=Math.abs(x)<1.12?7.18:2.53-.31*Math.max(0,Math.abs(x)-1.4);
        assert.ok(z<front-.26 && z>-2,'performer left the stage');
        if(frame) assert.ok(previous[i].distanceTo(pose.position)<.11,'position discontinuity');
        previous[i].copy(pose.position);
        for(let j=0;j<i;j++)
          assert.ok(pose.position.distanceTo(poses[j].position)>1.42,'performers too close');
      }
      if(beat===14) assert.ok(poses[1].position.z>5.9 && poses[1].wave===1);
      if(beat===18) assert.equal(poses[1].singAlong,1);
      if(beat===30) assert.equal(poses[0].solo,1);
      if(beat===35.5) assert.ok(poses[2].kick>.95);
    }
  }
  const { route, seats }=await server.ssrLoadModule('/src/concert/aisles.ts');
  // Complete a circuit through the front, side and rear aisles. Check each
  // step against real seat footprints and the thrust stage.
  const pos=new Vector3(-3.72,0,9.32);
  for(const [x,z] of [[-2.4,3.35],[-12.6,3],[-12.6,17],[12.6,17],[12.6,3],[2.4,3.35],[-3.72,9.32]]) {
    const dest=new Vector3(x,0,z);
    for(const node of route(pos,dest)) {
      const n=Math.ceil(pos.distanceTo(node)/.05);
      for(let i=1;i<=n;i++){
        const p=pos.clone().lerp(node,i/n);
        assert.ok(!seats.some(([l,r,f,b])=>p.x>l && p.x<r && p.z>f && p.z<b));
        assert.ok(Math.abs(p.x)>=1.4 || p.z>=8.65);
      }
      pos.copy(node);
    }
    assert.ok(pos.distanceTo(dest)<1e-5);
  }
  browser=await chromium.launch({
    channel:existsSync(chromium.executablePath())?'chromium':'chrome',
    args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist'],
  });
  const desktop={width:1200,height:680};
  const page=await browser.newPage({viewport:desktop,hasTouch:true});
  const errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('console',m=>{if(m.type()==='error') errors.push(m.text());});
  await page.goto(server.resolvedUrls.local[0]);
  await page.evaluate(async()=>{
    await __tp.ready;
    const c=__tp.ctx;
    // Observe positions without retaining any objects from the interior.
    const draw=c.renderer.render.bind(c.renderer);
    c.renderer.render=(scene,cam)=>{
      if(scene!==c.scene && scene.isScene) {
        const p=scene.getObjectByName('Poppy');
        if(p) {
          const point=p.position.clone().set(12.3,0,17).project(cam);
          window.view={x:p.position.x,z:p.position.z,y:cam.position.y,
            heading:cam.rotation.y,goal:[(point.x+1)*innerWidth/2,(1-point.y)*innerHeight/2]};
        }
      }
      draw(scene,cam);
    };
  });
  const frame=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true)))));
  const capture=async name=>{
    if(!process.argv.includes('--shots')) return;
    mkdirSync('shots',{recursive:true});
    await page.screenshot({path:'shots/'+name+'.png'});
  };
  const enter=page.locator('#concert'), leave=page.locator('#exit-show');
  await frame();
  await enter.tap();
  await page.waitForFunction(()=>window.view?.x<0);
  await page.waitForTimeout(840);
  await capture('concert');
  await page.setViewportSize({width:390,height:844});
  await frame();
  await capture('concert-mobile');
  await page.mouse.move(65,390);
  await page.mouse.down();
  await page.mouse.move(243,390,{steps:6});
  await page.mouse.up();
  await page.waitForFunction(()=>Math.abs(window.view.heading)>1.8);
  await capture('concert-side');
  await page.mouse.wheel(0,350);
  await page.waitForFunction(()=>window.view.y>10);
  await page.locator('#show-map').tap();
  await page.waitForFunction(()=>window.view.y>56);
  await page.waitForTimeout(650);
  await capture('concert-map');
  await page.touchscreen.tap(...await page.evaluate(()=>window.view.goal));
  await page.waitForFunction(()=>window.view.x>12 && window.view.z>16.8);
  await page.locator('#show-map').tap();
  await page.waitForFunction(()=>window.view.y<5);
  await page.waitForTimeout(500);
  await capture('concert-rear');
  await page.locator('#show-music').tap();
  assert.equal(await page.locator('#show-music').getAttribute('aria-pressed'),'true');
  await leave.tap();
  await page.setViewportSize(desktop);
  await frame();
  await page.locator('#pause').click();
  await frame();
  await capture('venue');
  const [x,y,distance]=await page.evaluate(()=>{
    const c=__tp.ctx, hall=c.scene.getObjectByName('Poptix');
    const p=hall.position.clone().set(0,2.02,2).applyMatrix4(hall.userData.frame).project(c.camera);
    const local=c.systems.player.position.clone().applyMatrix4(hall.userData.frame.clone().invert());
    return [(p.x+1)*innerWidth/2,(1-p.y)*innerHeight/2,local.z];
  });
  assert.ok(distance>3 && distance<6,'Poppy should exit at the door');
  await page.mouse.click(x,y);
  await page.locator('#show-map').waitFor({state:'visible'});
  const samples=[];
  for(let i=0;i<5;i++){
    if(i) await enter.click();
    await page.locator('#show-loading').waitFor({state:'hidden'});
    await frame();
    await leave.click();
    await frame();
    samples.push(await page.evaluate(()=>{
      const {textures,geometries,programs}=__tp.info();
      return {textures,geometries,programs};
    }));
  }
  console.table(samples);
  assert.deepEqual(samples.at(-1),samples.at(-2),'resources still growing after warmup');
  assert.deepEqual(errors,[]);
  assert.deepEqual(await page.evaluate(()=>__tp.errors),[]);
  console.log('Concert entry, walking, mobile controls, exit and resource checks passed.');
} finally {
  await browser?.close();
  await server.close();
}
