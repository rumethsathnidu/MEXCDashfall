'use strict';
// World space is measured in pixels from Mr Vik's feet, with height increasing upward.
class Run {
  constructor(random = Math.random) {
    this.random = random;
    this.reset();
  }
  reset() {
    this.time = this.travel = this.coins = this.kills = 0;
    this.lives = 3;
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
    this.line(261, 87, 4);
    this.enemy(490, 1);
    this.line(578, 25, 4);
    this.platform(745, 64, 3);
    this.line(761, 89, 3);
    this.enemy(1050, 2);
    this.next = 1250;
    this.bag = [3, 7, 8, 4, 6, 5, 0];
  }
  get metres() { return Math.floor(this.travel / 10); }
  get light() {
    const t = this.time % 36;
    const a = Math.min(1, Math.max(0, Math.min((t - 6) / 9, (36 - t) / 9)));
    return a * a * (3 - 2 * a);
  }
  get punching() { return this.attack > .055 && this.attack <= .255; }
  jump() { this.jumpBuffer = .125; }
  punch() { this.punchBuffer = .14; }
  emit(type, x = 0, h = this.height) { this.events.push({type, x, h}); }
  line(x, h, count, arc = 0) {
    for (let i = 0; i < count; i++) {
      this.pickups.push({x:x + 32*i, h:h + Math.round(arc*Math.sin(Math.PI*i/(count-1)))});
    }
  }
  platform(x, h, count) { this.blocks.push({x, h, width:count*32}); }
  enemy(x, kind, h = 0) {
    this.mobs.push({x, h, kind, phase:this.random()*4, charge:0, fired:false});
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
    // Keep each encounter readable at the maximum running speed.
    const x = this.next, kind = this.nextKind();
    let pattern = Math.floor(this.random()*5);
    if (pattern === this.lastPattern) pattern = (pattern+1)%5;
    this.lastPattern = pattern;
    if (kind === 2) {
      this.enemy(x+230, kind);
      this.line(x+67, 53, 5, 49);
      this.next += 437;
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
      this.enemy(x+129, kind, 60);
      this.line(x+224, 26, 3);
      this.next += 410;
    }
  }
  hurt() {
    if (this.shield > 0 || this.lives === 0) return;
    this.lives--;
    this.shield = 1.45;
    this.emit('hurt',0,this.height+26);
    if (!this.lives) this.emit('over');
  }
  step(dt) {
    if (!this.lives) return;
    this.time += dt;
    this.speed = Math.min(204,140+this.time*.62);
    const shift = this.speed*dt;
    this.travel += shift;
    this.next -= shift;
    while (this.next < 900) this.section();
    for (const arr of [this.blocks, this.pickups, this.mobs, this.balls]) {
      for (const obj of arr) obj.x -= shift;
    }
    this.shield = Math.max(0, this.shield - dt);
    this.attack = Math.max(0, this.attack - dt);
    this.cooldown = Math.max(0, this.cooldown - dt);
    if ((this.punchBuffer>0 || this.punchHeld) && !this.cooldown) {
      this.attack = .30;
      this.cooldown = .415;
      this.punchBuffer = 0;
      this.emit('swing');
    }
    this.punchBuffer = Math.max(0, this.punchBuffer - dt);
    if (this.jumpBuffer > 0 && (this.grounded || this.coyote > 0)) {
      this.velocity = 490;
      this.grounded = false;
      this.coyote = this.jumpBuffer = 0;
      this.emit('jump');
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
      this.height = floor;
      this.velocity = 0;
      this.coyote = .09;
    } else this.coyote = Math.max(0, this.coyote - dt);
    const h = this.height;
    for (const c of this.pickups) {
      if (Math.abs(c.x)<22 && c.h>h-7 && c.h<h+53) {
        this.coins++;
        c.gone = true;
        this.emit('coin', c.x,c.h);
      }
    }
    for (const enemy of this.mobs) {
      const {x,kind} = enemy, dy = h-enemy.h;
      if (this.punching && x>=0 && x<=61 && dy<29 && dy>-43) {
        enemy.gone = true;
        this.kills++;
        this.coins += 5;
        this.emit('kill',x,enemy.h+23);
        continue;
      }
      if (kind === 2 && !enemy.fired && x<=236) {
        enemy.charge += dt;
        if (enemy.charge === dt) this.emit('charge', x,enemy.h+36);
        if (enemy.charge>=.52) {
          this.balls.push({x:x-19,h:enemy.h+32});
          enemy.fired = true;
          this.emit('fire',x-18,enemy.h+32);
        }
      }
      const top = [34,29,40,32,28,36,37,35,28][kind];
      if (Math.abs(x)<27 && dy<top && dy>-43) this.hurt();
    }
    for (const b of this.balls) {
      b.x -= 126*dt;
      if (this.punching && b.x>=0 && b.x<54 && Math.abs(b.h-h-26)<19) {
        b.gone = true;
        this.emit('block',b.x,b.h);
      } else if (Math.abs(b.x)<19 && b.h>h-4 && b.h<h+48) {
        b.gone = true;
        this.hurt();
      }
    }
    this.blocks = this.blocks.filter(b=>b.x+b.width>-260);
    this.pickups = this.pickups.filter(c=>!c.gone && c.x>-260);
    this.mobs = this.mobs.filter(m=>!m.gone && m.x>-260);
    this.balls = this.balls.filter(b=>!b.gone && b.x>-260);
  }
}
if (typeof module !== 'undefined') module.exports = Run;
