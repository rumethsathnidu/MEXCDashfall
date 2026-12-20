const {test}=require('node:test');
const assert=require('node:assert/strict');
const Run=require('../public/engine.js');
const step=(s,n=1)=>{ for(let i=0;i<n;i++)s.step(1/120); };
function empty(){
  const s=new Run(()=>.25);
  s.pickups=[];s.mobs=[];s.blocks=[];s.next=1e7;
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
    const s=empty();s.enemy(63,k);s.punch();step(s,75);
    assert.equal(s.lives,3);assert.equal(s.coins,5);assert.equal(s.kills,1);assert.equal(s.mobs.length,0);
  }
});
test('a pickup is worth one coin, high coins need a jump',()=>{
  const s=empty();s.line(45,23,3);s.line(45,129,3);step(s,130);
  assert.equal(s.coins,3);
});
test('a jump clears a ground hazard and lands on a raised row of blocks',()=>{
  const s=empty();s.enemy(56,5);s.platform(80,62,4);s.jump();step(s,110);
  assert(s.grounded);assert.equal(s.height,62);assert.equal(s.lives,3);
  step(s,140);assert(s.grounded);assert.equal(s.height,0);
});
test('jumping through a block from below works and an airborne second jump is ignored',()=>{
  const s=empty();s.platform(-11,60,5);s.jump();step(s,30);let vy=s.velocity;
  s.jump();step(s);assert(s.velocity<vy);step(s,60);assert.equal(s.height,60);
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
    assert(s.mobs.length<10&&s.blocks.length<12&&s.pickups.length<60&&s.balls.length<5);
  }
  assert.equal(locations.size,3);assert.equal(seen.size,9);assert(s.travel*.305>2304*10);
});
