'use strict';
const EFFECT_SECONDS = {barrier:7, magnet:9, blaze:8, splash:2.15};
// World space is measured in pixels from Mr Vik's feet, with height increasing upward.
// Each enemy has a patrol radius, an alert distance, and a visible wind-up.
const MOVES = [
  {name:'bite',    patrol:30, range:144, tell:.35},
  {name:'splash',  patrol:30, range:160, tell:.32},
  {name:'fire',    patrol:13, range:236, tell:.52},
  {name:'rush',    patrol:32, range:195, tell:.43},
  {name:'lash',    patrol:26, range:192, tell:.46},
  {name:'slam',    patrol:28, range:173, tell:.32},
  {name:'dive',    patrol:34, range:201, tell:.38},
  {name:'spark',   patrol:25, range:222, tell:.4},
  {name:'roll',    patrol:22, range:173, tell:.42}
];
// Lead and follow-up enemy kinds. Keep ranged attacks behind a low target.
const PAIRS = [[0,8], [1,3], [8,3], [1,6]];
const LATE_PAIRS = [...PAIRS, [0,7], [0,2], [0,4], [5,8]];
// Most steps remove nothing. Keep array identities and collision order stable.
function prune(items,expired) {
  for(let i=items.length-1;i>=0;i--){
    if(expired(items[i]))items.splice(i,1);
  }
}
const expiredBlock=b=>b.x+b.width<=-260;
const expiredBonus=b=>b.gone || b.x<=-260;
const expiredCoin=c=>c.gone || c.x<=-260;
const expiredEnemy=m=>m.gone || m.x<=-260;
const expiredBall=b=>b.gone || b.x<=-260;
class Run {
  constructor(random = Math.random) {
    this.random = random;
    this.reset();
  }
  reset() {
    this.time = this.travel = this.coins = this.kills = 0;
    this.lives = this.slots = 3;
    this.airJump = true;
    this.splash = this.barrier = this.magnet = this.blaze = 0;
    this.bonuses = [];
    this.sectionCount = 0;
    this.lastPair = -Infinity;
    this.speed = 140;
    this.height = this.velocity = this.shield = this.attack = this.cooldown = 0;
    this.jumpBuffer = this.punchBuffer = 0;
    this.punchHeld = false;
    this.grounded = true;
    this.coyote = .09;
    this.blocks = [];
    this.pickups = [];
    this.mobs = [];
    this.balls = [];
    this.events = [];
    this.bag = [];
    this.lastPattern = -1;
    this.line(86, 24, 4);
    this.platform(245, 62, 4);
    this.bonus(309, 92, 'heart');
    this.pickups.push({x:261,h:86},{x:357,h:86});
    this.line(390, 162, 4, 18);
    this.enemy(490, 1);
    this.line(578, 25, 4);
    this.platform(745, 64, 3);
    this.bonus(793, 95, 'magnet');
    this.line(725, 130, 5, 32);
    this.enemy(1050, 2);
    this.next = 1250;
    this.bag = [8, 7, 6, 5, 0, 3, 4];
  }
  get metres() { return Math.floor(this.travel / 10); }
  get light() {
    const t = this.time % 36;
    const a = Math.min(1, Math.max(0, Math.min((t - 6) / 9, (36 - t) / 9)));
    return a * a * (3 - 2 * a);
  }
  get punching() { return this.attack > .055 && this.attack <= .255; }
  get reach() { return this.blaze>0 ? 111 : 61; }
  jump() {
    if (this.grounded || this.coyote>0 || this.airJump) this.jumpBuffer = .125;
  }
  punch() { this.punchBuffer = .14; }
  emit(type, x = 0, h = this.height) { this.events.push({type, x, h}); }
  line(x, h, count, arc = 0) {
    for (let i = 0; i < count; i++) {
      this.pickups.push({x:x + 32*i, h:h + Math.round(arc*Math.sin(Math.PI*i/Math.max(1,count-1)))});
    }
  }
  platform(x, h, count) { this.blocks.push({x, h, width:count*32}); }
  enemy(x, kind, h = 0, patrolLimit = h ? 18 : Infinity) {
    const phase=this.random()*4;
    this.mobs.push({x,h,base:h,kind,phase,state:'patrol',age:0,offset:0,
      radius:Math.min(patrolLimit,MOVES[kind].patrol),
      move:MOVES[kind],facing:-1,charge:0,tongue:0,fired:false});
  }
  bonus(x,h,type) { this.bonuses.push({x,h,type}); }
  collect(b) {
    b.gone=true;
    if (b.type==='heart') {
      const full=this.lives>=5;
      if (full) this.coins+=5;
      else this.lives++;
      this.slots=Math.max(this.lives,this.slots);
      this.emit(full?'full':'heart',b.x,b.h);
    } else {
      this[b.type]=EFFECT_SECONDS[b.type];
      if(b.type==='barrier')this.splash=0;
      this.emit(b.type,b.x,b.h);
    }
  }
  nextKind() {
    if (!this.bag.length) {
      this.bag = [0,1,2,3,4,5,6,7,8];
      for (let i = 8; i > 0; i--) {
        const j = Math.floor(this.random() * (i+1));
        [this.bag[i],this.bag[j]] = [this.bag[j],this.bag[i]];
      }
    }
    return this.bag.pop();
  }
  section() {
    // Generate ahead of the camera, using the score where this section starts.
    const x=this.next, metres=(this.travel+x)/10;
    const interval=metres>=1600 ? 2 : metres>=1000 ? 3 : metres>=600 ? 4 : 5;
    if (metres>=200 && this.sectionCount-this.lastPair>=interval) {
      this.lastPair=this.sectionCount;
      const pairs=metres>=600 ? LATE_PAIRS : PAIRS;
      const [lead,follow]=pairs[Math.floor(this.random()*pairs.length)];
      // Short patrols keep both silhouettes separate under the double-jump arc.
      this.enemy(x+130,lead,0,12);
      this.enemy(x+222,follow,0,12);
      this.line(x+80,65,7,77);
      this.next+=450;
    } else {
      this.singleSection(x);
    }
    // Alternate ground and jumping rewards, always visible between encounters.
    if (this.sectionCount%2===0) {
      const n=this.sectionCount/2;
      const type=['blaze','heart','barrier','magnet','heart'][n%5];
      this.bonus(this.next-56,[92,30,136,78][n%4],type);
      this.next+=62;
    }
    this.sectionCount++;
  }
  singleSection(x) {
    // Keep each encounter readable at the maximum running speed.
    const kind = this.nextKind();
    let pattern = Math.floor(this.random()*5);
    if (pattern === this.lastPattern) pattern = (pattern+1)%5;
    this.lastPattern = pattern;
    if (kind === 2) {
      this.enemy(x+230, kind);
      this.line(x+67, 53, 5, 49);
      this.next += 437;
    } else if ([3,4,6,8].includes(kind) && (pattern===0 || pattern===2 || pattern===4)) {
      // Open ground for a clear view of the charge or the tongue.
      this.enemy(x+166,kind);
      this.line(x+81,56,6,72);
      this.next+=408;
    } else if (pattern === 0) {
      this.platform(x, 66, 5);
      this.enemy(x+91, kind);
      this.line(x+16, 90, 5);
      this.next += 352;
    } else if (pattern === 1) {
      this.enemy(x+98, kind);
      this.line(x+33, 53, 5, 52);
      this.line(x+215, 23, 3);
      this.next += 391;
    } else if (pattern === 2) {
      this.platform(x, 55, 3);
      this.platform(x+135, 107, 4);
      this.line(x+15, 79, 3);
      this.line(x+150, 131, 4);
      this.enemy(x+205, kind);
      this.next += 477;
    } else if (pattern === 3) {
      this.line(x, 22, 3);
      this.enemy(x+174, kind);
      this.platform(x+240, 58, 3);
      this.line(x+256, 83, 3);
      this.next += 456;
    } else {
      this.platform(x, 60, 5);
      this.line(x+14, 84, 2);
      this.enemy(x+114, kind, 60);
      this.line(x+224, 26, 3);
      this.next += 410;
    }
  }
  hurt(source='contact') {
    if (this.shield>0 || this.barrier>0 || !this.lives) return;
    this.lives--;
    this.shield = 1.45;
    this.emit('hurt',0,this.height+26);
    if(source==='splash' && this.lives){
      this.splash=EFFECT_SECONDS.splash;
      this.emit('goo',0,this.height+30);
    }
    if (!this.lives) this.emit('over');
  }
  advance(m,dt) {
    const {move,kind}=m;
    m.age+=dt;
    if(m.state==='patrol'){
      // Increment the oscillating offset in world coordinates, independent of scrolling.
      const theta=m.phase*1.57+m.age*(kind===8?5:7);
      const next=m.radius*Math.sin(theta)*Math.min(1,m.age*3);
      m.facing=next>m.offset?1:-1;
      m.x+=next-m.offset;
      m.offset=next;
      if(kind===6)m.h=m.base+47+Math.sin(theta)*14;
      if(kind===4||kind===1)m.h=m.base+Math.abs(Math.cos(theta))*6;
      if(m.x>move.range)return;
      m.state='tell';
      m.age=0;
      m.facing=-1;
      if(kind!==6)m.h=m.base;
      this.emit('charge',m.x,m.h+36);
    }
    if(m.state==='tell'){
      m.charge+=dt;
      if(m.charge<move.tell)return;
      m.state='attack';m.age=0;m.fired=true;
      m.origin=m.h;
      this.emit(move.name,m.x,m.h+21);
      if(kind===2)this.balls.push({type:'fire',x:m.x-19,h:m.h+32});
      if(kind===7)this.balls.push({type:'spark',x:m.x-12,h:m.h+24,vy:142,speed:108});
    }
    if(m.state!=='attack')return;
    const t=m.age;
    switch(kind) {
      case 0: // Snap forward, then recoil.
        m.x+=dt*(t<.16?-245:115);
        if(t>=.38)m.state='spent';
        break;
      case 1: // Pounce in a low arc and splash on contact.
        m.x-=42*dt;
        m.h=m.base+Math.max(0,4*34*(t/.63)*(1-t/.63));
        if(t>=.63)m.state='spent';
        break;
      case 2:
        if(t>.20)m.state='spent';
        break;
      case 3:
        m.x-=Math.min(181,920*t)*dt;
        m.h=m.base+Math.abs(Math.sin(t*22))*3;
        break;
      case 4: // The same tongue length drives the visible sprite and the hitbox.
        m.tongue=108*Math.max(0,Math.min(1,t/.17,(.48-t)/.21));
        if(t>=.48)m.state='spent';
        break;
      case 5:
        m.h=m.base+Math.max(0,4*61*(t/.53)*(1-t/.53));
        if(t>=.53) {
          m.state='spent';
          this.emit('impact',m.x,m.base);
          this.balls.push({x:m.x-7,h:m.base+8,type:'wave',speed:89});
        }
        break;
      case 6:
        m.h=m.base+(m.origin-m.base)*(1-Math.min(1,t/.48)**2);
        m.x-=64*dt;
        break;
      case 7:
        if(t>.34)m.state='spent';
        break;
      case 8:
        m.x-=98*dt;
        break;
    }
  }
  advanceProjectile(b,dt){
    b.x -= (b.speed ?? 126)*dt;
    if(b.type==='spark'){
      b.vy-=840*dt;
      b.h+=b.vy*dt;
      if(b.h<=9){b.h=9;b.vy=212;}
    }
  }
  collide(m) {
    const {x,kind}=m,dy=this.height-m.h;
    if(this.punching && x>=0 && x<=this.reach && dy<29 && dy>-43){
      m.gone=true;
      this.kills++;
      this.coins+=5;
      this.emit('kill',x,m.h+23);
      return;
    }
    if (m.tongue>0 && x>0 && dy<21 && dy>-30) {
      const tip=x-12-m.tongue;
      if(this.punching && tip<this.reach-10){
        m.state='spent';m.tongue=0;
        this.emit('block',tip,m.h+18);
      } else if(tip<12)this.hurt();
    }
    const biting=kind===0 && m.state==='attack' && m.age<.20;
    const top=[34,29,40,32,28,36,37,35,28][kind];
    if(x>-27 && x<(biting?36:27) && dy<top && dy>-43){
      this.hurt(m.move.name);
    }
  }
  step(dt) {
    if (!this.lives) return;
    this.time += dt;
    for(const k of ['barrier','magnet','blaze','splash']) this[k]=Math.max(0,this[k]-dt);
    this.speed = Math.min(204,140+this.time*.62) * (this.splash>0 ? .72 : 1);
    const shift = this.speed*dt;
    this.travel += shift;
    this.next -= shift;
    for (const block of this.blocks) block.x-=shift;
    for (const coin of this.pickups) coin.x-=shift;
    for (const bonus of this.bonuses) bonus.x-=shift;
    for (const mob of this.mobs) mob.x-=shift;
    for (const ball of this.balls) ball.x-=shift;
    // next already includes this step, so spawn after moving existing objects.
    while (this.next < 900) this.section();
    this.shield = Math.max(0, this.shield - dt);
    this.attack = Math.max(0, this.attack - dt);
    this.cooldown = Math.max(0, this.cooldown - dt);
    if ((this.punchBuffer>0 || this.punchHeld) && !this.cooldown) {
      this.attack = .30;
      this.cooldown = this.blaze>0 ? .31 : .415;
      this.punchBuffer = 0;
      this.emit('swing');
    }
    this.punchBuffer = Math.max(0, this.punchBuffer - dt);
    if (this.jumpBuffer>0 && (this.grounded || this.coyote>0 || this.airJump)) {
      const second=!this.grounded && this.coyote<=0;
      if (second) {
        this.airJump=false;
        if (this.splash>0) {this.splash=0;this.emit('clean');}
      }
      this.velocity=second?Math.max(418,this.velocity+105):490;
      this.grounded=false;
      this.coyote=this.jumpBuffer=0;
      this.emit(second?'double':'jump');
    }
    this.jumpBuffer = Math.max(0,this.jumpBuffer-dt);
    const last = this.height;
    this.velocity -= 1160*dt;
    this.height += this.velocity*dt;
    let floor = 0;
    for (const block of this.blocks) {
      if (block.x <= 9 && block.x+block.width >= -9 && last >= block.h && this.velocity <= 0) {
        floor = Math.max(floor, block.h);
      }
    }
    this.grounded = this.height <= floor;
    if (this.grounded) {
      if (this.velocity < -130) this.emit('land',0,floor);
      this.airJump = true;
      this.height = floor;
      this.velocity = 0;
      this.coyote = .09;
    } else this.coyote = Math.max(0, this.coyote - dt);
    const h = this.height;
    for(const b of this.bonuses) {
      if(Math.abs(b.x)<24 && b.h>h-10 && b.h<h+56)this.collect(b);
    }
    const attract=this.magnet>0 ? 1-Math.exp(-dt*13) : 0;
    for (const c of this.pickups) {
      if(attract && c.x*c.x+(c.h-h-26)**2 < 143*143) {
        c.x*=1-attract;
        c.h+=(h+26-c.h)*attract;
      }
      if (Math.abs(c.x)<22 && c.h>h-7 && c.h<h+53) {
        this.coins++;
        c.gone = true;
        this.emit('coin', c.x,c.h);
      }
    }
    for(const m of this.mobs) {
      this.advance(m,dt);
      this.collide(m);
      if(!this.lives)break;
    }
    for(const b of this.balls) {
      if(!this.lives)break;
      this.advanceProjectile(b,dt);
      if (this.punching && b.x>=0 && b.x<this.reach-7 && Math.abs(b.h-h-26)<21) {
        b.gone = true;
        this.emit('block',b.x,b.h);
      } else if (Math.abs(b.x)<19 && b.h>h-4 && b.h<h+48) {
        b.gone = true;
        this.hurt();
      }
    }
    prune(this.bonuses,expiredBonus);
    prune(this.blocks,expiredBlock);
    prune(this.pickups,expiredCoin);
    prune(this.mobs,expiredEnemy);
    prune(this.balls,expiredBall);
  }
}
if (typeof module !== 'undefined') module.exports = Run;
