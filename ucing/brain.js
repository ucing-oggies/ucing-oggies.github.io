// The Android app's behaviour (CatBrain.kt) in JavaScript, plus following the pointer, which only the web can do.
// No DOM here, so it runs in plain Node tests. Units are px and seconds.
export const LINES = {
  day: ['meong', 'laper', 'apa liat-liat', 'ikan asin mana?', 'minta dong', 'ngopi, bos?', 'gabut nih', 'kerja mulu'],
  night: ['ngantuk', 'belum tidur?', 'begadang mulu', 'meong...'],
  petted: ['prrr', 'lagi dong', 'nah, situ', 'enak'],
  woken: ['apaan sih', 'lagi tidur!', 'lima menit lagi'],
  landed: ['eh, santai!', 'hampir aja', 'nyawa masih delapan'],
  shooed: ['iya, iya!', 'galak amat', 'kabur!'],
};
const clamp = (v, a, b) => Math.min(Math.max(v, a), b);

export class Brain {
  constructor({ random = Math.random, hour = () => 12, calm = false } = {}) {
    Object.assign(this, { random, hour, calm, state: 'sit', x: 0, y: 0, right: true, time: 0 });
    Object.assign(this, { screenW: 0, floor: 0, w: 1, left: 3, target: 0, vx: 0, vy: 0, hiding: false, chasing: false, speech: null, pointer: null, jumpWait: 0 });
  }
  get maxX() { return Math.max(0, this.screenW - this.w); }
  get moving() { return this.state === 'walk' || this.state === 'run' || this.state === 'fall'; }
  get anim() { return this.state === 'hide' ? 'loaf' : this.state; }

  setBounds(screenW, floor, w) {
    const first = !this.screenW, rel = this.maxX ? this.x / this.maxX : 0;
    Object.assign(this, { screenW, floor, w });
    this.x = first ? this.maxX / 2 : clamp(rel * this.maxX, 0, this.maxX);
    this.target = clamp(this.target, 0, this.maxX);
    if (this.state === 'hide' || this.hiding) { this.hiding = false; this.enter('sit', 2); }
    if (this.state !== 'held' && this.state !== 'fall') this.y = floor;
    this.y = Math.min(this.y, floor);
  }

  /** Calm mode: the cat stays put. Used for reduced motion and the pause button. */
  setCalm(on) {
    this.calm = on; this.pointer = null; this.chasing = false;
    if (on && this.state !== 'held') { this.hiding = false; this.x = clamp(this.x, 0, this.maxX); this.y = this.floor; this.enter('sit', 6); }
  }

  /** The pointer or finger moved to page position px,py. */
  point(px, py) { if (!this.calm) this.pointer = { x: px, y: py, age: 0 }; }

  tick(dt) {
    this.time += dt; this.jumpWait -= dt;
    if (this.pointer && (this.pointer.age += dt) > 4) this.pointer = null;
    if (this.state === 'held') return;
    if (this.state === 'fall') return this.fall(dt);
    if (this.follow()) return;
    if (this.state === 'walk' || this.state === 'run') {
      const step = this.w * (this.state === 'run' ? 2.6 : .55) * dt, d = this.target - this.x;
      this.right = d >= 0;
      if (Math.abs(d) > step) { this.x += Math.sign(d) * step; return; }
      this.x = this.target;
      if (this.hiding) { this.hiding = false; this.right = this.x < 0; this.enter('hide', 60); }
      else if (this.chasing) { this.chasing = false; this.enter('sit', 2.5); }
      else this.next();
      return;
    }
    if ((this.left -= dt) > 0) return;
    if (this.state === 'hide') this.go('walk', this.random() * this.maxX); else this.next();
  }

  /** Steers toward the pointer. Returns true when it started a jump. A sleeping, petted or shooed cat ignores it. */
  follow() {
    const p = this.pointer;
    if (!p || this.hiding || !['walk', 'run', 'sit', 'loaf', 'meow', 'groom', 'play'].includes(this.state)) return false;
    const to = clamp(p.x - this.w / 2, 0, this.maxX), d = Math.abs(to - this.x);
    if (d > this.w * .45) {
      const s = d > this.w * 2 || (this.state === 'run' && this.chasing) ? 'run' : 'walk';
      this.target = to; this.chasing = true;
      if (this.state !== s) this.enter(s, 0);
      return false;
    }
    const above = this.y - p.y;
    if (above > 0 && above < this.w * 1.6 && this.jumpWait <= 0 && p.age < .5) {
      this.jumpWait = 5; this.chasing = false; this.enter('fall', 0);
      this.vx = 0; this.vy = -Math.sqrt(2 * 22 * this.w * Math.max(above, this.w * .4));
      return true;
    }
    return false;
  }

