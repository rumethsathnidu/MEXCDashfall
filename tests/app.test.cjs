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
    ['enemies',256,576],['items',256,192],['boosts',128,128],['strikes',192,192],['icon',192,192]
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
  const music=Object.assign(elements.music,{
    paused:true,plays:0,
    play(){this.paused=false;this.plays++;return Promise.resolve()},
    pause(){this.paused=true}
  });
  const document={title:get('index.html').match(/<title>([^<]+)<\/title>/)[1],
    getElementById:id=>elements[id],addEventListener:noop,body:{clientHeight:790},
    documentElement:{style:{setProperty:noop}}};
  const webApp={platform:'ios',isVersionAtLeast:()=>true,ready:()=>calls.push('ready'),
    expand:()=>calls.push('expand'),disableVerticalSwipes:()=>calls.push('swipes'),
    onEvent:(n,f)=>handlers[n]=f,BackButton:{onClick:fn=>handlers.back=fn,show:noop,hide:noop},
    HapticFeedback:{impactOccurred:s=>calls.push(s)}};
  elements.scene.parentElement=elements.stage;
  Object.assign(elements.stage,{clientWidth:390,clientHeight:605});
  let frame,context,resumes=0,samples=0,notes=0;
  const gains=[],prefs=new Map([['vik.musicVolume','36']]);
  const localStorage={getItem:key=>prefs.get(key)??null,setItem:(key,value)=>prefs.set(key,value)};
  Object.assign(elements.volumePanel,{
    showModal(){this.open=true},
    close(){this.open=false;this.onclose()}
  });
  class AudioContext {
    constructor(){context=this;this.state='suspended';this.currentTime=0}
    resume(){resumes++;this.state='running';return Promise.resolve()}
    createBufferSource(){return {connect:noop,start:()=>samples++}}
    createBuffer(){}
    createOscillator(){return {frequency:graphics,connect:v=>v,start:()=>notes++,stop:noop}}
    createMediaElementSource(media){assert.equal(media,music);return {connect:noop}}
    createGain(){
      const gain={value:1,setValueAtTime:noop,exponentialRampToValueAtTime:noop};
      gains.push(gain);
      return {gain,connect:noop};
    }
  }
  const app=vm.createContext({localStorage,window:{AudioContext,matchMedia(){return {matches:this.innerWidth<=700 && this.innerHeight>=this.innerWidth}},Telegram:{WebApp:webApp},innerWidth:390,innerHeight:790,
      addEventListener:(k,f)=>handlers[k]=f},document,console,Image:class{decode(){return Promise.resolve()}},
      requestAnimationFrame:cb=>frame=cb});
  vm.runInContext(get('engine.js'),app);
  vm.runInContext(get('game.js'),app);
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(calls,['ready','expand','swipes']);
  assert.equal(elements.scene.width,320);
  assert.equal(document.title,'MEXC Dashfall');
  assert.equal(elements.logo.height,98);
  assert.equal(elements.scene.height,496);
  elements.stage.clientHeight=330;
  handlers.viewportChanged();
  assert.equal(elements.scene.height,271);
  elements.stage.clientHeight=605;
  app.window.innerWidth=1100;
  handlers.resize();
  assert.equal(elements.logo.height,48);
  app.window.innerWidth=390;
  handlers.resize();
  elements.pause.onclick();elements.guide.onclick();
  assert.equal(elements.credit.hidden,true);
  for(let i=0;i<9;i++){
    assert(elements.foeName.textContent.includes((i+1)+'/9'));
    for(let t=0;t<3200;t+=50)frame(i*3300+t+1);
    elements.nextFoe.onclick();
  }
  assert.equal(music.plays,0);
  elements.home.onclick();elements.play.onclick();
  assert.equal(music.paused,false);
  assert.deepEqual([resumes,samples,notes],[1,1,2]);
  context.state='interrupted';
  handlers.touchend();
  assert.equal(resumes,2);
  assert.equal(music.plays,1);
  elements.sound.onclick();
  assert.equal(music.paused,true);
  context.state='suspended';
  handlers.touchend();
  assert.equal(resumes,2);
  elements.sound.onclick();
  assert.deepEqual([resumes,samples,notes],[3,3,3]);
  assert.equal(music.paused,false);
  elements.jump.onpointerdown({pointerId:1,preventDefault:noop});
  frame(10);frame(75);
  assert(calls.includes('light'));
  elements.jump.onpointerdown({pointerId:2,preventDefault:noop});
  frame(140);
  assert.equal(calls.filter(c=>c==='light').length,2);
  handlers.deactivated();
  assert.equal(music.paused,true);
  assert.equal(elements.heading.textContent,'Paused');
  assert.equal(elements.credit.hidden,true);
  elements.action.onclick();
  assert.equal(music.paused,false);
  handlers.back();
  assert.equal(elements.heading.textContent,'Paused');
  handlers.back();
  assert.equal(elements.title.hidden,false);
  elements.play.onclick();
  for(let t=100;t<18000;t+=50)frame(t);
  assert.equal(elements.heading.textContent,'Game over');
  assert.equal(elements.credit.hidden,false);
  const href=get('index.html').match(/id="creator" href="([^"]+)"/)[1];
  assert.equal(href,'https://x.com/MaximusMEXC');
  let opened,prevented=false;
  webApp.openLink=url=>opened=url;
  handlers.keydown({code:'Enter',target:elements.creator});
  elements.creator.onclick({currentTarget:{href},preventDefault:()=>prevented=true});
  assert.equal(opened,href);
  assert(prevented);
  assert.equal(elements.credit.hidden,false);
  assert.equal(music.paused,true);
  elements.action.onclick();
  assert.equal(elements.credit.hidden,true);
  assert.equal(elements.coins.textContent,'0');
  assert.equal(elements.distance.textContent,'0 m');
  assert.equal(elements.cover.hidden,true);

  const [effects,track]=gains;
  assert.equal(track.value,.36);
  assert.equal(effects.value,1);
  elements.mixer.onclick();
  assert.equal(elements.heading.textContent,'Paused');
  assert.equal(music.paused,true);
  handlers.keydown({code:'Space'});
  assert.equal(elements.heading.textContent,'Paused');
  elements.musicLevel.value='55';
  elements.musicLevel.oninput();
  assert.equal(music.paused,false);
  assert.equal(track.value,.55);
  assert.equal(elements.musicPercent.textContent,'55%');
  assert.equal(effects.value,1);
  elements.sfxLevel.value='0';
  elements.sfxLevel.oninput();
  const before=notes;
  elements.sfxLevel.onchange();
  assert.equal(notes,before);
  assert.equal(effects.value,0);
  assert.equal(music.paused,false);
  elements.sfxLevel.value='42';
  elements.sfxLevel.oninput();
  elements.sfxLevel.onchange();
  assert.equal(notes,before+1);
  elements.muteAll.onclick();
  assert.equal(music.paused,true);
  assert.equal(effects.value,0);
  elements.muteAll.onclick();
  assert.equal(effects.value,.42);
  assert.equal(track.value,.55);
  assert.equal(prefs.get('vik.sfxVolume'),'42');
  assert.equal(prefs.get('vik.musicVolume'),'55');
  handlers.back();
  assert.equal(elements.volumePanel.open,false);
  assert.equal(music.paused,true);
  assert.equal(elements.heading.textContent,'Paused');
  elements.action.onclick();
  assert.equal(music.paused,false);
});
