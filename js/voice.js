'use strict';
/* المعلّق والجمهور: يشتغلون في المباريات فقط */
const CASTERS = {sultan:'سلطان', haytham:'هيثم', jack:'Jack (English)', off:'بدون معلق'};
const PRI = {goal:5, longgoal:5, end:5, half:4, second:3, post:3, save:3, penalty:3, foul:2, offside:2, miss:2, welcome:2, late:2, after:1, kickoff:1, shot:1, chance:1, skill:1, attack:0, boring:0, wisdom:0, story:0, st_ice:0, st_sand:0};
const FALLBACK = {longgoal:'goal', miss:'chance', corner:'attack', penalty:'foul'};

/* مشغّل صوت مشترك. عبر Web Audio، وعند فتح اللعبة من الجهاز مباشرة (file:) عبر عنصر audio لأن المتصفح يمنع تحميل الملف */
const Sound = {
  cache:new Map(), warned:false,
  direct:location.protocol === 'file:',
  load(url){
    if (this.direct) return Promise.resolve(null);
    if (!this.cache.has(url)) this.cache.set(url, fetch(url)
      .then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
      .then(d => SFX.ctx.decodeAudioData(d))
      .catch(e => { this.cache.delete(url); this.warn(url); throw e; }));
    return this.cache.get(url);
  },
  warn(url){ if (!this.warned) { this.warned = true; toast(`ملف الصوت ناقص: ${url} — تأكد من رفع مجلد voice`); } },
  /* يشغّل جزءاً من ملف ويعيد مقبضاً: volume(v) و stop() */
  async play(url, {start=0, dur, volume=1, loop=false, ended}={}){
    if (this.direct) {
      const a = new Audio(url); let timer = 0, done = false;
      const finish = () => { if (done) return; done = true; clearTimeout(timer); a.pause(); if (ended) ended(); };
      a.loop = loop; a.volume = clamp(volume, 0, 1); a.currentTime = start;
      a.onerror = () => this.warn(url); a.onended = finish;
      await a.play();
      if (dur) timer = setTimeout(finish, dur*1000);
      return {volume:x => { a.volume = clamp(x, 0, 1); }, stop(){ done = true; clearTimeout(timer); a.pause(); }};
    }
    const buf = await this.load(url), c = SFX.ctx, s = c.createBufferSource(), g = c.createGain();
    s.buffer = buf; s.loop = loop; g.gain.value = volume; s.connect(g).connect(c.destination);
    if (ended) s.onended = ended;
    s.start(0, start, dur);
    return {volume:x => g.gain.setTargetAtTime(x, c.currentTime, .3), stop(){ s.onended = null; try { s.stop(); } catch (e) { /* انتهى */ } }};
  }
};

const Voice = {
  cur:null, pri:-1, until:0, token:0, used:{}, next:null, level:1,
  stop(){
    this.token++; this.pri = -1; this.until = 0; this.next = null;
    if (this.cur) { this.cur.stop(); this.cur = null; }
    const s = $('#say'); if (s) s.hidden = true;
  },
  /* يختار مقطعاً لم يُستخدم حتى تنتهي كل المقاطع */
  choose(key, list){
    let used = this.used[key] || (this.used[key] = []);
    if (used.length >= list.length) used = this.used[key] = [used[used.length-1]].slice(list.length > 1 ? 0 : 1);
    const free = list.map((_, i) => i).filter(i => !used.includes(i));
    const i = key.endsWith('welcome') ? free[0] : pick(free);
    used.push(i); return list[i];
  },
  on(cat){
    const cast = CASTS[SAVE.caster]; if (!cast || !SFX.ctx) return;
    const name = cast[cat] ? cat : FALLBACK[cat]; if (!name || !cast[name]) return;
    const pri = PRI[cat] === undefined ? 1 : PRI[cat], now = performance.now();
    if (now < this.until && pri <= this.pri) {
      /* الترحيب تتبعه جملة البداية */
      if (cat === 'kickoff' && this.pri === PRI.welcome) this.next = cat;
      return;
    }
    this.stop();
    const [start, text, sec] = this.choose(SAVE.caster + name, cast[name]), token = this.token;
    this.pri = pri; this.until = now + sec*1000 + 150;
    if (name === 'goal' || name === 'longgoal') this.next = 'after';
    if (name === 'welcome') this.next = 'kickoff';
    const sub = $('#say');
    const ended = () => {
      if (token !== this.token) return;
      if (sub) sub.hidden = true;
      const next = this.next; this.pri = -1; this.until = 0; this.cur = null; this.next = null;
      if (next) this.on(next);
    };
    Sound.load(`voice/${SAVE.caster}.m4a`).then(() => {
      if (token !== this.token) return null;
      this.until = performance.now() + sec*1000 + 150;
      return Sound.play(`voice/${SAVE.caster}.m4a`, {start, dur:sec, volume:SAVE.muted ? 0 : this.level*1.3, ended});
    }).then(h => {
      if (!h) return;
      if (token !== this.token) return h.stop();
      this.cur = h; if (sub) { sub.textContent = '🎙️ ' + text; sub.hidden = false; }
    }).catch(() => { if (token === this.token) { this.pri = -1; this.until = 0; } });
  },
  sync(){ if (this.cur) this.cur.volume(SAVE.muted ? 0 : this.level*1.3); }
};

const Crowd = {
  bed:null, shots:[], token:0,
  target:0,
  start(){
    this.stop(); if (!SFX.ctx) return;
    const token = this.token;
    Sound.play('voice/crowd-bed.m4a', {volume:0, loop:true}).then(h => { if (token === this.token) { this.bed = h; h.volume(this.target); } else h.stop(); }).catch(() => {});
  },
  stop(){
    this.token++;
    for (const n of [this.bed, ...this.shots]) if (n) n.stop();
    this.bed = null; this.shots = [];
  },
  /* يرتفع صوت المدرجات مع اقتراب الكرة من المرمى */
  set(v){
    this.target = SAVE.muted ? 0 : v;
    if (this.bed) this.bed.volume(this.target);
    for (const n of this.shots) n.volume(SAVE.muted ? 0 : n.level);
  },
  burst(name, level){
    if (!SFX.ctx) return;
    const token = this.token; let h = null;
    Sound.play(`voice/crowd-${name}.m4a`, {volume:SAVE.muted ? 0 : level, ended:() => { this.shots = this.shots.filter(x => x !== h); }}).then(n => {
      if (token !== this.token) return n.stop();
      h = n; h.level = level; this.shots.push(h);
    }).catch(() => {});
  }
};