  fall(dt) {
    this.vy += this.w * 22 * dt; this.x += this.vx * dt; this.y += this.vy * dt;
    if (this.x < 0 || this.x > this.maxX) { this.x = clamp(this.x, 0, this.maxX); this.vx *= -.5; }
    if (this.y < 0 && this.vy < 0) this.y = this.vy = 0;
    if (Math.abs(this.vx) > this.w * .2) this.right = this.vx > 0;
    if (this.y >= this.floor) { this.y = this.floor; this.vx = this.vy = 0; this.enter('land', .45); if (this.pick(3) === 0) this.say('landed'); }
  }

  next() {
    const h = this.hour(), night = h >= 22 || h < 5;
    if (this.state === 'loaf' && this.pick(100) < (night ? 85 : 50)) return this.enter('sleep', this.range(20, night ? 120 : 50));
    if (this.state === 'sleep') return this.calm ? this.enter('sit', 3) : this.enter('stretch', 1.2);
    if (this.calm) return this.enter(this.pick(2) ? 'sit' : 'loaf', this.range(6, 15));
    const roll = this.pick(100);
    if (roll < (night ? 15 : 34)) this.go('walk', this.random() * this.maxX);
    else if (roll < (night ? 18 : 42)) this.go('run', this.x > this.maxX / 2 ? 0 : this.maxX);
    else if (roll < 58) this.enter('sit', this.range(3, 8));
    else if (roll < 68) { this.enter('meow', 1.3); this.say(night ? 'night' : 'day'); }
    else if (roll < 76) this.enter('groom', this.range(3, 6));
    else if (roll < 80) this.enter('play', this.range(2, 4));
    else this.enter('loaf', this.range(6, 15));
  }

  tap() {
    if (this.state === 'held' || this.state === 'fall') return;
    this.hiding = false;
    if (this.state === 'hide') { if (this.calm) { this.x = clamp(this.x, 0, this.maxX); return this.enter('sit', 3); } return this.go('walk', this.random() * this.maxX); }
    if (this.state === 'sleep') { this.enter('sit', 3); return this.say('woken'); }
    this.enter('purr', 2.5);
    if (this.pick(3) === 0) this.say('petted');
  }

  /** "Hus!": run to the nearer edge and stay mostly off screen for a minute. */
  shoo() {
    if (this.state === 'held' || this.state === 'fall') return;
    this.pointer = null; this.chasing = false;
    const to = this.x > this.maxX / 2 ? this.screenW - this.w * .3 : -this.w * .7;
    this.say('shooed');
    if (this.calm) { this.x = to; this.right = to < 0; return this.enter('hide', 60); }
    this.go('run', to); this.hiding = true;
  }

  grab() { this.hiding = this.chasing = false; this.pointer = null; this.vx = this.vy = 0; this.enter('held', 0); }
  drag(x, y) { if (this.state === 'held') { this.x = clamp(x, 0, this.maxX); this.y = clamp(y, 0, Math.max(0, this.floor)); } }
  release(vx, vy) {
    if (this.state !== 'held') return;
    if (this.calm) { this.y = this.floor; return this.enter('sit', 4); }
    const cap = this.w * 18;
    this.enter('fall', 0); this.vx = clamp(vx, -cap, cap); this.vy = clamp(vy, -cap, cap);
  }
  takeSpeech() { const s = this.speech; this.speech = null; return s; }

  say(k) { this.speech = LINES[k][this.pick(LINES[k].length)]; }
  pick(n) { return Math.floor(this.random() * n); }
  range(a, b) { return a + this.random() * (b - a); }
  enter(s, seconds) { this.state = s; this.time = 0; this.left = seconds; }
  go(s, to) { this.target = to; this.chasing = false; this.enter(s, 0); }
}
