const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const dir=path.join(__dirname,'..','public');
const get=f=>fs.readFileSync(path.join(dir,f),'utf8');

test('sprite grids and aligned scenes use the expected dimensions',()=>{
  for (const [name,w,h] of [
    ['day',2304,256],['night',2304,256],['vik',256,320],
    ['enemies',256,576],['items',256,192],['icon',192,192]
  ]){
    const file=fs.readFileSync(path.join(dir,'assets',name+'.png'));
    assert.equal(file.readUInt32BE(16),w);
    assert.equal(file.readUInt32BE(20),h);
  }
});

test('Telegram lifecycle, mobile input, menu, automatic pause and restart',async()=>{
  const calls=[],handlers={},elements={};
  const noop=()=>{};
  const graphics=new Proxy({createLinearGradient:()=>({addColorStop:noop})},{get:(o,k)=>o[k]||noop});
  for (const [,id] of get('index.html').matchAll(/id="([^"]+)"/g)){
    elements[id]={getContext:()=>graphics,setAttribute:noop,addEventListener:noop,
      classList:{add:noop,remove:noop},parentElement:{addEventListener:noop}};
  }
  const document={getElementById:id=>elements[id],addEventListener:noop,body:{clientHeight:790},
    documentElement:{style:{setProperty:noop}}};
  const webApp={platform:'ios',isVersionAtLeast:()=>true,ready:()=>calls.push('ready'),
    expand:()=>calls.push('expand'),disableVerticalSwipes:()=>calls.push('swipes'),
    onEvent:(n,f)=>handlers[n]=f,BackButton:{onClick:fn=>handlers.back=fn,show:noop,hide:noop},
    HapticFeedback:{impactOccurred:s=>calls.push(s)}};
  let frame;
  const app=vm.createContext({window:{Telegram:{WebApp:webApp},innerWidth:390,innerHeight:790,
      addEventListener:(k,f)=>handlers[k]=f},document,console,Image:class{decode(){return Promise.resolve()}},
      requestAnimationFrame:cb=>frame=cb});
  vm.runInContext(get('engine.js'),app);
  vm.runInContext(get('game.js'),app);
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(calls,['ready','expand','swipes']);
  assert.equal(elements.scene.width,320);
  elements.play.onclick();
  elements.jump.onpointerdown({pointerId:1,preventDefault:noop});
  frame(10);frame(75);
  assert(calls.includes('light'));
  handlers.deactivated();
  assert.equal(elements.heading.textContent,'Paused');
  elements.action.onclick();
  handlers.back();
  assert.equal(elements.heading.textContent,'Paused');
  handlers.back();
  assert.equal(elements.title.hidden,false);
  elements.play.onclick();
  for(let t=100;t<18000;t+=50)frame(t);
  assert.equal(elements.heading.textContent,'Game over');
  elements.action.onclick();
  assert.equal(elements.coins.textContent,'0');
  assert.equal(elements.distance.textContent,'0 m');
  assert.equal(elements.cover.hidden,true);
});
