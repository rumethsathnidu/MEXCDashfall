'use strict';
(() => {
const $ = id => document.getElementById(id);
const screen = $('scene'), ctx = screen.getContext('2d', {alpha:false});
const run = new Run(), names = ['SRI LANKA','PAKISTAN','BANGLADESH'];
const images = {};
const period = 2304;
const STEP = 1/120;
let mode = 'loading', last = 0, residue = 0, age = 0, heroX = 0, ground = 0;
let particles = [], shake = 0, flash = 0, routeIndex = 0, lastLife = -1;
let best = 0, audio, sound = true, punching = new Set();
const telegram = window.Telegram?.WebApp;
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
function unlock() {
  if (!sound) return;
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state==='suspended') audio.resume().catch(()=>{});
  } catch {}
}
function note(from,to,dur,wave='square',delay=0,gain=.035) {
  if (!sound || !audio) return;
  const osc=audio.createOscillator(),vol=audio.createGain(),t=audio.currentTime+delay;
  osc.type=wave;
  osc.frequency.setValueAtTime(from,t);
  osc.frequency.exponentialRampToValueAtTime(to,t+dur);
  vol.gain.setValueAtTime(gain,t);
  vol.gain.exponentialRampToValueAtTime(.0001,t+dur);
  osc.connect(vol).connect(audio.destination);
  osc.start(t);osc.stop(t+dur+.005);
}
function soundButton(){
  $('waves').setAttribute('d',sound?'M15 8q4 4 0 8M18 5q7 7 0 14':'M15 9l7 7m0-7-7 7');
  $('sound').setAttribute('aria-pressed',String(sound));
  $('sound').setAttribute('aria-label', sound?'Mute sound':'Enable sound');
}
function resize() {
  document.documentElement.style.setProperty('--room',document.body.clientHeight+'px');
  const portrait = window.innerWidth <= 700 && window.innerHeight > window.innerWidth;
  screen.width = portrait ? 320 : 576;
  screen.height = portrait ? Math.max(278,Math.min(422,Math.round(320*(document.body.clientHeight-190)/Math.max(300,window.innerWidth)))) : 256;
  ground = 232 + Math.round((screen.height-256)*.78);
  heroX = Math.round(screen.width * (portrait ? .23 : .205));
  ctx.imageSmoothingEnabled=false;
  if (mode!=='loading') render();
}
function drawTile(g,src,column,row,x,y,size) {
  g.imageSmoothingEnabled=false;
  g.drawImage(images[src],column*64,row*64,64,64,Math.round(x),Math.round(y),size,size);
}
function enemy(kind,x,base,phase,charge=0) {
  const rate=[5,6,5,4,5,6,5,10,4][kind],f=Math.floor(age*rate+phase)%4;
  drawTile(ctx,'enemies',f,kind,x-26,base-49,52);
  if (charge>0) {
    const size=7+Math.floor(charge*40);
    ctx.save();ctx.shadowColor='#ff631f';ctx.shadowBlur=10;
    drawTile(ctx,'items',Math.floor(age*13)%4,1,x-12-size/2,base-32-size/2,size);
    ctx.restore();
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
    const tint=ctx.createLinearGradient(0,0,screen.width,0);
    for(let i=0;i<=24;i++){
      const x=(bg+screen.width*i/24)%period;
      const delta=Math.min(x-768,1536-x);
      const f=Math.max(0,Math.min(1,(delta+94)/195));
      const weight=f*f*(3-2*f);
      const rgb=[0,125-51*weight,254-16*weight].map((c,k)=>Math.round(c*(1-t)+[8,12,51][k]*t));
      tint.addColorStop(i/24,'rgb('+rgb.join(',')+')');
    }
    ctx.fillStyle=tint;ctx.fillRect(0,0,screen.width,pad);
    const top=ctx.createLinearGradient(0,0,0,pad);
    top.addColorStop(0,'#080f4d77');top.addColorStop(1,'#080f4d00');
    ctx.fillStyle=top;ctx.fillRect(0,0,screen.width,pad);
    if(t>.01) for(let i=1;i<=Math.floor(pad*.46);i++){
      const x=Math.floor((((Math.sin(i*12.135)*1271-bg*.43)%screen.width)+screen.width)%screen.width);
      const y=Math.floor((.5+.48*Math.sin(i*105.52))*pad);
      ctx.fillStyle='rgba(223,247,255,'+t*(.6+.33*Math.sin(age*2+i))+')';
      ctx.fillRect(x,y,1,1);
    }
  }
  for (const night of [false,true]) {
    if (night && !t) break;
    ctx.globalAlpha=night?t:1;
    const src=night?images.night:images.day;
    wrap(src,0,232,pad,bg);
    wrap(src,232,24,ground,run.travel);
    for(let y=ground+24;y<screen.height;y+=14)wrap(src,242,14,y,run.travel);
  }
  ctx.globalAlpha=1;
  if (pad>0) {
    const fade=ctx.createLinearGradient(0,ground+6,0,screen.height);
    fade.addColorStop(0,'#080d2400');fade.addColorStop(1,'#080d24e8');
    ctx.fillStyle=fade;ctx.fillRect(0,ground+6,screen.width,screen.height-ground);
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
  particles=particles.filter(p=>p.life>0);
  const gold=['#ff9421','#ffe03f','#fffbd6'];
  for(const e of run.events) {
    const {x,h}=e;
    switch (e.type) {
      case 'jump':note(250,785,.21);haptic('light');break;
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
  if(run.lives!==lastLife){
    const g=$('hearts').getContext('2d');g.clearRect(0,0,84,26);
    for(let i=0;i<3;i++)drawTile(g,'items',run.lives>i?0:1,2,i*28,0,26);
    $('hearts').setAttribute('aria-label',run.lives+(run.lives===1?' heart':' hearts'));lastLife=run.lives;
  }
  for(const [id,str] of [['coins',String(run.coins)],['distance',run.metres+' m'],['location',names[routeIndex]]]){
    if($(id).textContent!==str)$(id).textContent=str;
  }
}
function render() {
  world();
  ctx.save();
  if(shake>0)ctx.translate(Math.round(Math.sin(age*155)*shake*14),Math.round(Math.cos(age*192)*shake*12));
  const idle=mode==='title'||mode==='help';
  if(idle){
    const w=screen.width;
    blocks(w-124,ground-76,3);
    enemy(2,w-75,ground,2);
    enemy(1,w-(w>480?180:159),ground,3);
    if(w>480)enemy(0,w-249,ground,0);
    for(let j=0;j<3;j++) coin(w-109+j*32,ground-96,j*.7);
    for(let j=0;j<(w>480?4:1);j++)coin(heroX+42+j*35,ground-30,j*.7);
  }else{
    for(const b of run.blocks)blocks(Math.round(heroX+b.x),ground-b.h,b.width/32);
    for(const c of run.pickups)coin(heroX+c.x,ground-c.h,0);
    for(const m of run.mobs)enemy(m.kind,heroX+m.x,ground-m.h,m.phase,m.fired?0:m.charge);
    for(const b of run.balls)drawTile(ctx,'items',Math.floor(age*13)%4,1,heroX+b.x-10,ground-b.h-16,32);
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
function logo(){
  const g=$('logo').getContext('2d');
  const glyphs = [
    [99,99,99,99,99,54,54,28,28], [63,63,12,12,12,12,12,63,63],
    [99,102,108,120,120,124,110,103,99], [126,127,99,99,126,124,110,103,99],
    [99,99,99,99,99,99,99,127,62],[99,99,115,123,127,111,103,99,99]
  ];
  for(const pass of [0,1,2,3]){
    glyphs.forEach((rows,k)=>rows.forEach((mask,y)=>{
      for(let x=0;x<7;x++){
        if(!(mask&(64>>x)))continue;
        const px=[4,37,67,110,143,176][k]+4*x+Math.floor((9-y)/3),py=3+y*4;
        const white=k<3;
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
function clearKeys(){
  punching.clear();run.punchHeld=false;
  $('jump').classList.remove('held');$('punch').classList.remove('held');
}
function setMode(next) {
  if(document.activeElement?.tagName==='BUTTON')document.activeElement.blur();
  clearKeys();mode=next;
  const title=next==='title',help=next==='help',over=next==='over',panel=help||over||next==='paused';
  $('title').hidden=!title;
  $('cover').hidden=!panel;
  $('best').textContent='BEST  '+best+' m';
  $('symbol').setAttribute('d',title?'M6 7V4h12v8h-4v3h-4v-6h5V7zM10 17h4v4h-4z':panel?'M5 3L21 12 5 21Z':'M5 4h5v16H5zM14 4h5v16h-5z');
  $('pause').setAttribute('aria-label',title?'How to play':panel?(over?'Restart':'Play'):'Pause');
  if(panel){
    $('heading').textContent=over?'Game over':help?'How to play':'Paused';
    $('summary').textContent=over?run.metres+' m  ·  '+run.coins+' coins  ·  '+run.kills+' KOs':'';
    $('tips').hidden=over;
    $('action').textContent=over?'Run again':help?'Play':'Resume';
  }
  if(isMini)try{
    if (telegram.isVersionAtLeast('6.1')) title?telegram.BackButton.hide():telegram.BackButton.show();
  }catch{}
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
  if(e.ctrlKey||e.altKey||e.metaKey||mode==='loading')return;
  if(bindings[e.code]||e.code==='KeyP'||e.code==='Escape'||e.code==='Enter'){
    if(e.code==='Enter'&&e.target.tagName==='BUTTON')return;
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
  if(mode==='running'&&e.target===screen.parentElement)run.jump();
});
$('play').onclick=$('action').onclick=play;
$('pause').onclick=pause;
$('home').onclick=home;
$('sound').onclick=()=>{
  sound=!sound;soundButton();save('audio',sound?'on':'off');
  if(sound){unlock();note(659,880,.18)}
};
function suspend(){clearKeys();if(mode==='running')setMode('paused')}
window.addEventListener('blur',suspend);
document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend()});
window.addEventListener('resize',resize);
function tick(now) {
  const elapsed=last?Math.min(.1,(now-last)/1000):0;
  last=now;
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
  resize();logo();soundButton();
  label('playLabel','PLAY','#291732');label('jumpLabel','JUMP','#ffffff');label('fistLabel','PUNCH','#ffffff');
  await Promise.all(['day','night','vik','enemies','items'].map(async id=>{
    const img=new Image();
    img.src=window.VIK_IMAGES?.[id]||'assets/'+id+'.png';
    await img.decode();images[id]=img;
  }));
  drawTile($('coin').getContext('2d'),'items',0,0,0,0,26);
  $('loading').hidden=true;
  home();
  if(isMini) {
    tg('ready');tg('expand');tg('setHeaderColor','#101831');
    if(telegram.isVersionAtLeast('7.7'))tg('disableVerticalSwipes');
    tg('onEvent','deactivated',suspend);
    tg('onEvent','viewportChanged',resize);
    if(telegram.isVersionAtLeast('6.1'))telegram.BackButton.onClick(()=>{
      if(mode==='running')suspend();else home();
    });
  }
  requestAnimationFrame(tick);
}
start().catch(e=>{
  $('loading').hidden=false;
  $('loading').textContent='Could not load Vik Run. Reload to retry.';
  console.error(e);
});
})();
