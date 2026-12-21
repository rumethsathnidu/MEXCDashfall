'use strict';
(() => {
const $ = id => document.getElementById(id);
const screen = $('scene'), ctx = screen.getContext('2d', {alpha:false});
const run = new Run(), names = ['SRI LANKA','PAKISTAN','BANGLADESH'];
const images = {};
const period = 2304;
const STEP = 1/120;
let skyTint,skyShade,groundFade,skyOffset,skyLight,skyPad;
let mode = 'loading', last = 0, residue = 0, age = 0, heroX = 0, ground = 0;
let particles = [], shake = 0, flash = 0, routeIndex = 0, lastLife = -1;
let best = 0, audio, sound = true, punching = new Set();
const telegram = window.Telegram?.WebApp;
const ranks = window.dashRanks;
const isMini = telegram && telegram.platform && telegram.platform !== 'unknown';
try {
  best = Math.max(0, Number(localStorage.getItem('vik.best')) || 0);
  sound = localStorage.getItem('vik.audio') !== 'off';
} catch {}
function save(key,value) { try {localStorage.setItem('vik.'+key,String(value))}catch{} }
function tg(method, ...args) {
  if (!isMini) return;
  try { telegram[method]?.(...args); } catch {}
}
function haptic(style) {
  if (!isMini) return;
  try { if (telegram.isVersionAtLeast('6.1')) telegram.HapticFeedback.impactOccurred(style); } catch {}
}
const music=$('music');
const panel=$('volumePanel');
let musicGain,sfxGain,preview=false;
const levels={music:24,sfx:100};
function applyLevels(){
  if(sfxGain)sfxGain.gain.value=sound?levels.sfx/100:0;
  if(musicGain)musicGain.gain.value=levels.music/100;
  else music.volume=levels.music/100;
}
for(const channel of Object.keys(levels)){
  const slider=$(channel+'Level');
  const key=channel+'Volume';
  try{
    const saved=localStorage.getItem('vik.'+key);
    if(saved!==null && Number.isInteger(+saved) && +saved>=0 && +saved<=100)levels[channel]=+saved;
  }catch{}
  slider.value=String(levels[channel]);
  function display(){
    $(channel+'Percent').textContent=slider.value+'%';
    slider.setAttribute('aria-valuetext',slider.value+' percent');
  }
  display();
  slider.oninput=()=>{
    levels[channel]=Number(slider.value);
    save(key,slider.value);
    display();
    unlock();
    applyLevels();
    if(channel==='music'){
      preview=panel.open && sound;
      syncMusic();
    }
  };
}
$('sfxLevel').onchange=()=>note(659,880,.15);
applyLevels();
function syncMusic(){
  if(!sound || !levels.music || (mode!=='running' && !preview) || document.hidden){
    music.pause();
  }else if(music.paused){
    // A touchend can retry playback if WebKit blocked the initial pointerdown.
    music.play().catch(()=>{});
  }
}
function unlock() {
  if (!sound) return;
  try {
    if (audio?.state==='running') return;
    if (!audio || audio.state==='closed') {
      const session=window.navigator?.audioSession;
      try { if(session) session.type='playback'; } catch {}
      audio=new (window.AudioContext || window.webkitAudioContext)();
      sfxGain=audio.createGain();
      sfxGain.connect(audio.destination);
      // A separate gain node also works on phones with fixed media volume.
      if(audio.createMediaElementSource && !musicGain){
        const source=audio.createMediaElementSource(music);
        musicGain=audio.createGain();
        source.connect(musicGain);
        musicGain.connect(audio.destination);
        music.volume=1;
      }
      applyLevels();
    }
    if (audio.state!=='running') audio.resume().catch(()=>{});
    // Start a silent sample inside the gesture, before the next animation frame.
    const sample=audio.createBufferSource();
    sample.buffer=audio.createBuffer(1,1,audio.sampleRate);
    sample.connect(audio.destination);
    sample.start();
  } catch {}
}
function note(from,to,dur,wave='square',delay=0,gain=.035) {
  if (!sound || !levels.sfx || !audio || audio.state==='closed') return;
  const osc=audio.createOscillator(),vol=audio.createGain(),t=audio.currentTime+delay;
  osc.type=wave;
  osc.frequency.setValueAtTime(from,t);
  osc.frequency.exponentialRampToValueAtTime(to,t+dur);
  vol.gain.setValueAtTime(gain,t);
  vol.gain.exponentialRampToValueAtTime(.0001,t+dur);
  osc.connect(vol).connect(sfxGain);
  osc.start(t);osc.stop(t+dur+.005);
}
function soundButton(){
  $('muteAll').textContent=sound?'Mute all':'Unmute all';
  $('waves').setAttribute('d',sound?'M15 8q4 4 0 8M18 5q7 7 0 14':'M15 9l7 7m0-7-7 7');
  $('sound').setAttribute('aria-pressed',String(sound));
  $('sound').setAttribute('aria-label', sound?'Mute sound':'Enable sound');
}
function resize() {
  const portrait = window.matchMedia('(max-width:700px) and (orientation:portrait)').matches;
  const stage = screen.parentElement;
  if (portrait && (!stage.clientWidth || !stage.clientHeight)) return;
  const width=portrait ? 320 : 576;
  const height=portrait ? Math.round(320*stage.clientHeight/stage.clientWidth) : 256;
  if(ground && screen.width===width && screen.height===height)return;
  screen.width=width;
  screen.height=height;
  skyPad=undefined;
  ground = 232 + Math.round((screen.height-256)*.78);
  heroX = Math.round(screen.width * (portrait ? .23 : .205));
  ctx.imageSmoothingEnabled=false;
  logo(portrait && screen.height>=335);
  if (mode!=='loading') render();
}
function drawTile(g,src,column,row,x,y,size) {
  g.imageSmoothingEnabled=false;
  g.drawImage(images[src],column*64,row*64,64,64,Math.round(x),Math.round(y),size,size);
}
const boosts=['heart','barrier','magnet','blaze'];
const palette=['#499dff','#49fff5','#ffc047','#ff7632'];
function boostIcon(type,x,y,size){
  const i=boosts.indexOf(type);
  drawTile(ctx,'boosts',i%2,Math.floor(i/2),x-size/2,y-size/2,size);
}
function bonus(b){
  const x=heroX+b.x,y=ground-b.h+Math.sin(age*4+b.x*.004)*3;
  ctx.save();
  ctx.shadowBlur=9;ctx.shadowColor=palette[boosts.indexOf(b.type)];
  boostIcon(b.type,x,y,34);
  ctx.fillStyle='#fffacc';
  for(let k=0;k<3;k++){
    const angle=k*2.094+age*2,px=Math.round(x+Math.cos(angle)*18),py=Math.round(y+Math.sin(angle)*16);
    ctx.fillRect(px-2,py,5,1);ctx.fillRect(px,py-2,1,5);
  }
  ctx.restore();
}
function status(){
  let x=7;
  for(const [type,seconds] of Object.entries(EFFECT_SECONDS)){
    const left=run[type];
    if(!left)continue;
    const gel=type==='splash';
    ctx.fillStyle='#09132ddd';ctx.fillRect(x,7,59,27);
    if(gel)drawTile(ctx,'enemies',0,1,x+1,6,23);
    else boostIcon(type,x+13,19,22);
    ctx.fillStyle='#fff';ctx.font='bold 12px monospace';
    ctx.fillText(gel?'GOO':Math.ceil(left)+'s',x+27,23);
    ctx.fillStyle=gel?'#19cfff':palette[boosts.indexOf(type)];
    ctx.fillRect(x,31,Math.ceil(59*left/seconds),3);x+=64;
  }
}
function enemy(m,renderer=ctx,origin=heroX,baseline=ground){
  const ctx=renderer;
  const {kind,x,h,phase,state,age:t}=m;
  const right=state==='patrol' && m.facing===1;
  const attack=state==='attack',warn=state==='tell',col=kind%3,row=Math.floor(kind/3);
  const rate=[5,6,5,4,5,6,5,10,4][kind];
  const clock=renderer===ctxForDemo ? demoTime : age;
  const f=Math.floor(clock*rate+phase)%4;
  const px=Math.round(origin+x),base=Math.round(baseline-h);
  ctx.save();ctx.translate(px,base);
  if(right)ctx.scale(-1,1);
  const breath=Math.round(2*Math.sin(phase+clock*9));
  if(warn){
    // Telegraph the strike in a high-contrast pixel badge.
    const y=-59+breath;
    ctx.fillStyle='#260f24';ctx.fillRect(-6,y-9,12,20);
    ctx.fillStyle='#ff5948';ctx.fillRect(-5,y-8,10,18);
    ctx.fillStyle='#fff7be';ctx.fillRect(-2,y-6,4,9);ctx.fillRect(-2,y+5,4,3);
    ctx.translate(Math.round(Math.sin(t*50)*1.4),0);
    ctx.scale(1.05,1-.15*m.charge/m.move.tell);
  }
  if(attack && (kind===8||kind===3||kind===6)){
    ctx.fillStyle=kind===6?'#62f1ffb0':'#ffeda5b0';
    for(let i=0;i<4;i++){
      ctx.fillRect(18+Math.round(22*((t*5+i*.33)%1)),-6-i*6,12-i*2,2);
    }
  }
  if(attack && kind===8){
    ctx.translate(0,-17);ctx.rotate(-Math.floor(t*32)*Math.PI/8);
    drawTile(ctx,'strikes',col,row,-25,-30,50);
  }else if(attack || (warn && kind===2)){
    const bob=kind===3?Math.round(2*Math.sin(t*40)):0;
    drawTile(ctx,'strikes',col,row,-26,-49+bob,52);
  }else{
    drawTile(ctx,'enemies',f,kind,-26,-49,52);
  }
  if(kind===4 && m.tongue>0){
    const end=-12-Math.round(m.tongue);
    ctx.fillStyle='#460f35';ctx.fillRect(end,-21,-10-end,8);ctx.fillRect(end-5,-23,10,12);
    ctx.fillStyle='#ff4175';ctx.fillRect(end,-20,-10-end,5);ctx.fillRect(end-4,-22,8,9);
    ctx.fillStyle='#ffbfd0';ctx.fillRect(end,-20,-10-end,2);ctx.fillRect(end-2,-21,3,2);
  }
  if((kind===2||kind===7)&&warn){
    const size=7+Math.floor(20*m.charge/m.move.tell);
    ctx.shadowColor='#ff631f';ctx.shadowBlur=9;
    drawTile(ctx,'items',Math.floor(clock*13)%4,1,-15-size/2,-30-size/2,size);
  }
  if(attack && kind===0 && t<.2){
    ctx.fillStyle='#ffedad';
    ctx.fillRect(-31,-28,8,2);ctx.fillRect(-28,-21,5,2);
  }
  ctx.restore();
}
function projectile(b,renderer=ctx,origin=heroX,baseline=ground){
  const ctx=renderer;
  const x=Math.round(origin+b.x),y=Math.round(baseline-b.h);
  if(b.type==='wave'){
    ctx.fillStyle='#5c281d';ctx.fillRect(x-11,y,21,8);
    ctx.fillStyle='#ff873c';ctx.fillRect(x-9,y-4,15,10);ctx.fillRect(x-3,y-9,6,7);
    ctx.fillStyle='#ffe962';ctx.fillRect(x-7,y-1,9,6);ctx.fillRect(x-1,y-7,3,10);
  }else{
    const size=b.type==='spark'?25:32;
    const clock=renderer===ctxForDemo ? demoTime : age;
    drawTile(ctx,'items',Math.floor(clock*13)%4,1,x-size*.32,y-size/2,size);
  }
}
function coin(x,y,p=0) {
  const f=[0,0,0,1,2,3][Math.floor(age*9+p)%6];
  drawTile(ctx,'items',f,0,x-12,y-12+Math.sin(age*4+p)*2,24);
}
function blocks(x,y,n) {
  for(let i=0;i<n;i++) drawTile(ctx,'items',i===Math.floor(n/2)?2:3,2,x+32*i,y,32);
}
function wrap(src,from,h,y,off) {
  const l=Math.floor(off%period),a=Math.min(screen.width,period-l);
  ctx.drawImage(src,l,from,a,h,0,y,a,h);
  if (a<screen.width) ctx.drawImage(src,0,from,screen.width-a,h,a,y,screen.width-a,h);
}
function world(){
  // Composite the complete aligned scenery first, then fade to its night palette.
  const t=run.light,bg=run.travel*.305;
  routeIndex = Math.floor(((bg+heroX-32+period)%period)/768);
  const pad=ground-232;
  if (pad>0) {
    // Extend only the sky palette into the portrait area, keeping stars round.
    // Reuse static gradients across frames and avoid rebuilding the menu sky.
    if(skyPad!==pad){
      skyShade=ctx.createLinearGradient(0,0,0,pad);
      skyShade.addColorStop(0,'#080f4d77');skyShade.addColorStop(1,'#080f4d00');
      groundFade=ctx.createLinearGradient(0,ground+6,0,screen.height);
      groundFade.addColorStop(0,'#080d2400');groundFade.addColorStop(1,'#080d24e8');
      skyPad=pad;
      skyTint=null;
    }
    if(!skyTint || skyOffset!==bg || skyLight!==t){
      skyOffset=bg;skyLight=t;
      skyTint=ctx.createLinearGradient(0,0,screen.width,0);
      for(let i=0;i<=24;i++){
        const x=(bg+screen.width*i/24)%period;
        const delta=Math.min(x-768,1536-x);
        const f=Math.max(0,Math.min(1,(delta+94)/195));
        const weight=f*f*(3-2*f);
        const r=Math.round(8*t),g=Math.round((125-51*weight)*(1-t)+12*t);
        const b=Math.round((254-16*weight)*(1-t)+51*t);
        skyTint.addColorStop(i/24,`rgb(${r},${g},${b})`);
      }
    }
    ctx.fillStyle=skyTint;ctx.fillRect(0,0,screen.width,pad);
    ctx.fillStyle=skyShade;ctx.fillRect(0,0,screen.width,pad);
    if(t>.01) for(let i=1;i<=Math.floor(pad*.46);i++){
      const x=Math.floor((((Math.sin(i*12.135)*1271-bg*.43)%screen.width)+screen.width)%screen.width);
      const y=Math.floor((.5+.48*Math.sin(i*105.52))*pad);
      ctx.fillStyle='rgba(223,247,255,'+t*(.6+.33*Math.sin(age*2+i))+')';
      ctx.fillRect(x,y,1,1);
    }
  }
  for (const night of [false,true]) {
    if (night && !t) break;
    if (!night && t===1) continue;
    ctx.globalAlpha=night?t:1;
    const src=night?images.night:images.day;
    wrap(src,0,232,pad,bg);
    wrap(src,232,24,ground,run.travel);
    for(let y=ground+24;y<screen.height;y+=14)wrap(src,242,14,y,run.travel);
  }
  ctx.globalAlpha=1;
  if (pad>0 && ground+6<screen.height) {
    ctx.fillStyle=groundFade;ctx.fillRect(0,ground+6,screen.width,screen.height-ground);
  }
  if(t>0 && t<1){
    const glow=Math.sin(t*Math.PI);
    const sky=ctx.createLinearGradient(0,pad,0,ground);
    sky.addColorStop(0,'rgba(211,74,169,'+.33*glow+')');
    sky.addColorStop(.39,'rgba(255,156,59,'+.46*glow+')');
    sky.addColorStop(1,'rgba(255,68,46,'+.065*glow+')');
    ctx.fillStyle=sky;ctx.fillRect(0,0,screen.width,screen.height);
  }
}
function hero(idle) {
  const y=ground-Math.round(run.height),x=heroX;
  const shadowWidth=Math.max(7,19-Math.round(run.height*.09));
  ctx.fillStyle='#0d133c77';ctx.fillRect(x-shadowWidth,y-1,shadowWidth*2,3);
  if(run.shield>0 && Math.floor(run.shield*13)%2)ctx.globalAlpha=.44;
  let row=2,frame=Math.floor(age*(run.speed/13))%4;
  if (idle) { row=0; frame=Math.floor(age*4)%4; }
  else if (run.attack>0) {
    row=4;
    frame=run.attack>.272?0:run.attack>.255?1:run.attack>.055?2:3;
    if(frame===2){
      ctx.strokeStyle='#fff8bf';ctx.lineWidth=2;ctx.beginPath();
      ctx.arc(x+23,y-26,19,-1.3,1.1);ctx.stroke();
      ctx.fillStyle='#fffbe7';ctx.fillRect(x+37,y-27,12,2);ctx.fillRect(x+34,y-32,7,1);
    }
  } else if (!run.grounded) {
    row=3;frame=run.velocity>370?0:run.velocity>80?1:run.velocity>-190?2:3;
  }
  drawTile(ctx,'vik',frame,row,x-32,y-61,64);
  ctx.globalAlpha=1;
  if(run.blaze>0){
    if(run.punching){
      ctx.save();ctx.translate(x+48,y-26);ctx.scale(-1,1);
      ctx.shadowBlur=8;ctx.shadowColor='#ffe13e';
      drawTile(ctx,'items',Math.floor(age*12)%4,1,-48,-21,55);
      ctx.restore();
      boostIcon('blaze',x+83,y-26,39);
    }else boostIcon('blaze',x+13,y-19,21);
  }
  if(run.splash>0){
    ctx.save();
    ctx.globalAlpha=.82*Math.min(1,run.splash*4);
    ctx.fillStyle='#0c519f';
    ctx.fillRect(x-19,y-49,40,10);ctx.fillRect(x-15,y-53,31,6);
    ctx.fillStyle='#04cffa';ctx.fillRect(x-18,y-48,38,7);ctx.fillRect(x-14,y-52,29,5);
    for(let j=0;j<5;j++){
      const a=x-18+j*8,k=Math.floor((1+Math.sin(age*6+j))*4)+[15,4,9,3,19][j];
      ctx.fillStyle='#0a89de';ctx.fillRect(a,y-42,6,k+3);
      ctx.fillStyle='#00ccff';ctx.fillRect(a,y-43,5,k);
      ctx.fillStyle='#beffff';ctx.fillRect(a+1,y-44,2,4);
    }
    ctx.fillStyle='#63dcff';ctx.fillRect(x-14,y-51,13,3);
    drawTile(ctx,'enemies',Math.floor(age*7)%4,1,x-22,y-29,26);
    ctx.restore();
  }
  if (run.barrier>0) {
    ctx.save();
    const radius=34+Math.sin(age*5);
    ctx.fillStyle='#48ffff2b';ctx.strokeStyle='#80ffff';ctx.lineWidth=2;
    ctx.beginPath();ctx.arc(x,y-28,radius,0,Math.PI*2);ctx.fill();ctx.stroke();
    ctx.strokeStyle='#fff';ctx.lineWidth=3;ctx.beginPath();
    ctx.arc(x,y-28,radius-4,3.55,4.15);ctx.stroke();ctx.restore();
  }
  if(!idle&&!run.grounded && run.airJump){
    ctx.fillStyle='#2ffff9';ctx.fillRect(x-5,y+3,10,2);ctx.fillRect(x-3,y+1,6,2);
  }
}
function burst(x,h,palette,n,label) {
  for(let i=0;i<n;i++){
    const a=Math.random()*Math.PI*2,r=27+Math.random()*77;
    particles.push({x,h,vx:r*Math.cos(a),vy:55+r*Math.sin(a),life:.22+Math.random()*.25,color:palette[i%palette.length],size:2+i%3});
  }
  if(label)particles.push({x,h:h+14,label,vy:54,vx:0,life:.68});
}
function effects(dt) {
  shake=Math.max(0,shake-dt);flash=Math.max(0,flash-dt);
  for (const p of particles) {
    p.life-=dt;p.x+=dt*(p.vx-(p.label?0:run.speed*.53));p.h+=p.vy*dt;
    if(!p.label)p.vy-=330*dt;
  }
  for(let i=particles.length-1;i>=0;i--)if(particles[i].life<=0)particles.splice(i,1);
  if(!run.events.length)return;
  const gold=['#ff9421','#ffe03f','#fffbd6'];
  for(const e of run.events) {
    const {x,h}=e;
    switch (e.type) {
      case 'jump':note(250,785,.21);haptic('light');break;
      case 'double':
        burst(0,h,['#38d7ff','#ebffff','#86feea'],13);
        note(450,1240,.17);note(780,1420,.14,'triangle',.07);haptic('light');break;
      case 'heart':case 'barrier':case 'magnet':case 'blaze':case 'full':{
        const title={heart:'+1 HEART',barrier:'SHIELD',magnet:'MAGNET',blaze:'FIRE FIST',full:'+5'};
        burst(x,h,['#fcffff','#5aeaff','#ffe04a'],15,title[e.type]);
        note(554,659,.12);note(740,880,.14,'square',.07);note(1109,1318,.24,'square',.15);haptic('medium');break;
      }
      case 'lash':note(780,160,.15,'triangle',0,.15);break;
      case 'bite':note(700,97,.12,'sawtooth');break;
      case 'roll':case 'rush':note(75,170,.32,'sawtooth');break;
      case 'dive':case 'spark':note(630,80,.3,'triangle',0,.12);break;
      case 'slam':case 'splash':note(120,480,.16,'triangle',0,.12);break;
      case 'impact':burst(x,h,['#ffe9aa','#f29243'],11);note(110,38,.15);break;
      case 'goo':case 'clean':burst(0,h,['#76efff','#10b7ff'],16);break;
      case 'land':burst(0,h,['#f9ce88','#fffad5'],5);break;
      case 'swing':note(200,43,.13,'triangle',0,.12);break;
      case 'coin':burst(x,h,gold,6);note(942,950,.09);note(1370,1370,.13,'square',.06);break;
      case 'charge':note(125,440,.44,'sawtooth',0,.018);break;
      case 'fire':note(470,78,.22,'sawtooth');break;
      case 'block':burst(x,h,gold,13);note(310,900,.13);break;
      case 'hurt':flash=.23;shake=.2;haptic('heavy');note(205,49,.35,'sawtooth',0,.06);break;
      case 'kill':burst(x,h,gold,24,'+5');shake=.08;haptic('medium');note(150,55,.2,'square',0,.08);note(730,1460,.2,'square',.06);break;
      case 'over':finish();break;
    }
  }
  run.events.length=0;
}
function hud(){
  if(run.lives!==lastLife || $('hearts').width!==run.slots*28){
    $('hearts').width=run.slots*28;
    const g=$('hearts').getContext('2d');
    $('hearts').style && $('hearts').style.setProperty('--slots',run.slots);
    g.clearRect(0,0,140,26);
    for(let i=0;i<run.slots;i++)drawTile(g,'items',run.lives>i?0:1,2,i*28,0,26);
    $('hearts').setAttribute('aria-label',run.lives+(run.lives===1?' heart':' hearts'));lastLife=run.lives;
  }
  for(const [id,str] of [['coins',String(run.coins)],['distance',run.metres+' m'],['location',names[routeIndex]]]){
    if($(id).textContent!==str)$(id).textContent=str;
  }
}
function render() {
  const restingGround=ground;
  ground=Math.max(ground,Math.ceil(run.height)+74);
  world();
  ctx.save();
  if(shake>0)ctx.translate(Math.round(Math.sin(age*155)*shake*14),Math.round(Math.cos(age*192)*shake*12));
  const idle=mode==='title'||mode==='help';
  if(idle){
    const w=screen.width;
    blocks(w-124,ground-76,3);
    const patrol=(kind,at,span,phase)=>{
      const angle=age*2.65+phase;
      enemy({kind,x:at-heroX+Math.sin(angle)*span,h:kind===1?Math.abs(Math.cos(angle))*5:0,
        age,phase,state:'patrol',facing:Math.cos(angle)>0?1:-1});
    };
    patrol(2,w-75,9,2);
    patrol(1,w-(w>480?180:159),w>480?18:10,3);
    if(w>480)patrol(0,w-251,17,0);
    bonus({type:'heart',x:w-76-heroX,h:100});
    coin(w-110,ground-96,0);coin(w-42,ground-96,1);
    for(let j=0;j<(w>480?4:1);j++)coin(heroX+42+j*35,ground-30,j*.7);
  }else{
    // Leave room for shake, glowing sprites and the frog's extended tongue.
    const left=-heroX-40,right=screen.width-heroX+40;
    for(const b of run.blocks)if(b.x+b.width>left && b.x<right)blocks(Math.round(heroX+b.x),ground-b.h,b.width/32);
    for(const c of run.pickups)if(c.x>left && c.x<right)coin(heroX+c.x,ground-c.h,0);
    for(const b of run.bonuses)if(b.x>left && b.x<right)bonus(b);
    for(const m of run.mobs)if(m.x>left-20 && m.x<right+m.tongue)enemy(m);
    for(const b of run.balls)if(b.x>left && b.x<right)projectile(b);
  }
  hero(idle);
  for(const p of particles){
    const x=Math.round(heroX+p.x),y=Math.round(ground-p.h);
    ctx.globalAlpha=Math.min(1,p.life*5);
    if(p.label){
      ctx.font='bold 17px monospace';ctx.lineWidth=4;ctx.strokeStyle='#20172b';ctx.strokeText(p.label,x,y);ctx.fillStyle='#ffdf49';ctx.fillText(p.label,x,y);
    }else{ctx.fillStyle=p.color;ctx.fillRect(x,y,p.size,p.size)}
  }
  ctx.restore();
  if(flash>0){ctx.fillStyle='rgba(255,54,54,'+flash+')';ctx.fillRect(0,0,screen.width,screen.height)}
  ground=restingGround;
  if(!idle)status();
  hud();
}
// Bitmap lettering keeps the controls and wordmark crisp without a web font.
const letters = {
  V:[17,17,17,17,17,10,4], I:[31,4,4,4,4,4,31], K:[17,18,20,24,20,18,17],
  R:[30,17,17,30,20,18,17], U:[17,17,17,17,17,17,14], N:[17,25,25,21,19,19,17],
  P:[30,17,17,30,16,16,16], L:[16,16,16,16,16,16,31], A:[14,17,17,31,17,17,17],
  Y:[17,17,10,4,4,4,4], J:[7,2,2,2,2,18,12], M:[17,27,21,21,17,17,17],
  C:[15,16,16,16,16,16,15], H:[17,17,17,31,17,17,17]
};
function label(id,text,color){
  const c=$(id),g=c.getContext('2d');g.fillStyle=color;
  const left=(c.width-(text.length*13-3))*.5;
  [...text].forEach((ch,k)=>letters[ch].forEach((bits,y)=>{
    for(let x=0;x<5;x++)if(bits&(16>>x))g.fillRect(Math.round(left)+k*13+x*2,y*2,2,2);
  }));
}
const titleLetters={
  M:[99,119,127,127,107,99,99,99,99], E:[127,127,96,126,126,96,96,127,127],
  X:[99,99,54,62,28,62,54,99,99], C:[62,127,99,96,96,96,99,127,62],
  D:[124,126,103,99,99,99,103,126,124], A:[28,62,119,99,99,127,127,99,99],
  S:[63,127,96,124,62,7,3,127,126], H:[99,99,99,127,127,99,99,99,99],
  F:[127,127,96,126,126,96,96,96,96], L:[96,96,96,96,96,96,96,127,127]
};
function logo(stacked){
  const canvas=$('logo'),g=canvas.getContext('2d');
  const [brand,name]=document.title.toUpperCase().split(' ');
  const stride=33,gap=12;
  canvas.width=(stacked ? name.length : brand.length+name.length)*stride+6+(stacked?0:gap);
  canvas.height=stacked?98:48;
  const glyphs=[];
  for(const [word,white,x0,y0] of [
    [brand,true,stacked?(name.length-brand.length)*stride/2:0,0],
    [name,false,stacked?0:brand.length*stride+gap,stacked?50:0]
  ]){
    [...word].forEach((ch,i)=>glyphs.push({rows:titleLetters[ch],white,x0:x0+i*stride,y0}));
  }
  for(const pass of [0,1,2,3]){
    glyphs.forEach(({rows,white,x0,y0})=>rows.forEach((mask,y)=>{
      for(let x=0;x<7;x++){
        if(!(mask&(64>>x)))continue;
        const px=4+x0+4*x+Math.floor((9-y)/3),py=3+y0+y*4;
        if(pass===0){g.fillStyle='#090e26';g.fillRect(px-3,py-3,10,15)}
        if(pass===1){g.fillStyle=white?'#1456af':'#a7361c';g.fillRect(px,py+4,4,5)}
        if(pass===2){g.fillStyle=white?(y<5?'#ffffff':'#acf0ff'):(y<5?'#ffe441':'#ffad25');g.fillRect(px,py,4,4)}
        if(pass===3&&(!y||!(rows[y-1]&(64>>x)))){
          g.fillStyle=white?'white':'#fff8a1';g.fillRect(px,py,4,1)
        }
      }
    }))
  }
}
const codex=[
  ['Cobra','It coils, then bites. Jump when it draws back or punch as it lunges.'],
  ['Slime','It pounces and coats you in goo. Double-jump to shake it off and regain speed.'],
  ['Snapdragon','An orange glow means a fireball is coming. Punch it away or jump over it.'],
  ['Wild boar','It lowers its tusks and charges. Jump as it starts running or time a close punch.'],
  ['Tree frog','Jump over its tongue or punch the tip to knock it back. Close in for a second punch.'],
  ['Mushroom','It leaps and sends out a low shockwave on landing. Save a second jump for the wave.'],
  ['Wisp','It floats above the path and dives. Double-jump over it or punch as it descends.'],
  ['Ember','It launches a bouncing spark. Jump over the arc or knock it away with a punch.'],
  ['Snail','It hides inside its shell and rolls. Jump or punch the spinning shell.']
];
const demo=new Run(()=>0), ctxForDemo=$('example').getContext('2d');
let page=0,guideOpen=false,demoTime=0;
function pickEnemy(index){
  page=(index+codex.length)%codex.length;
  $('foeName').textContent=codex[page][0]+'  ·  '+(page+1)+'/9';
  $('counter').textContent=codex[page][1];
  restartDemo();
}
function restartDemo(){
  demoTime=0;
  demo.mobs=[];demo.balls=[];demo.events=[];
  demo.enemy(156,page);
  // Move the trigger out of range during the introductory patrol.
  const m=demo.mobs[0];m.move={...m.move,range:0};
}
function guide(show){
  guideOpen=show;
  $('tips').hidden=show;
  $('manual').hidden=!show;
  $('guide').textContent=show?'Controls':'Enemies';
  if(show)pickEnemy(page);
}
function drawDemo(dt){
  const g=ctxForDemo;
  const m=demo.mobs[0];
  demoTime+=dt;
  if(demoTime>3.15){restartDemo();return}
  if(demoTime>1.32)m.move.range=300;
  if(m.state==='attack'&&m.kind!==4)m.x-=dt*24;
  demo.advance(m,dt);
  g.fillStyle='#0b1631';g.fillRect(0,0,222,102);
  g.fillStyle='#486a92';g.fillRect(0,93,222,2);
  const scale=page===6 ? .70 : page===5 ? .78 : 1;
  g.save();g.scale(scale,scale);
  enemy(m,g,0,93/scale);
  for(const b of demo.balls){
    demo.advanceProjectile(b,dt);
    projectile(b,g,0,93/scale);
  }
  g.restore();
}
$('guide').onclick=()=>guide(!guideOpen);
$('prevFoe').onclick=()=>pickEnemy(page-1);
$('nextFoe').onclick=()=>pickEnemy(page+1);

function clearKeys(){
  punching.clear();run.punchHeld=false;
  $('jump').classList.remove('held');$('punch').classList.remove('held');
}
function setMode(next) {
  if(document.activeElement?.tagName==='BUTTON')document.activeElement.blur();
  clearKeys();mode=next;syncMusic();
  const title=next==='title',help=next==='help',over=next==='over',panel=help||over||next==='paused';
  ranks?.mode(next);
  $('title').hidden=!title;
  $('cover').hidden=!panel;
  $('credit').hidden=!over;
  $('best').textContent='BEST  '+best+' m';
  $('symbol').setAttribute('d',title?'M6 7V4h12v8h-4v3h-4v-6h5V7zM10 17h4v4h-4z':panel?'M5 3L21 12 5 21Z':'M5 4h5v16H5zM14 4h5v16h-5z');
  $('pause').setAttribute('aria-label',title?'How to play':panel?(over?'Restart':'Play'):'Pause');
  guide(false);
  $('guide').hidden=over;
  if(panel){
    $('heading').textContent=over?'Game over':help?'How to play':'Paused';
    $('summary').textContent=over?run.metres+' m  ·  '+run.coins+' coins  ·  '+run.kills+' KOs':'';
    $('tips').hidden=over;
    $('action').textContent=over?'Run again':help?'Play':'Resume';
  }
  tgBack(!title);
  render();
}
function home() {
  run.reset();particles=[];shake=flash=0;
  setMode('title');
}
function play() {
  if(mode==='loading'||mode==='running')return;
  unlock();
  if(mode!=='paused'){
    ranks?.start();
    run.reset();particles=[];shake=flash=age=0;
    note(392,523,.13);note(784,1046,.2,'square',.09);
  }
  last=0;residue=0;setMode('running');
}
function pause(){
  if(mode==='title')setMode('help');
  else if(mode==='running')setMode('paused');
  else play();
}
function finish(){
  if(run.metres>best){best=run.metres;save('best',best)}
  flash=shake=0;
  note(392,262,.26,'triangle');note(262,131,.6,'triangle',.2,.11);
  setMode('over');
  ranks?.finish(run.metres,run.coins);
}
function down(action,key){
  if(mode==='title')play();
  if(mode!=='running')return;
  unlock();
  if(action==='punch'){punching.add(key);run.punchHeld=true;run.punch()}
  else run.jump();
  $(action).classList.add('held');
}
function up(action,key){
  if(action==='punch'){
    punching.delete(key);
    run.punchHeld=!!punching.size;
    if(run.punchHeld)return;
  }
  $(action).classList.remove('held');
}
const bindings={ArrowUp:'jump',Space:'jump',KeyW:'jump',KeyF:'punch',KeyX:'punch'};
window.addEventListener('keydown',e=>{
  if(ranks?.open || panel.open)return;
  if(e.code==='Enter' && e.target===$('creator'))return;
  if(e.ctrlKey||e.altKey||e.metaKey||mode==='loading')return;
  if(bindings[e.code]||e.code==='KeyP'||e.code==='Escape'||e.code==='Enter'){
    if((e.code==='Enter'||e.code==='Space') && e.target.tagName==='BUTTON' &&
       e.target.matches(':focus-visible'))return;
    e.preventDefault();if(e.repeat)return;
    if(e.code==='Escape' || e.code==='KeyP'){
      if(mode==='help'||mode==='over')home();else pause();
    }else if(mode!=='running'&& (e.code==='Enter'||e.code==='Space'))play();
    else if(bindings[e.code])down(bindings[e.code],e.code);
  }
});
window.addEventListener('keyup',e=>{if(bindings[e.code])up(bindings[e.code],e.code)});
for(const a of ['punch','jump']) {
  const b=$(a);
  b.onpointerdown=e=>{
    e.preventDefault();b.setPointerCapture?.(e.pointerId);down(a,e.pointerId);
  };
  b.onpointerup=b.onpointercancel=b.onlostpointercapture=e=>up(a,e.pointerId);
  b.onclick=e=>{if(!e.detail&&mode==='running'){down(a,'keyboard');up(a,'keyboard')}};
}
screen.parentElement.addEventListener('pointerdown',e=>{
  if(mode==='running'&&e.target===screen.parentElement){unlock();run.jump()}
});
$('play').onclick=$('action').onclick=play;
$('pause').onclick=pause;
$('home').onclick=home;
$('creator').onclick=e=>{
  if(!isMini || !telegram.openLink)return;
  try{
    telegram.openLink(e.currentTarget.href);
    e.preventDefault();
  }catch{} // Let the regular link open in clients without external link support.
};
$('mixer').onclick=()=>{
  if(mode==='loading')return;
  if(mode==='running')suspend();
  panel.showModal();
  if(mode==='title')tgBack(true);
};
function tgBack(show){
  try{
    if(isMini && telegram.isVersionAtLeast('6.1'))show?telegram.BackButton.show():telegram.BackButton.hide();
  }catch{}
}
$('closeVolume').onclick=()=>panel.close();
panel.onclose=()=>{
  preview=false;
  syncMusic();
  if(mode==='title')tgBack(false);
};
$('muteAll').onclick=$('sound').onclick=()=>{
  sound=!sound;soundButton();save('audio',sound?'on':'off');
  applyLevels();
  if(sound){unlock();note(659,880,.18)}
  syncMusic();
};
function suspend(){
  preview=false;
  clearKeys();
  if(mode==='running')setMode('paused');
  else syncMusic();
}
window.addEventListener('blur',suspend);
document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend()});
// Touch pointerdown can precede WebKit's user activation.
window.addEventListener('touchend',()=>{unlock();syncMusic()},{capture:true,passive:true});
window.addEventListener('resize',resize);
if(window.ResizeObserver) new ResizeObserver(resize).observe(screen.parentElement);
function tick(now) {
  const elapsed=last?Math.min(.1,(now-last)/1000):0;
  last=now;
  if(document.hidden || panel.open || ranks?.open){
    last=0;
    requestAnimationFrame(tick);
    return;
  }
  if(guideOpen)drawDemo(elapsed);
  if(mode==='running'||mode==='title'){
    age+=elapsed;
    if(mode==='running'){
      residue+=elapsed;
      while(residue>=STEP && mode==='running'){
        run.step(STEP);effects(STEP);residue-=STEP;
      }
    }
    render();
  }
  requestAnimationFrame(tick);
}
async function start(){
  resize();soundButton();
  label('playLabel','PLAY','#291732');label('jumpLabel','JUMP','#ffffff');label('fistLabel','PUNCH','#ffffff');
  await Promise.all(['day','night','vik','enemies','items','strikes','boosts'].map(async id=>{
    const img=new Image();
    img.src=window.VIK_IMAGES?.[id]||'assets/'+id+'.png';
    await img.decode();images[id]=img;
  }));
  ['hpIcon','guardIcon','magnetIcon','fireIcon'].forEach((id,i)=>{
    drawTile($(id).getContext('2d'),'boosts',i%2,Math.floor(i/2),0,0,24);
  });
  drawTile($('coin').getContext('2d'),'items',0,0,0,0,26);
  $('loading').hidden=true;
  home();
  ranks?.init();
  if(isMini) {
    tg('ready');tg('expand');tg('setHeaderColor','#101831');
    if(telegram.isVersionAtLeast?.('7.7'))tg('disableVerticalSwipes');
    tg('onEvent','deactivated',suspend);
    tg('onEvent','viewportChanged',resize);
    if(telegram.isVersionAtLeast?.('6.1'))telegram.BackButton?.onClick(()=>{
      if(panel.open)panel.close();
      else if(ranks?.open)ranks.close();
      else if(mode==='running')suspend();else home();
    });
  }
  requestAnimationFrame(tick);
}
start().catch(e=>{
  $('loading').hidden=false;
  $('loading').textContent='Could not load MEXC Dashfall. Reload to retry.';
  console.error(e);
});
})();
