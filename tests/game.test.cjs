const {test}=require('node:test');
const assert=require('node:assert/strict');
const Run=require('../public/engine.js');
const step=(s,n=1)=>{ for(let i=0;i<n;i++)s.step(1/120); };
function empty(){
  const s=new Run(()=>.25);
  s.bonuses=[];s.pickups=[];s.mobs=[];s.blocks=[];s.next=1e7;
  return s;
}
test('three blue hearts, contact protection, loss and reset',()=>{
  const s=empty();
  assert.equal(s.lives,3);
  s.enemy(20,0);step(s,40);assert.equal(s.lives,2);
  step(s,150);s.enemy(0,7);step(s);assert.equal(s.lives,1);
  step(s,190);s.enemy(0,4);step(s);assert.equal(s.lives,0);
  const x=s.travel;step(s,60);assert.equal(s.travel,x);
  assert.equal(s.events.filter(e=>e.type==='over').length,1);
  s.reset();assert.equal(s.lives,3);assert.equal(s.travel,0);assert.equal(s.coins,0);
});
test('every enemy type pays exactly five coins for one punch',()=>{
  for(let k=0;k<9;k++){
    const s=empty();s.enemy(63,k);if(k===6)s.jump();s.punch();step(s,75);
    assert.equal(s.lives,3);assert.equal(s.coins,5);assert.equal(s.kills,1);assert.equal(s.mobs.length,0);
  }
});
test('a pickup is worth one coin, high coins need a jump',()=>{
  const s=empty();s.line(45,23,3);s.line(45,129,3);step(s,130);
  assert.equal(s.coins,3);
});
test('a jump clears a ground hazard and lands on a raised row of blocks',()=>{
  const s=empty();s.enemy(56,0);s.platform(80,62,4);s.jump();step(s,110);
  assert(s.grounded);assert.equal(s.height,62);assert.equal(s.lives,3);
  step(s,140);assert(s.grounded);assert.equal(s.height,0);
});
test('jumping through a block from below works and restores the air jump',()=>{
  const s=empty();s.platform(-11,60,5);s.jump();step(s,30);assert(s.height>60);
  step(s,60);assert.equal(s.height,60);assert(s.airJump);
});
test('flower telegraphs, fires one damaging ball from its mouth and does not double hit',()=>{
  const s=empty();s.enemy(230,2);step(s,46);assert(s.mobs[0].charge>0);assert.equal(s.balls.length,0);
  step(s,20);assert.equal(s.balls.length,1);assert(s.balls[0].x<s.mobs[0].x);
  step(s,75);assert.equal(s.lives,2);assert(s.mobs[0].x>32);step(s,100);assert.equal(s.lives,2);
  assert.equal(s.events.filter(e=>e.type==='fire').length,1);
});
test('jump or punch a fireball without earning a kill',()=>{
  for(const action of ['jump','punch']){
    const s=empty();s.balls.push({x:86,h:32});s[action]();step(s,80);
    assert.equal(s.lives,3);assert.equal(s.coins,0);
  }
});
test('day-night blend is smooth in both directions and wraps cleanly',()=>{
  const s=empty();let prev=0;
  for(let i=0;i<=3600;i++){
    s.time=i/100;
    assert(Math.abs(s.light-prev)<.002);assert(s.light>=0&&s.light<=1);prev=s.light;
    if(i===1800)assert.equal(s.light,1);
  }
  assert.equal(prev,0);
});
test('ten minutes of procedural play visits every country and enemy with bounded objects',()=>{
  let seed=374;
  const s=new Run(()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const locations=new Set(),seen=new Set();s.punchHeld=true;
  for(let i=0;i<72000;i++){
    s.shield=1;step(s);s.events.length=0;
    locations.add(Math.floor((s.travel*.305%2304)/768));
    s.mobs.forEach(m=>seen.add(m.kind));
    assert(s.mobs.length<10&&s.blocks.length<12&&s.pickups.length<60&&s.balls.length<5&&s.bonuses.length<6);
  }
  assert.equal(locations.size,3);assert.equal(seen.size,9);assert(s.travel*.305>2304*10);
});
test('one midair jump per landing with a fresh jump after touching down',()=>{
  const s=empty();s.jump();step(s,44);const first=s.height;
  s.jump();step(s);assert(s.velocity>390);assert(!s.airJump);
  step(s,24);const v=s.velocity;assert(s.height>first+50);
  s.jump();step(s);assert(s.velocity<v);
  assert.equal(s.events.filter(e=>e.type==='double').length,1);
  step(s,100);assert(s.grounded&&s.airJump);
  s.jump();step(s,12);s.jump();step(s);assert(!s.airJump);
  assert.equal(s.events.filter(e=>e.type==='double').length,2);
});
test('every enemy patrols in both directions, warns, and performs a distinct attack',()=>{
  const attacks=new Set();
  for(let i=0;i<9;i++){
    const s=empty();s.enemy(600,i);
    const m=s.mobs[0],facing=new Set();
    for(let k=0;k<160;k++){step(s);facing.add(m.facing);assert(Math.abs(m.x+s.travel-600)<=m.move.patrol+.01)}
    assert.equal(facing.size,2);
    while(m.state==='patrol'&&s.time<5)step(s);
    assert.equal(m.state,'tell');
    assert(s.events.some(e=>e.type==='charge'));
    step(s,Math.ceil(m.move.tell*120));
    assert.equal(m.state,'attack');assert(s.events.some(e=>e.type===m.move.name));
    attacks.add(m.move.name);
    step(s,200);assert.equal(s.lives,2,'one hit from '+m.move.name);
  }
  assert.equal(attacks.size,9);
});
test('every attack can be cleared with two jumps at opening and maximum speed',()=>{
  for(const startTime of [0,240])for(const phase of [0,.25,.5,.75]){
    for(let kind=0;kind<9;kind++){
      const s=empty();
      s.random=()=>phase;
      s.time=startTime;
      s.enemy(410,kind);
      const m=s.mobs[0];
      for(let i=0;i<480&&m.state==='patrol';i++)step(s);
      assert.equal(m.state,'tell');
      // React to the warning, waiting for ranged enemies to launch first.
      const delay={fire:.625,spark:.55,lash:.36}[m.move.name] ?? .25;
      step(s,Math.round(delay*120));
      s.jump();step(s,54);s.jump();step(s,480);
      assert.equal(s.lives,3,m.move.name+' at '+s.speed+' px/s');
      assert.equal(s.events.filter(e=>e.type==='double').length,1);
      assert.equal(s.mobs.length,0);
      assert.equal(s.balls.length,0);
    }
  }
});
test('a tongue can hit at range or be parried without a remote kill',()=>{
  for(const parry of [false,true]){
    const s=empty();s.enemy(191,4);const m=s.mobs[0];
    step(s,52);if(parry)s.punch();
    step(s,29);
    assert(m.x>61);assert.equal(s.lives,parry?3:2);assert.equal(s.coins,0);
    if(parry){assert.equal(m.tongue,0);assert(s.events.some(e=>e.type==='block'))}
  }
});
test('slime covers Mr Vik, slows him, and comes off with an air jump or timeout',()=>{
  for(const clear of [true,false]){
    const s=empty();s.enemy(21,1);step(s,5);
    assert.equal(s.lives,2);assert(s.speed<110&&s.splash>0);
    if(clear){s.jump();step(s,26);s.jump();step(s,2)}
    else step(s,270);
    assert.equal(s.splash,0);assert(s.speed>=140);
  }
});
test('the boar accelerates and the cobra bites beyond normal contact',()=>{
  const s=empty();s.enemy(195,3);step(s,80);const m=s.mobs[0],last=m.x;
  step(s,5);assert(last-m.x>11);
  const snake=empty();snake.enemy(144,0);
  while(snake.lives===3&&snake.time<2)step(snake);
  assert.equal(snake.lives,2);assert(snake.mobs[0].x>27);
});
test('hearts add health up to five, restore missing health and convert excess to coins',()=>{
  const s=empty();
  for(let i=0;i<3;i++){s.bonus(0,26,'heart');step(s)}
  assert.equal(s.lives,5);assert.equal(s.slots,5);assert.equal(s.coins,5);
  s.hurt();assert.equal(s.lives,4);
  s.bonus(0,26,'heart');step(s);assert.equal(s.lives,5);
  s.reset();assert.equal(s.lives,3);assert.equal(s.slots,3);
});
test('shield blocks goo and contact, magnet draws coins down, fire fist extends reach, all expire',()=>{
  const s=empty();
  for(const key of ['magnet','blaze','barrier'])s.bonus(0,25,key);
  s.line(63,120,2);s.enemy(107,3);s.enemy(5,1);s.punch();step(s,35);
  assert.equal(s.lives,3);assert.equal(s.splash,0);assert.equal(s.kills,1);
  assert.equal(s.coins,7);assert.equal(s.pickups.length,0);
  assert(s.blaze>7&&s.barrier>6&&s.magnet>8);
  step(s,1081);assert.equal(s.blaze+s.magnet+s.barrier,0);assert.equal(s.reach,61);
  s.hurt();assert.equal(s.lives,2);
});
test('a real route spawns all four bonus types and all nine species',()=>{
  const s=new Run(()=>.37);const kinds=new Set(),bonuses=new Set();
  for(let i=0;i<6500;i++){
    s.shield=2;step(s);s.events.length=0;
    for(let b of s.bonuses)bonuses.add(b.type);
    for(let m of s.mobs)kinds.add(m.kind);
  }
  assert.equal(bonuses.size,4);assert.equal(kinds.size,9);
});

test('a single coin has a finite height and can be collected',()=>{
  const s=empty();
  s.line(10,23,1);
  assert.equal(s.pickups[0].h,23);
  step(s);
  assert.equal(s.coins,1);
});
test('new sections move exactly once with the rest of the route',()=>{
  const s=empty();
  s.next=900;
  s.bag=[2];
  step(s);
  assert.equal(s.pickups[0].x+s.travel,967);
  const original=s.pickups;
  step(s,50);
  assert.equal(s.pickups,original);
  assert(Math.abs(s.pickups[0].x+s.travel-967)<1e-8);
});

test('pairs unlock by route distance, get more frequent and reset on restart',()=>{
  const s=empty();
  function spawn(metres){
    s.next=900;
    s.travel=metres*10-s.next;
    const before=s.mobs.length;
    s.section();
    return s.mobs.length-before;
  }
  assert.equal(spawn(199),1);
  for(const [start,interval] of [[200,5],[600,4],[1000,3],[1600,2]]){
    s.reset();
    for(let i=0;i<=interval;i++){
      assert.equal(spawn(start+i*50),i%interval===0 ? 2 : 1);
    }
  }
  s.reset();
  assert.equal(spawn(125),1);
  assert.equal(spawn(200),2);
});

test('every pair can be double-jumped at unlock speed and top speed',()=>{
  for(const [metres,count,startTime] of [[200,4,11],[600,8,37],[1800,8,110]]){
    const seen=new Set();
    for(let i=0;i<count;i++)for(const phase of [0,.25,.5,.75]){
      const s=empty();
      s.next=310;
      s.travel=metres*10-s.next;
      s.time=startTime;
      const rolls=[(i+.5)/count,phase,.75-phase];
      s.random=()=>rolls.shift();
      s.section();
      s.next=1e7;
      const pair=s.mobs.map(m=>m.move.name).join('+');
      seen.add(pair);
      assert.equal(s.mobs.length,2);
      for(let j=0;j<360 && s.mobs[0].state==='patrol';j++)step(s);
      assert.equal(s.mobs[0].state,'tell');
      step(s,40);
      s.jump();step(s,72);s.jump();step(s,420);
      assert.equal(s.lives,3,pair+' at '+metres+' m');
      assert.equal(s.events.filter(e=>e.type==='charge').length,2);
      assert.equal(s.mobs.length+s.balls.length,0);
    }
    assert.equal(seen.size,count);
  }
});
