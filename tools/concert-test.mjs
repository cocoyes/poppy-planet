import assert from 'node:assert/strict';
import { existsSync, mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const server=await createServer({server:{host:'127.0.0.1',hmr:false,watch:null}});
let browser;
try {
  await server.listen();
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
        if(p) window.walkX=p.position.x;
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
  await page.waitForFunction(()=>window.walkX<0);
  await page.waitForTimeout(840);
  await capture('concert');
  await page.mouse.click(913,552);
  await page.waitForFunction(()=>window.walkX>1);
  await page.setViewportSize({width:390,height:844});
  await page.waitForTimeout(1500);
  await capture('concert-mobile');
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
  await leave.waitFor({state:'visible'});
  const samples=[];
  for(let i=0;i<5;i++){
    if(i) await enter.click();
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
