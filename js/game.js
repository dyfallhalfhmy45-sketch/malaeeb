'use strict';
/* المحرك: الكاميرا، الفيزياء، المباراة الأركيد والكلاسيك */
const W = 480, H = 270;      /* مساحة ألعاب الأركيد الفردية */
let VW = W, VH = H, SCALE = 3; /* مساحة العرض: تملأ الشاشة كاملة */
const cv = $('#cv'), ctx = cv.getContext('2d');
function applyQuality(){
  const cw = cv.clientWidth || innerWidth || W, ch = cv.clientHeight || innerHeight || H, a = cw/ch;
  if (a >= W/H) { VH = H; VW = H*a; } else { VW = W; VH = W/a; }
  const px = Math.min(cw*Math.min(devicePixelRatio || 1, SAVE.quality === 'low' ? 1 : 2), SAVE.quality === 'low' ? 1100 : 2400);
  SCALE = px/VW; cv.width = Math.round(VW*SCALE); cv.height = Math.round(VH*SCALE);
}
addEventListener('resize', () => applyQuality());
document.addEventListener('fullscreenchange', () => applyQuality());

/* ---------- المؤثرات ---------- */
const FX = {
  parts:[], shake:0, msg:'', msgT:0,
  burst(x, y, color, n=12, sp=3){
    if (SAVE.quality === 'low') n = Math.ceil(n/3);
    for (let i = 0; i < n; i++) { const a = rand(0, 7), v = rand(.3, sp); this.parts.push({x, y, vx:Math.cos(a)*v, vy:Math.sin(a)*v - 1, life:rand(15, 40), c:color, s:Math.random() < .3 ? 2.5 : 1.5}); }
    if (this.parts.length > 450) this.parts.splice(0, this.parts.length - 450);
  },
  say(m, t=90){ this.msg = m; this.msgT = t; },
  step(){
    for (const p of this.parts) { p.x += p.vx; p.y += p.vy; p.vy += .1; p.life--; }
    this.parts = this.parts.filter(p => p.life > 0);
    this.shake *= .86; if (this.msgT > 0) this.msgT--;
  },
  drawParts(){ for (const p of this.parts) { ctx.fillStyle = p.c; ctx.fillRect(p.x, p.y, p.s, p.s); } },
  drawMsg(){ if (this.msgT > 0) text(this.msg, W/2, 70, 24, '#ffcc33'); }
};
function emit(sound, x, y, color, shake=0, n=12){
  SFX.play(sound); if (color) FX.burst(x, y, color, n); FX.shake = Math.max(FX.shake, shake);
  if (shake >= 4) { rumble(0, Math.min(1, shake/9)); rumble(1, Math.min(1, shake/9)); }
  if (G.net && G.net.role === 'host') G.events.push([sound, Math.round(x), Math.round(y), color, shake, n]);
}
function text(s, x, y, size, color){
  ctx.font = `${size}px Lalezar,Tahoma,sans-serif`; ctx.textAlign = 'center'; ctx.direction = 'rtl';
  ctx.fillStyle = '#000c'; ctx.fillText(s, x+1.5, y+1.5); ctx.fillStyle = color; ctx.fillText(s, x, y);
}
function drawBall(x, y, type, t, z=0){
  ctx.fillStyle = '#0007'; ctx.beginPath(); ctx.ellipse(x, y+3, Math.max(2, 4 - z*.04), 1.8, 0, 0, 7); ctx.fill();
  const by = y - z, r = 3.6 + Math.min(2.5, z*.035);
  if (type) { ctx.fillStyle = BALLS[type].c + '66'; ctx.beginPath(); ctx.arc(x, by, r+3, 0, 7); ctx.fill(); }
  ctx.fillStyle = '#101018'; ctx.beginPath(); ctx.arc(x, by, r+.8, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, by, r, 0, 7); ctx.fill();
  ctx.fillStyle = '#222'; for (let k = 0; k < 3; k++) { const a = t*.2 + k*2.09; ctx.fillRect(x + Math.cos(a)*r*.55 - .8, by + Math.sin(a)*r*.55 - .8, 1.6, 1.6); }
}
const CRATES = {speed:['⚡','#ffd23f','سرعة!'], power:['💥','#ff5a6a','تسديد مضاعف!'], wall:['🧱','#c97b4a','حاجز أمام المرمى!'], freeze:['❄','#8fe3ff','تجميد الخصم!']};

/* ---------- التشكيلات: [العمق 0..1 من مرمانا، العرض 0..1] ---------- */
const FORMS = {
  3:[[0,.5],[.38,.5],[.28,.22]],
  5:[[0,.5],[.22,.28],[.22,.72],[.46,.5],[.6,.3]],
  7:[[0,.5],[.2,.25],[.2,.75],[.38,.5],[.45,.18],[.45,.82],[.62,.5]],
  11:[[0,.5],[.18,.14],[.15,.38],[.15,.62],[.18,.86],[.42,.14],[.36,.38],[.36,.62],[.42,.86],[.6,.38],[.6,.62]]
};

/* ---------- كائن اللعبة ---------- */
const G = {
  rec:[], replay:null, goalSeen:false,
  run:false, paused:false, over:false, net:null, events:[], raf:0, acc:0, last:0, m:null, mode:'match', opts:null, side:0,
  cam:{x:240, y:135, z:1},

  start(mode, opts={}){
    this.stop(); SFX.unlock(); clearInput();
    this.mode = mode; this.opts = opts; this.over = false; this.paused = false; this.run = true; this.side = 0;
    FX.parts = []; FX.shake = 0; FX.msgT = 0; this.events = [];
    this.rec = []; this.replay = null; this.goalSeen = false; this.quiet = 0; this.jokes = 0; Voice.stop();
    const solo = ARCADE[mode];
    if (solo) solo.init(opts); else this.initMatch(mode, opts);
    UI.enterGame(mode, opts); applyQuality();
    if (!solo) { Crowd.start(); this.call('welcome', 0); this.call('kickoff', 0); }
    SFX.play('whistle'); this.last = performance.now(); this.acc = 0;
    this.raf = requestAnimationFrame(t => this.loop(t));
  },
  stop(){ this.run = false; cancelAnimationFrame(this.raf); Voice.stop(); Crowd.stop(); },
  cycleCam(){
    SAVE.cam = {tv:'full', full:'near', near:'tv'}[SAVE.cam]; persist();
    toast({tv:'كاميرا تلفزيونية', full:'كاميرا الملعب كامل', near:'كاميرا قريبة'}[SAVE.cam]);
  },
  quit(){ this.stop(); if (this.net) Net.close(); UI.leaveGame(); },
  pause(force){
    if (this.over) return;
    this.paused = force === undefined ? !this.paused : force; clearInput();
    if (this.paused) Voice.stop();
    if (this.paused) UI.overlay(this.net ? 'القائمة (المباراة مستمرة)' : 'إيقاف مؤقت', '', [['متابعة', () => this.pause(false), 'primary'], ['ملء الشاشة', () => UI.fullscreen()], ['خروج', () => this.quit()]]);
    else UI.hideOverlay();
  },
  loop(t){
    if (!this.run) return;
    /* حركة بطيئة أثناء الشحن الخارق */
    const focus = !ARCADE[this.mode] && !this.net && this.focusPlayer();
    this.acc = Math.min(this.acc + (t - this.last) * (focus ? .45 : 1), 250); this.last = t;
    while (this.acc >= 1000/60) { this.acc -= 1000/60; this.tick(); }
    this.draw();
    if (!ARCADE[this.mode] && this.m) this.crowdLevel();
    this.raf = requestAnimationFrame(n => this.loop(n));
  },
  tick(){
    const guest = this.net && this.net.role === 'guest';
    if (this.over || (this.paused && !this.net)) return;
    const solo = ARCADE[this.mode];
    if (guest) { Net.sendInput(this.paused ? NOINPUT() : readInput(0, true)); FX.step(); if (this.replay) this.stepReplay(); else this.trackGoal(); return; }
    if (solo) solo.step();
    else {
      if (this.replay) this.stepReplay();
      else { this.stepMatch(); this.trackGoal(); if (!this.over && !this.m.goalT) this.chatter(); }
      if (this.net) Net.sendState();
    }
    FX.step();
  },
  draw(){
    ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0); ctx.imageSmoothingEnabled = true;
    const sx = FX.shake > .4 ? rand(-FX.shake, FX.shake) : 0, sy = FX.shake > .4 ? rand(-FX.shake, FX.shake) : 0;
    const solo = ARCADE[this.mode];
    const ox = (VW-W)/2, oy = (VH-H)/2;
    if (solo) {
      ctx.fillStyle = this.mode === 'crossbar' ? '#16213f' : STADIUMS[SAVE.stadium].g2; ctx.fillRect(0, 0, VW, VH);
      if (this.mode === 'crossbar') { ctx.fillStyle = STADIUMS[SAVE.stadium].g1; ctx.fillRect(0, oy+232, VW, VH); }
      ctx.save(); ctx.translate(ox + sx, oy + sy); solo.draw(); FX.drawParts(); FX.drawMsg(); ctx.restore();
    } else {
      if (this.replay) this.drawReplay(sx, sy);
      else { this.drawMatch(sx, sy); ctx.save(); ctx.translate((VW-W)/2, 0); if (!this.m.long || !this.m.goalT) FX.drawMsg(); ctx.restore(); }
      this.drawShout();
    }
  },

  /* ================= المعلق والجمهور ================= */
  call(cat, team=0){
    const m = this.m; if (!m || ARCADE[this.mode]) return;
    if (!['boring','wisdom','attack','story','st_ice','st_sand','late','second'].includes(cat)) this.quiet = 0;
    if (cat === 'goal' || cat === 'longgoal') Crowd.burst('cheer', .8);
    if (cat === 'end') Crowd.burst('champ', .65);
    Voice.on(cat);
    if (this.net && this.net.role === 'host') this.events.push(['@', cat, team]);
  },
  /* وقت الهدوء: يعلّق على الهجمة أو يذب أو يحكي، ويتابع مراحل المباراة */
  chatter(){
    const m = this.m, p = m.p[m.ball.owner];
    this.quiet++;
    if (m.classic && m.half === 2 && !m.secondSaid && !m.freeze) { m.secondSaid = true; this.call('second', 0); }
    else if (m.classic && m.half === 2 && !m.lateSaid && m.clock >= 82) { m.lateSaid = true; this.call('late', 0); }
    else if (p && this.quiet % 420 === 0 && Math.abs(p.x - this.oppX(p.team)) < (m.F.r - m.F.x)*.32) this.call(this.quiet % 840 ? 'chance' : 'attack', p.team);
    else if (this.quiet > 900) {
      const place = {ice:'st_ice', desert:'st_sand', snow:'st_ice'}[this.opts.stadium || SAVE.stadium];
      this.call(place && this.jokes % 4 === 0 ? place : ['boring','wisdom','attack','story'][this.jokes % 4], p ? p.team : 0);
      this.jokes++; this.quiet = 200;
    }
  },
  crowdLevel(){
    const m = this.m, F = m.F, b = m.ball, d = Math.min(Math.abs(b.x - F.x), Math.abs(b.x - F.r)) / (F.r - F.x);
    Crowd.set(this.over || this.paused ? .04 : m.goalT ? .12 : .07 + .45*clamp(1 - d/.3, 0, 1));
    Voice.sync();
  },

  /* ================= تسجيل اللقطات وإعادة الهدف ================= */
  trackGoal(){
    const m = this.m; if (!m || this.over) return;
    this.rec.push({t:m.t, goalT:m.goalT, net:[...m.net], ball:{...m.ball}, p:m.p.map(p => ({...p}))});
    if (this.rec.length > 200) this.rec.shift();
    if (!m.goalT) { this.goalSeen = false; return; }
    if (!this.goalSeen) { this.goalSeen = true; this.replayed = false; if (m.long && SAVE.caster === 'off') SFX.shout(); }
    /* بعد لحظة احتفال قصيرة تبدأ الإعادة (الهدف البعيد يأخذ وقته للصيحة) */
    if (!this.replayed && m.goalT <= (m.long ? 80 : 125) && this.rec.length > 40) {
      this.replayed = true; this.replay = {frames:this.rec.slice(-190), i:0, skipHeld:true}; FX.parts = []; FX.msgT = 0;
    }
  },
  stepReplay(){
    const r = this.replay, f = Math.floor(r.i);
    r.i += .55;
    const n = Math.floor(r.i);
    if (n !== f && r.frames[n]) {
      const a = r.frames[n-1], b = r.frames[n];
      if (a && Math.hypot(b.ball.vx, b.ball.vy) - Math.hypot(a.ball.vx, a.ball.vy) > 2) SFX.play('hard');
      if (a && !a.goalT && b.goalT) { SFX.play('goal'); FX.shake = 6; }
    }
    /* التخطي بزر التسديد أو التمرير */
    const inp = readInput(0, this.opts.opp !== 'local'), two = this.opts.opp === 'local' ? readInput(1, false) : NOINPUT();
    const press = inp.shoot || inp.pass || two.shoot || two.pass;
    if ((press && !r.skipHeld && r.i > 15) || r.i >= r.frames.length) { this.replay = null; this.rec = []; }
    r.skipHeld = press;
  },
  drawReplay(sx, sy){
    const m = this.m, r = this.replay, frame = r.frames[Math.min(r.frames.length-1, Math.floor(r.i))];
    const keep = {t:m.t, goalT:m.goalT, net:m.net, ball:m.ball, p:m.p};
    Object.assign(m, {t:frame.t, goalT:frame.goalT, net:frame.net, ball:frame.ball, p:frame.p});
    if (r.i < 1) this.cam = {x:frame.ball.x, y:frame.ball.y, z:VW/520};
    this.drawMatch(sx, sy);
    Object.assign(m, keep);
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, VW, 22); ctx.fillRect(0, VH-22, VW, 22);
    ctx.fillStyle = Math.floor(r.i/8) % 2 ? '#ff2d55' : '#ff8aa0'; ctx.beginPath(); ctx.arc(VW-22, 36, 5, 0, 7); ctx.fill();
    ctx.save(); ctx.translate(VW - 60, 0); text('إعادة', 0, 42, 18, '#fff'); ctx.restore();
    ctx.save(); ctx.translate(VW/2, 0); text('اضغط تسديد أو تمرير للتخطي', 0, VH-7, 11, '#fff'); ctx.restore();
  },
  /* عبارة قووول للأهداف البعيدة */
  drawShout(){
    const m = this.m; if (!m.long || (!m.goalT && !this.replay)) return;
    const k = this.replay ? 1 : Math.min(1, (170 - m.goalT)/18), pulse = 1 + Math.sin(performance.now()/90)*.06;
    ctx.save(); ctx.translate(VW/2, this.replay ? 62 : VH*.4); ctx.rotate(-.06); ctx.scale(k*pulse, k*pulse);
    ctx.font = `${this.replay ? 34 : 72}px Lalezar,Tahoma`; ctx.textAlign = 'center'; ctx.direction = 'rtl'; ctx.lineJoin = 'round';
    ctx.lineWidth = this.replay ? 5 : 10; ctx.strokeStyle = '#14101f'; ctx.strokeText('قوووووووول!', 0, 0); ctx.fillStyle = '#c6ff00'; ctx.fillText('قوووووووول!', 0, 0);
    if (!this.replay) { ctx.font = '22px Lalezar,Tahoma'; ctx.lineWidth = 5; ctx.strokeText(`صاروخ من ${m.long} متر`, 0, 32); ctx.fillStyle = '#fff'; ctx.fillText(`صاروخ من ${m.long} متر`, 0, 32); }
    ctx.restore();
  },

  /* ================= المباراة ================= */
  initMatch(mode, o){
    const classic = mode === 'classic', size = classic ? (o.size || 11) : 3;
    const big = classic ? {5:[640,380], 7:[800,470], 11:[1040,660]}[size] : [432, 232];
    const F = classic ? {x:40, y:44, r:40+big[0], b:44+big[1]} : {x:24, y:26, r:456, b:258};
    const gh = classic ? 46 : 34, cy = (F.y+F.b)/2;
    let looks;
    if (classic) {
      const mine = o.teams ? o.teams[0] : findTeam(o.lg, o.team), opp = o.teams ? o.teams[1] : findTeam(o.olg, o.oppTeam);
      let b = {...opp};
      if (colorDist(mine.a, b.a) < 110) b = {...b, a:opp.b, b:opp.a};
      if (colorDist(mine.a, b.a) < 110) b = {...b, a:'#22d3ee', b:'#111111'};
      looks = [{kit:{...mine, gk:'#39d353'}, style:SAVE.style, ball:SAVE.ball, name:mine.n, r:mine.r},
               {kit:{...b, gk:'#ff8c1a'}, style:(o.oppLook && o.oppLook.style) || 'classic', ball:'fire', name:opp.n, r:opp.r}];
    } else {
      const opp = o.oppLook || {kit:(SAVE.kit + 1 + Math.floor(rand(0, KITS.length-1))) % KITS.length, style:pick(Object.keys(STYLES))};
      looks = [{kit:SAVE.kit, style:SAVE.style, ball:SAVE.ball, name:'أنت'}, {ball:'fire', name:'الخصم', ...opp}];
    }
    this.m = {
      classic, size, F, gh, cy, cx:(F.x+F.r)/2, stadium:o.stadium || SAVE.stadium, t:0, score:[0,0], looks,
      time:mode === 'sudden' ? 15 : 120, clock:0, half:1, added:Math.ceil(rand(0, 3)), flip:1, round:1, speed:1, golden:false,
      freeze:70, beats:0, longCount:0, shot:null, long:0, restart:null, goalT:0, scorer:-1, offside:null, net:[0,0],
      crates:[], crateT:360, walls:[], blocks:[], shells:[], cannonT:200,
      ball:{x:0, y:0, z:0, vx:0, vy:0, vz:0, spin:0, owner:-1, lock:0, type:'', last:0},
      stats:{shots:[0,0], poss:[0,0], fouls:[0,0], corners:[0,0]},
      p:[], ctl:[1, size+1]
    };
    const m = this.m;
    if (o.ch) { m.time = o.ch.time; if (o.ch.start) m.score = [...o.ch.start]; }
    for (let team = 0; team < 2; team++) for (let role = 0; role < size; role++)
      m.p.push({team, role, x:0, y:0, vx:0, vy:0, fx:team ? -1 : 1, fy:0, frame:0, charge:0, over:0, hold:0, slide:0, stun:0, cd:0,
        speed:0, power:0, energy:0, stam:1, trick:0, tt:0, tdur:1, kick:0, jz:0, jv:0, combo:0, comboT:0, skillT:0, seed:(team*11 + role*7 + 3) % 97, prev:NOINPUT()});
    this.kickoff(0);
    this.cam = {x:m.cx, y:m.cy, z:1.2, snap:true};
    if (mode === 'chaos') this.buildBlocks();
  },
  dir(team){ return (team ? -1 : 1) * this.m.flip; },
  ownX(team){ return this.dir(team) > 0 ? this.m.F.x : this.m.F.r; },
  oppX(team){ return this.dir(team) > 0 ? this.m.F.r : this.m.F.x; },
  home(p){
    const m = this.m, F = m.F, [d, w] = FORMS[m.size][p.role];
    return {x:this.ownX(p.team) + this.dir(p.team) * (14 + d*(F.r-F.x)*.66), y:F.y + w*(F.b-F.y)};
  },
  kickoff(team){
    const m = this.m;
    for (const p of m.p) {
      const h = this.home(p), dir = this.dir(p.team);
      p.x = dir > 0 ? Math.min(h.x, m.cx-14) : Math.max(h.x, m.cx+14); p.y = h.y;
      p.vx = p.vy = 0; p.slide = p.stun = p.charge = p.over = p.hold = 0; p.fx = dir; p.fy = 0;
    }
    const ti = team*m.size + (m.size > 7 ? m.size-1 : 1), k = m.p[ti];
    k.x = m.cx - this.dir(team)*10; k.y = m.cy;
    Object.assign(m.ball, {x:m.cx, y:m.cy, z:0, vx:0, vy:0, vz:0, spin:0, owner:-1, lock:0, type:''});
    m.ctl = [1, m.size+1]; m.ctl[team] = ti; m.shot = null; m.long = 0; m.restart = null; m.offside = null; m.freeze = 60;
  },
  buildBlocks(){
    this.m.blocks = [];
    for (const x of [150, 322]) for (const y of [50, 66, 82, 190, 206, 222]) this.m.blocks.push({x, y, w:9, h:15, hp:2});
  },
  /* من يتحكم به البشر؟ */
  humanInput(team){
    const o = this.opts;
    if (o.opp === 'online') {
      if (team === this.side) return this.paused ? NOINPUT() : readInput(0, true);
      return this.net ? Net.remote : null;
    }
    if (o.opp === 'local') return team === 0 ? (this.paused ? NOINPUT() : readInput(0, false)) : readInput(1, false);
    return team === this.side ? (this.paused ? NOINPUT() : readInput(0, true)) : null;
  },
  /* اللاعب البشري في وضع الشحن الخارق (للكاميرا) */
  focusPlayer(){
    const m = this.m; if (!m) return null;
    return m.p.find(p => p.over > 0) || null;
  },
  stepMatch(){
    const m = this.m, b = m.ball, st = STADIUMS[m.stadium];
    m.t++;
    m.net[0] *= .93; m.net[1] *= .93;
    if (m.freeze > 0) { m.freeze--; return; }
    if (m.goalT > 0) { this.celebrate(); return; }
    const inputs = [this.humanInput(0), this.humanInput(1)];
    this.autoSwitch();
    for (let i = 0; i < m.p.length; i++) {
      const p = m.p[i], h = inputs[p.team];
      if (h && p.role === 0 && b.owner === i) m.ctl[p.team] = i;
      const mine = h && i === m.ctl[p.team];
      this.stepPlayer(p, i, mine ? h : this.ai(p, i), st, !!mine);
    }
    /* تبديل اللاعب بزر التمرير عند عدم امتلاك الكرة */
    for (let team = 0; team < 2; team++) {
      const h = inputs[team]; if (!h) continue;
      const cur = m.p[m.ctl[team]];
      const teamHas = m.p[b.owner] && m.p[b.owner].team === team;
      if (h.pass && !cur.prevSwitch && !teamHas && !m.restart) m.ctl[team] = this.nearest(team, m.ctl[team]);
      for (const p of m.p) if (p.team === team) p.prevSwitch = h.pass;
    }
    this.collidePlayers();
    if (m.restart) this.stepRestart(); else this.stepBall(st);
    if (!m.classic) this.stepItems();
    if (m.p[b.owner]) m.stats.poss[m.p[b.owner].team]++;
    this.stepClock();
  },
  stepClock(){
    const m = this.m;
    if (this.mode === 'sudden') {
      m.time -= 1/60;
      if (m.time <= 0) { FX.say('انتهى وقت الهجمة!'); emit('whistle', 0, 0, ''); this.nextRound(m.round % 2); }
      return;
    }
    if (this.opts.ch) {
      const c = this.opts.ch;
      m.time -= 1/60;
      if (m.time <= 0 || (c.goals && m.score[0] >= c.goals) || (c.long && m.longCount >= c.long) || (c.beats && m.beats >= c.beats)) this.finish();
      return;
    }
    if (!m.classic) {
      m.time -= 1/60;
      if (m.time <= 0) {
        if (m.score[0] === m.score[1] && !m.golden) { m.golden = true; m.time = 45; FX.say('الهدف الذهبي!', 120); emit('whistle', 0, 0, ''); }
        else this.finish();
      }
      return;
    }
    /* 90 دقيقة لعب مضغوطة في المدة المختارة */
    m.clock += 90 / ((this.opts.len || 6) * 60) / 60;
    const end = m.half * 45 + m.added;
    if (m.clock < end) return;
    if (m.ball.z > 2 || Math.hypot(m.ball.vx, m.ball.vy) > 4) return; // لا يصفر والتسديدة في الطريق
    emit('whistle', 0, 0, '');
    if (m.half === 1) {
      m.half = 2; m.clock = 45; m.flip = -1; m.added = Math.ceil(rand(1, 4));
      for (const p of m.p) p.stam = 1;
      this.call('half', 0); this.kickoff(1); m.freeze = 180; FX.say('الشوط الثاني — تبديل المرمى', 170);
    } else this.finish();
  },
  nextRound(kick){
    const m = this.m; m.round++;
    m.speed = Math.min(1.5, 1 + (m.round-1)*.07); m.time = Math.max(6, 15 - (m.round-1));
    this.kickoff(kick);
  },
  nearest(team, except=-1){
    const m = this.m, b = m.ball;
    let best = -1, d = 1e9;
    for (let i = team*m.size + 1; i < (team+1)*m.size; i++) {
      if (i === except || m.p[i].stun) continue;
      const n = Math.hypot(m.p[i].x - (b.x + b.vx*14), m.p[i].y - (b.y + b.vy*14));
      if (n < d) { d = n; best = i; }
    }
    return best < 0 ? except : best;
  },
  autoSwitch(){
    const m = this.m, b = m.ball, own = m.p[b.owner];
    for (let team = 0; team < 2; team++) {
      if (own && own.team === team && own.role) m.ctl[team] = b.owner;
      else if (m.t % 30 === 0 && !m.p[m.ctl[team]].charge && !m.restart) {
        const n = this.nearest(team), d = i => Math.hypot(m.p[i].x-b.x, m.p[i].y-b.y);
        if (n >= 0 && d(n) < d(m.ctl[team]) - 60) m.ctl[team] = n;
      }
    }
  },
  stepPlayer(p, i, inp, st, human){
    const m = this.m, b = m.ball, F = m.F, has = b.owner === i;
    if (p.stun > 0) p.stun--; if (p.cd > 0) p.cd--; if (p.speed > 0) p.speed--; if (p.power > 0) p.power--;
    if (p.trick > 0 && --p.tt <= 0) p.trick = 0;
    if (p.kick > 0) p.kick--; if (p.comboT > 0 && --p.comboT === 0) p.combo = 0;
    /* قفز وسقوط بالجاذبية */
    if (p.jz > 0 || p.jv > 0) { p.jz += p.jv; p.jv -= .22; if (p.jz <= 0) { if (p.jv < -1.6) FX.burst(p.x, p.y+7, '#ffffff66', 4, 1); p.jz = 0; p.jv = 0; } }
    const moving = Math.hypot(inp.x, inp.y);
    /* اللياقة: الركض يستنزفها والوقوف يعيدها */
    const sprint = inp.sprint && moving > .3 && p.stam > .05;
    p.stam = clamp(p.stam + (sprint ? -.0045 : moving < .2 ? .004 : .0016), 0, 1);
    const rating = m.classic ? (m.looks[p.team].r - 80) / 250 : 0;
    const perk = p.team === 0 && this.opts.opp === 'bot' ? SAVE.village.academy*.02 : 0;
    let max = (p.role === 0 ? 2.15 : 1.6 + perk) * (1 + rating) * m.speed * (p.speed ? 1.45 : 1);
    if (sprint) max *= 1.38;
    if (p.stam < .2) max *= .82;
    if (!human && this.opts.opp === 'bot' && p.team !== this.side) max *= .8 + (this.opts.diff || 2)*.046;
    if (has) max *= .9;
    if (p.slide > 0) { p.slide--; p.vx *= .945; p.vy *= .945; if (p.slide % 4 === 0) FX.burst(p.x, p.y+6, m.classic ? '#3f7d3f' : '#ffcc33', 3, 1.5); }
    else if (p.stun > 0 || p.hold) { p.vx *= .86; p.vy *= .86; }
    else {
      /* قصور ذاتي: تسارع تدريجي وتباطؤ عند تغيير الاتجاه */
      const tx = inp.x*max, ty = inp.y*max, turn = (tx*p.vx + ty*p.vy) < 0 ? .09 : moving > .2 ? .13 : .2;
      p.vx += (tx - p.vx) * turn * st.grip; p.vy += (ty - p.vy) * turn * st.grip;
      /* انزلاق القدم عند الانعطاف الحاد يثير الغبار */
      if (turn === .09 && Math.hypot(p.vx, p.vy) > 1.3 && m.t % 4 === 0) FX.burst(p.x, p.y+7, '#d8d2c0aa', 3, 1);
    }
    if (moving > .2 && !p.stun && !p.slide) { p.fx = inp.x/moving; p.fy = inp.y/moving; }
    p.x = clamp(p.x + p.vx, F.x-10, F.r+10); p.y = clamp(p.y + p.vy, F.y-8, F.b+8);
    const v = Math.hypot(p.vx, p.vy);
    p.frame += v * .1;
    if (sprint && m.t % 9 === 0) FX.burst(p.x - p.fx*6, p.y+7, '#ffffff66', 2, .6);
    if (p.stam < .35 && v < .6 && m.t % 40 === i % 40) FX.burst(p.x + p.fx*6, p.y-9, '#ffffff88', 3, .4); // لهاث
    if (m.restart && m.restart.taker !== i) return void (p.prev = {...inp});
    /* المهارات: ضغطة = حسب الاتجاه، ضغط مطول بلا اتجاه = تنطيط */
    if (has && !p.stun && !m.restart) {
      const rs = Math.hypot(inp.sx || 0, inp.sy || 0) > .4;
      if (inp.skill) p.skillT++;
      if (p.skillT === 16 && moving < .3 && !rs) this.doTrick(p, i, inp, 'juggle');
      else if (inp.skill && !p.prev.skill && (moving > .3 || rs)) this.doTrick(p, i, rs ? {...inp, x:inp.sx, y:inp.sy} : inp);
      else if (!inp.skill && p.skillT > 0 && p.skillT < 16 && moving <= .3 && !rs && !p.trick) this.doTrick(p, i, inp);
      if (!inp.skill) p.skillT = 0;
    } else p.skillT = 0;
    if (inp.slide && !p.prev.slide && !p.cd && !p.stun && !m.restart) {
      if (has) this.doTrick(p, i, inp);
      else { p.slide = 24; p.cd = 65; p.vx = p.fx*3.9; p.vy = p.fy*3.9; p.stam = Math.max(0, p.stam-.1); emit('slide', p.x, p.y, '#cfd8c0', 0, 8); }
    }
    if (has) {
      /* التسديد: شحن، ثم شحن خارق يقرّب الكاميرا */
      if (inp.shoot && !p.stun) {
        if (p.charge < 1) p.charge = Math.min(1, p.charge + 1/45);
        else if (human) {
          p.over = Math.min(1.6, p.over + 1/55); p.hold = 1;
          if (p.over > .2 && m.t % 5 === 0) FX.burst(p.x + rand(-8, 8), p.y + 6, BALLS[m.looks[p.team].ball].c, 3, 1.4);
          if (p.over >= 1.6) this.shoot(p, i, inp);
        }
      } else if (p.charge > 0) this.shoot(p, i, inp);
      /* التمرير: ضغطة = أرضية، مطولة = عالية */
      if (b.owner === i) {
        if (inp.pass) p.passT = (p.passT || 0) + 1;
        if ((!inp.pass && p.passT) || p.passT > 28) { this.pass(p, i, p.passT > 15, inp); p.passT = 0; }
      }
    } else { p.charge = p.over = p.hold = p.passT = 0; }
    p.prev = {x:inp.x, y:inp.y, shoot:inp.shoot, pass:inp.pass, slide:inp.slide, skill:inp.skill};
  },
  /* حركات التدبيل: 1 مقص 2 قوس قزح 3 دوامة 4 إلاستيكو 5 سحبة 6 كوبري 7 تنطيط 8 خداع جسم */
  doTrick(p, i, inp, forced){
    const m = this.m, b = m.ball, mag = Math.hypot(inp.x, inp.y);
    if (p.cd > 0 || (p.trick && p.tt > 8)) return;
    const along = mag > .3 ? (inp.x*p.fx + inp.y*p.fy)/mag : 0;
    const side = (p.fx*inp.y - p.fy*inp.x) >= 0 ? 1 : -1, nx = -p.fy*side, ny = p.fx*side;
    const front = m.p.find(q => q.team !== p.team && q.role && !q.stun && Math.hypot(q.x-p.x, q.y-p.y) < 34 && (q.x-p.x)*p.fx + (q.y-p.y)*p.fy > 8);
    let type, name, dur = 28, reach = 30, chance = .65;
    if (forced === 'juggle') { type = 7; name = 'تنطيط'; dur = 100; reach = 0; }
    else if (mag <= .3) { type = p.combo % 2 ? 8 : 1; name = type === 1 ? 'المقص' : 'خداع الجسم'; reach = 36; p.vx += p.fx*1.2; p.vy += p.fy*1.2; }
    else if (along > .6 && front) { type = 6; name = 'كوبري'; chance = .8; reach = 0; }
    else if (along > .6) { type = 2; name = 'قوس قزح'; b.z = 6; b.vz = 2.8; p.vx += p.fx*3.2; p.vy += p.fy*3.2; }
    else if (along < -.6) { type = 5; name = 'السحبة'; p.vx = -p.fx*2.6; p.vy = -p.fy*2.6; reach = 32; }
    else if (inp.sprint) { type = 4; name = 'إلاستيكو'; chance = .75; p.vx += nx*3 + p.fx*2; p.vy += ny*3 + p.fy*2; }
    else { type = 3; name = 'الدوامة'; p.vx += nx*3.4 + p.fx; p.vy += ny*3.4 + p.fy; }
    p.trick = type; p.tt = p.tdur = dur; p.cd = type === 7 ? 20 : 24; p.stam = Math.max(0, p.stam - .045);
    let beaten = false;
    if (type === 6) {
      if (Math.random() < chance) {
        /* الكرة تمر بين قدمي المدافع واللاعب ينطلق خلفها */
        beaten = true; front.stun = 34; this.release(i, p.fx*4.4, p.fy*4.4, 0, 0, ''); b.lock = 24; p.trick = 6; p.tt = p.tdur = dur; p.kick = 0;
        p.vx = p.fx*3 - p.fy*1.6; p.vy = p.fy*3 + p.fx*1.6;
      } else this.release(i, p.fx*2.4 + rand(-1, 1), p.fy*2.4 + rand(-1, 1), .5, 0, '');
    } else if (reach) for (const q of m.p) if (q.team !== p.team && q.role && !q.stun && Math.hypot(q.x-p.x, q.y-p.y) < reach && Math.random() < chance) { q.stun = 34; q.slide = 0; q.vx += p.fx*.5 - p.vx*.4; q.vy += p.fy*.5 - p.vy*.4; beaten = true; }
    p.combo = p.comboT ? p.combo + 1 : 1; p.comboT = 100;
    p.energy = Math.min(100, p.energy + (beaten ? 30 : 7) + p.combo*3);
    if (beaten) { if (p.team === this.side) m.beats = (m.beats || 0) + 1; this.call('skill', p.team); name += type === 6 ? '!' : ' · عدّاه!'; if (p.team === this.side || this.opts.opp === 'local') earn(3); }
    if (p.combo > 1) name += ` ×${p.combo}`;
    if (i === m.ctl[p.team] && (p.team === this.side || this.opts.opp !== 'bot')) FX.say(name, 45);
    emit('power', p.x, p.y, beaten ? '#c6ff00' : '#ffffff', beaten ? 3 : 0, beaten ? 18 : 5);
  },
  release(i, vx, vy, vz, spin, type){
    const b = this.m.ball;
    Object.assign(b, {owner:-1, lock:14, last:i, vx, vy, vz, spin, type, top:vz > 1.8 ? -.7 : .5, knuckle:0});
    this.m.p[i].kick = 14; this.m.p[i].trick = 0;
    this.m.restart = null;
  },
  shoot(p, i, inp){
    const m = this.m, b = m.ball, c = p.charge, over = p.over, gx = this.oppX(p.team) + this.dir(p.team)*10;
    const dir = this.dir(p.team);
    let ax = p.fx, ay = p.fy;
    const dist = Math.hypot(gx - p.x, m.cy - p.y);
    if (ax*dir > .2 && dist < (m.classic ? 420 : 500)) {
      const ty = m.cy + clamp(inp.y, -1, 1) * (m.gh - 7), n = Math.hypot(gx-p.x, ty-p.y); ax = (gx-p.x)/n; ay = (ty-p.y)/n;
    }
    /* خطأ بسيط يزيد مع التعب والإفراط في الشحن */
    const err = (1 - p.stam)*.07 + (over > 1.2 ? .22 : .015), a = rand(-err, err);
    [ax, ay] = [ax*Math.cos(a) - ay*Math.sin(a), ax*Math.sin(a) + ay*Math.cos(a)];
    let v = (3.4 + c*3.8 + Math.min(over, 1.2)*2.2) * (p.power ? 1.35 : 1) * m.speed * (m.classic ? 1.12 : 1);
    let type = '';
    if (over > .35 || (c >= .98 && p.energy >= 100) || (!m.classic && c >= .98)) { type = m.looks[p.team].ball; p.energy = 0; if (type === 'speed') v *= 1.25; }
    const vz = over > 1.2 ? 4.2 : over > .35 ? 1.2 : c*c*2.1;
    const spin = c > .25 ? clamp((ax*p.fy - ay*p.fx) * .08, -.045, .045) : 0;
    this.release(i, ax*v, ay*v, vz, spin, type);
    if (over > .5 && Math.abs(spin) < .012) b.knuckle = 1;
    m.shot = {team:p.team, x:p.x, y:p.y};
    if (dist < (m.F.r - m.F.x)*.45 && c > .3) this.call('shot', p.team);
    /* الحائط يقفز أمام التسديدة */
    for (const q of m.p) if (q.team !== p.team && q.role && !q.jz && !q.stun && Math.hypot(q.x-p.x, q.y-p.y) < 70 && Math.random() < .55) { q.jv = 2.3; q.jz = .1; }
    p.charge = p.over = p.hold = 0; m.stats.shots[p.team]++; m.offside = null;
    emit(c > .65 ? 'hard' : 'kick', b.x, b.y, type ? BALLS[type].c : '#ffffff', over > .35 ? 8 : c > .65 ? 4 : 0, over > .35 ? 30 : 6);
  },
  pass(p, i, lofted, inp){
    const m = this.m, b = m.ball;
    let best = null, score = -1e9;
    for (const q of m.p) if (q.team === p.team && q !== p) {
      const dx = q.x-p.x, dy = q.y-p.y, d = Math.hypot(dx, dy) || 1;
      const s = (dx*p.fx + dy*p.fy)/d*130 - Math.abs(d - (lofted ? 250 : 110))*.18 - (q.role ? 0 : 60);
      if (s > score) { score = s; best = q; }
    }
    let tx = best.x + best.vx*16 - p.x, ty = best.y + best.vy*16 - p.y;
    const d = Math.hypot(tx, ty) || 1;
    let v = clamp(d*.022 + 1.2, 2.6, 6.2), vz = 0;
    if (lofted) { vz = clamp(d*.012, 2, 4); v = clamp(d / (2*vz/.14) * 1.12, 1.8, 6.5); }
    if (m.classic && m.size > 5 && !m.restart) this.markOffside(p);
    this.release(i, tx/d*v, ty/d*v, vz, 0, '');
    if (best.role) m.ctl[p.team] = m.p.indexOf(best);
    p.charge = 0; emit('kick', b.x, b.y, '');
  },
  markOffside(p){
    const m = this.m, dir = this.dir(p.team), deep = q => q.x*dir;
    const line = m.p.filter(q => q.team !== p.team).map(deep).sort((a, c) => c-a)[1];
    const limit = Math.max(line, m.ball.x*dir, m.cx*dir);
    m.offside = {team:p.team, list:m.p.map((q, i) => q.team === p.team && q !== p && deep(q) > limit + 6 ? i : -1).filter(i => i >= 0)};
  },
  ai(p, i){
    const m = this.m, b = m.ball, F = m.F, diff = p.team === this.side || this.opts.opp !== 'bot' ? 3 : (this.opts.diff || 2), out = NOINPUT();
    const dir = this.dir(p.team), own = this.ownX(p.team), gx = this.oppX(p.team), gh = m.gh;
    const go = (tx, ty, s=1) => { const dx = tx-p.x, dy = ty-p.y, d = Math.hypot(dx, dy); if (d > 6) { out.x = dx/d*s; out.y = dy/d*s; } };
    if (m.restart) {
      if (m.restart.taker === i) {
        out.x = dir; if (m.restart.type === 'penalty') { out.y = p.rnd > .5 ? .8 : -.8; }
        else if (m.restart.type === 'corner' || m.restart.type === 'throw') { out.x = m.cx > p.x ? .5 : -.5; out.y = m.cy > p.y ? 1 : -1; }
        const t = m.restart.t;
        if (m.restart.type === 'penalty') out.shoot = t > 50 && t < 74;
        else out.pass = t > 55 && t < (m.restart.type === 'corner' ? 75 : 60);
        return out;
      }
      const h = this.home(p), r = m.restart;
      if (r.type === 'corner' && p.role && p.role > m.size/2 - 2) go(this.oppX(r.team) - this.dir(r.team)*(40 + (p.role%3)*22), m.cy + ((p.role%5)-2)*24);
      else if (p.team !== r.team && Math.hypot(p.x-r.x, p.y-r.y) < 55) go(p.x + (p.x-r.x), p.y + (p.y-r.y));
      else if (p.role) go(h.x + (r.x - m.cx)*.45, h.y + (r.y - m.cy)*.3, .8);
      return out;
    }
    const foes = m.p.filter(q => q.team !== p.team);
    if (b.owner === i) {
      if (p.role === 0) { out.x = dir; out.pass = (m.t % 50) < 20; return out; }
      const dist = Math.abs(gx - p.x);
      const foe = foes.find(q => Math.hypot(q.x-p.x, q.y-p.y) < 30 && (q.x-p.x)*dir > -6);
      go(gx, clamp(p.y + (m.cy - p.y)*.5 + Math.sin(m.t/40 + i)*30, F.y+20, F.b-20));
      out.sprint = !foe && p.stam > .4 && diff > 1;
      if ((dist < 110 + diff*14 && Math.abs(p.y - m.cy) < 120) || p.charge > 0) {
        go(gx, m.cy + (Math.sin(i + (m.t/90|0)) > 0 ? gh*.7 : -gh*.7));
        out.shoot = p.charge < .35 + diff*.09;
      } else if (foe && diff > 2 && !p.cd && Math.random() < .012*diff) { out.skill = true; return out; }
      else if (foe && diff > 1 && m.t % 24 < 6 && m.p.some(q => q.team === p.team && q !== p && q.role && (q.x-p.x)*dir > -30)) out.pass = true;
      else if (foe) out.y = p.y < foe.y ? -1 : 1;
      return out;
    }
    if (p.role === 0) {
      const boxX = m.classic ? 90 : 70, near = Math.abs(b.x - own) < boxX && Math.abs(b.y - m.cy) < boxX && b.owner < 0 && b.z < 20;
      if (near) { go(b.x, b.y); out.sprint = true; }
      else go(own + dir*14, clamp(b.y + b.vy*diff*2.5, m.cy-gh+8, m.cy+gh-8), .85 + diff*.03);
      return out;
    }
    const owner = m.p[b.owner], h = this.home(p);
    /* الأقرب فقط (واثنان في الملعب الكبير) يضغطان على الكرة */
    const d = q => Math.hypot(q.x-b.x, q.y-b.y);
    let closer = 0; for (const q of m.p) if (q.team === p.team && q !== p && q.role && d(q) < d(p)) closer++;
    const chase = closer < (owner && owner.team === p.team ? 0 : m.size > 5 ? 2 : 1);
    if (chase || (!owner && closer === 0)) {
      go(b.x + b.vx*12, b.y + b.vy*12); out.sprint = d(p) > 40 && p.stam > .4 && diff > 2;
      if (owner && owner.team !== p.team && diff > 1 && d(p) < 26 && Math.random() < diff*.0015) out.slide = true;
    } else {
      const push = owner && owner.team === p.team ? dir*(F.r-F.x)*.17 : -dir*(F.r-F.x)*.04;
      go(clamp(h.x + (b.x - m.cx)*.6 + push, F.x+20, F.r-20), clamp(h.y + (b.y - m.cy)*.35, F.y+14, F.b-14), .85);
    }
    return out;
  },
  collidePlayers(){
    const m = this.m, n = m.p.length;
    for (let i = 0; i < n; i++) for (let j = i+1; j < n; j++) {
      const a = m.p[i], b = m.p[j], dx = b.x-a.x, dy = b.y-a.y;
      if (dx > 12 || dx < -12 || dy > 12 || dy < -12) continue;
      const d = Math.hypot(dx, dy) || .1; if (d >= 12) continue;
      const nx = dx/d, ny = dy/d, push = (12-d)/2;
      a.x -= nx*push; a.y -= ny*push; b.x += nx*push; b.y += ny*push;
      /* تصادم كتف: تبادل الزخم */
      const rel = (b.vx-a.vx)*nx + (b.vy-a.vy)*ny;
      if (rel < 0) { const imp = rel*.6; a.vx += nx*imp; a.vy += ny*imp; b.vx -= nx*imp; b.vy -= ny*imp; }
      for (const [s, t, si, ti] of [[a,b,i,j],[b,a,j,i]]) if (s.slide > 0 && s.team !== t.team && !t.stun) {
        const owned = m.ball.owner === ti;
        t.stun = 42; t.charge = t.over = t.hold = t.trick = 0; t.vx += s.vx*.55; t.vy += s.vy*.55; t.jv = 2.1; t.jz = .1;
        emit('kick', t.x, t.y, '#ffcc33', 3);
        const fromBehind = s.fx*t.fx + s.fy*t.fy > .45;
        if (m.classic && !m.restart && m.goalT === 0 && (fromBehind ? Math.random() < .75 : !owned)) { this.foul(t, ti, s.team); return; }
        if (owned) this.release(si, s.vx*1.15, s.vy*1.15, .6, 0, '');
      }
    }
  },
  inBox(x, y, defTeam){
    const m = this.m, depth = m.size > 7 ? 130 : 90, half = m.size > 7 ? 150 : 100;
    return Math.abs(x - this.ownX(defTeam)) < depth && Math.abs(y - m.cy) < half;
  },
  foul(victim, vi, offender){
    const m = this.m; m.stats.fouls[offender]++; emit('whistle', 0, 0, '');
    if (this.inBox(victim.x, victim.y, offender)) {
      const x = this.ownX(offender) + this.dir(offender)*(m.size > 7 ? 90 : 62);
      this.setRestart('penalty', victim.team, x, m.cy, vi); FX.say('ضربة جزاء!', 100); this.call('penalty', victim.team);
    } else { this.setRestart('free', victim.team, victim.x, victim.y, vi); FX.say('خطأ', 70); this.call('foul', victim.team); }
  },
  setRestart(type, team, x, y, taker){
    const m = this.m, F = m.F;
    x = clamp(x, F.x+2, F.r-2); y = clamp(y, F.y+2, F.b-2);
    if (taker === undefined) {
      if (type === 'goalkick') taker = team*m.size;
      else { let d = 1e9; for (let i = team*m.size+1; i < (team+1)*m.size; i++) { const n = Math.hypot(m.p[i].x-x, m.p[i].y-y); if (n < d) { d = n; taker = i; } } }
    }
    const p = m.p[taker];
    Object.assign(p, {x:clamp(x - (x > m.cx ? -6 : 6)*(type === 'corner' || type === 'throw' ? 1 : 0) - (type === 'corner' || type === 'throw' ? 0 : this.dir(team)*8), F.x-8, F.r+8), y, vx:0, vy:0, stun:0, slide:0, charge:0, over:0, hold:0, passT:0, rnd:Math.random()});
    p.fx = this.dir(team); p.fy = 0; p.prev = NOINPUT(); p.prev.pass = p.prev.shoot = true;
    Object.assign(m.ball, {x, y, z:0, vx:0, vy:0, vz:0, spin:0, type:'', owner:taker, lock:0});
    if (type === 'penalty') for (const q of m.p) if (q !== p && q.role && Math.abs(q.x - this.oppX(team)) < 150) q.x = this.oppX(team) - this.dir(team)*(150 + q.role*3);
    if (type === 'penalty') { const gk = m.p[(1-team)*m.size]; gk.x = this.oppX(team) - this.dir(team)*6; gk.y = m.cy; }
    m.ctl[team] = taker; m.offside = null; m.restart = {type, team, x, y, taker, t:0};
    m.freeze = 25;
  },
  stepRestart(){
    const m = this.m, r = m.restart, p = m.p[r.taker];
    r.t++;
    p.x = clamp(p.x, r.x-10, r.x+10); p.y = clamp(p.y, r.y-10, r.y+10); p.vx = p.vy = 0;
    m.ball.x = r.x; m.ball.y = r.y; m.ball.z = 0;
    for (const q of m.p) if (q.team !== r.team && (q.role || r.type !== 'penalty')) {
      const dx = q.x-r.x, dy = q.y-r.y, d = Math.hypot(dx, dy) || 1;
      if (d < 40) { q.x = r.x + dx/d*40; q.y = r.y + dy/d*40; }
    }
    if (r.t > 420) this.pass(p, r.taker, r.type === 'corner' || r.type === 'goalkick', NOINPUT()); // لا يطول الانتظار
  },
  stepBall(st){
    const m = this.m, b = m.ball, F = m.F;
    if (b.lock > 0) b.lock--;
    if (b.owner >= 0) {
      const p = m.p[b.owner];
      if (p.stun) { b.owner = -1; return; }
      /* مراوغة: الكرة تسبق اللاعب بلمسات متتالية */
      const v = Math.hypot(p.vx, p.vy), touchOff = 8 + Math.max(0, Math.sin(p.frame*2.4))*v*2.2;
      const k = st.grip < 1 ? .16 : .38, q = p.trick ? 1 - p.tt/p.tdur : 0;
      let ox = p.fx*touchOff, oy = p.fy*touchOff*.8, z = b.z*.6;
      if (p.trick === 7) { ox = p.fx*7; oy = p.fy*3; z = Math.abs(Math.sin(q*9.42))*(q > .6 ? 24 : 13); if (p.tt % 16 === 0) SFX.play('kick'); }
      else if (p.trick === 2) z = Math.sin(q*3.14)*30;
      else if (p.trick === 3) { const a = q*6.28; ox = Math.cos(a)*9*p.fx - Math.sin(a)*9*p.fy; oy = Math.sin(a)*9*p.fx + Math.cos(a)*9*p.fy; }
      else if (p.trick === 4) { const s = Math.sin(q*9.42)*10; ox += -p.fy*s; oy += p.fx*s; }
      else if (p.trick === 5) { ox = p.fx*(10 - 17*Math.sin(q*3.14)); oy = p.fy*(10 - 17*Math.sin(q*3.14)); }
      b.x += (p.x + ox - b.x)*k; b.y += (p.y + 4 + oy - b.y)*k; b.vx = p.vx; b.vy = p.vy; b.z = z; b.vz = 0;
      p.energy = Math.min(100, p.energy + .22);
      this.checkLines();
      return;
    }
    /* قوة ماغنوس (الانحناء) */
    if (b.spin) { const c = Math.cos(b.spin), s = Math.sin(b.spin); [b.vx, b.vy] = [b.vx*c - b.vy*s, b.vx*s + b.vy*c]; b.spin *= b.z > 0 ? .985 : .95; }
    const speed = Math.hypot(b.vx, b.vy);
    if (b.type === 'magnet') {
      const gx = this.oppX(m.p[b.last].team) + this.dir(m.p[b.last].team)*8, dx = gx-b.x, dy = m.cy-b.y, d = Math.hypot(dx, dy) || 1;
      b.vx += dx/d*.2; b.vy += dy/d*.2;
    }
    if (m.stadium === 'roof') b.vy += Math.sin(m.t/200)*(b.z > 0 ? .02 : .006); // الرياح
    if (b.knuckle && b.z > 1) { const w = Math.sin(m.t*.55)*.22; b.vx += -b.vy*w*.12; b.vy += b.vx*w*.12; }
    b.x += b.vx; b.y += b.vy;
    /* الجاذبية والارتداد ومقاومة الهواء والعشب */
    b.z += b.vz; b.vz -= st.gravity || .14;
    if (b.z <= 0) {
      b.z = 0;
      if (b.vz < -.9) { b.vz *= -.58; const grab = .88 + (b.top || 0)*.13; b.vx *= grab; b.vy *= grab; b.top = (b.top || 0)*.4; b.spin *= .6; b.knuckle = 0; if (b.vz > 1.2) FX.burst(b.x, b.y+2, '#ffffff55', 4, .8); }
      else b.vz = 0;
    }
    const fr = b.z > 0 ? .995 : st.friction - (m.classic ? .002 : 0);
    b.vx *= fr; b.vy *= fr;
    if (b.type && speed > 1) FX.burst(b.x, b.y - b.z, BALLS[b.type].c, 2, .6);
    if (speed < 1.5) b.type = '';
    this.checkLines();
    if (b.owner >= 0 || m.restart || m.goalT || m.freeze) return;
    /* التقاط الكرة أو صدها */
    for (let i = 0; i < m.p.length; i++) {
      const p = m.p[i];
      if (p.stun || (b.lock && i === b.last)) continue;
      const gk = p.role === 0, reach = gk ? (m.classic ? 17 : 14) : 9;
      if (b.z > (gk ? 26 : 17) + p.jz) continue;
      if (Math.hypot(b.x-p.x, b.y-p.y-3) > reach) continue;
      const v = Math.hypot(b.vx, b.vy);
      if (m.offside && m.offside.team === p.team && m.offside.list.includes(i)) {
        emit('whistle', 0, 0, ''); FX.say('تسلل', 80); this.call('offside', p.team); this.setRestart('free', 1-p.team, p.x, p.y); return;
      }
      m.offside = null;
      if ((b.type === 'fire' || b.type === 'heavy') && p.team !== m.p[b.last].team && v > 3) {
        p.stun = 45; p.vx = b.vx*.6; p.vy = b.vy*.6; emit('boom', p.x, p.y, BALLS[b.type].c, 6);
        if (gk) { b.vx *= .55; b.vy *= .55; b.vz = 1.5; b.type = ''; }
        b.lock = 8; b.last = i; return;
      }
      if (b.z > 9 && !gk) { // كرة رأسية
        p.jv = 2.4; p.jz = .1;
        const d = this.dir(p.team), inBox = Math.abs(p.x - this.oppX(p.team)) < 130;
        const tx = inBox ? this.oppX(p.team) - p.x : d*60, ty = inBox ? m.cy - p.y + rand(-25, 25) : p.fy*30, n = Math.hypot(tx, ty) || 1;
        this.release(i, tx/n*4, ty/n*4, inBox ? -.3 : 1.6, 0, ''); b.lock = 10; emit('kick', b.x, b.y, '#fff', 2, 6); return;
      }
      if (gk && m.shot && m.shot.team !== p.team && v > 2.5) { this.call('save', p.team); m.shot = null; }
      if (v > (gk ? 6.8 : 4.3)) {
        const nx = (b.x-p.x)/reach, ny = (b.y-p.y)/reach;
        if (gk) { p.jv = 2.2; p.jz = .1; p.vy += ny*3; }
        b.vx = -b.vx*.35 + nx*2 + rand(-1, 1); b.vy = b.vy*.35 + ny*3 + rand(-1.5, 1.5); b.vz = rand(.8, 2.4); b.lock = 10; b.last = i; b.type = ''; b.spin = 0;
        emit('kick', b.x, b.y, '#fff', gk ? 4 : 2, 8); return;
      }
      b.owner = i; b.type = ''; b.spin = 0; b.last = i; return;
    }
  },
  checkLines(){
    const m = this.m, b = m.ball, F = m.F, top = m.cy - m.gh, bot = m.cy + m.gh, BAR = 24;
    if (m.goalT) return;
    /* القائمان */
    for (const px of [F.x, F.r]) for (const py of [top, bot]) {
      const dx = b.x-px, dy = b.y-py, d = Math.hypot(dx, dy);
      if (b.z < BAR && d < 5 && d > 0) {
        const nx = dx/d, ny = dy/d, dot = b.vx*nx + b.vy*ny;
        if (dot < 0) { b.vx -= 1.75*dot*nx; b.vy -= 1.75*dot*ny; emit('post', px, py, '#fff', 6); if (Math.hypot(b.vx, b.vy) > 2.5) this.call('post', m.p[b.last].team); }
        b.x = px+nx*5; b.y = py+ny*5; return;
      }
    }
    const outX = b.x < F.x || b.x > F.r, outY = b.y < F.y || b.y > F.b;
    if (!outX && !outY) return;
    if (outX && b.y > top && b.y < bot) {
      if (b.z < BAR - 2) return this.goal(b.x < m.cx ? F.x : F.r);
      if (b.z < BAR + 4) { b.vx *= -.6; b.vz = Math.abs(b.vz)*.5; b.x = clamp(b.x, F.x+2, F.r-2); b.owner = -1; emit('post', b.x, b.y, '#fff', 8); FX.say('العارضة!', 50); this.call('post', m.p[b.last].team); return; }
    }
    if (!m.classic) { /* جدران في الأركيد */
      if (outY) { b.y = clamp(b.y, F.y, F.b); b.vy *= -.75; b.spin = 0; }
      if (outX) { b.x = clamp(b.x, F.x, F.r); b.vx *= -.75; b.spin = 0; }
      return;
    }
    const lastTeam = m.p[b.last].team;
    if (outX && m.shot && m.shot.team === lastTeam && Math.abs(b.y - m.cy) < m.gh*3) { this.call('miss', lastTeam); m.shot = null; }
    emit('whistle', 0, 0, '');
    if (outY && !outX) { FX.say('رمية تماس', 50); return this.setRestart('throw', 1-lastTeam, b.x, b.y); }
    const defender = this.ownX(0) === (b.x < m.cx ? F.x : F.r) ? 0 : 1;
    if (lastTeam === defender) {
      m.stats.corners[1-defender]++; this.call('corner', 1-defender); FX.say('ركلة ركنية', 60);
      this.setRestart('corner', 1-defender, this.ownX(defender), b.y < m.cy ? F.y : F.b);
    } else { FX.say('ركلة مرمى', 50); this.setRestart('goalkick', defender, this.ownX(defender) + this.dir(defender)*40, m.cy); }
  },
  goal(lineX){
    const m = this.m, b = m.ball, scoredOn = this.ownX(0) === lineX ? 0 : 1, team = 1 - scoredOn;
    m.score[team]++; m.net[lineX < m.cx ? 0 : 1] = 9; m.restart = null; m.offside = null;
    m.scorer = m.p[b.last].team === team ? b.last : team*m.size + m.size - 1;
    m.goalT = 170; m.conceded = scoredOn;
    /* هدف من بعيد؟ المسافة بالأمتار (طول الملعب 105) */
    const s = m.shot, dist = s && s.team === team && m.p[b.last].team === team ? Math.hypot(s.x - lineX, s.y - m.cy) : 0;
    m.long = dist > (m.F.r - m.F.x)*(m.classic ? .25 : .38) ? Math.round(dist/(m.F.r - m.F.x)*(m.classic ? 105 : 60)) : 0;
    m.shot = null; if (m.long && team === this.side) m.longCount = (m.longCount || 0) + 1;
    this.call(m.long ? 'longgoal' : 'goal', team);
    b.owner = -1; b.vx *= .25; b.vy *= .25;
    emit('goal', lineX, b.y, teamColor(m.looks[team].kit), 9, 70);
    FX.say('هـــدف!', 130);
    if (team === this.side && this.opts.opp !== 'local') { SAVE.stats.goals++; progress('goals'); }
  },
  celebrate(){
    const m = this.m, b = m.ball, s = m.p[m.scorer];
    m.goalT--;
    b.x += b.vx; b.y += b.vy; b.vx *= .94; b.vy *= .9;
    /* الشبكة تمتص الكرة */
    const deep = b.x < m.F.x ? m.F.x - b.x : b.x - m.F.r;
    if (deep > 14) { b.x = b.x < m.F.x ? m.F.x-14 : m.F.r+14; if (Math.abs(b.vx) > .3) m.net[b.x < m.cx ? 0 : 1] = 7; b.vx *= -.18; b.vy *= .5; }
    b.vz -= .14; b.z += b.vz; if (b.z < 0) { b.z = 0; b.vz *= -.45; }
    for (const p of m.p) {
      p.slide = p.stun = p.charge = p.over = p.hold = p.trick = p.kick = p.jz = p.jv = 0;
      let tx = p.x, ty = p.y;
      if (p === s) { tx = m.cx + (s.x > m.cx ? 1 : -1)*(m.F.r-m.cx)*.75; ty = m.F.b - 30; }
      else if (p.team === s.team && p.role) { tx = s.x - 14 + (p.role%4)*9; ty = s.y - 12 + (p.role%3)*12; }
      const dx = tx-p.x, dy = ty-p.y, d = Math.hypot(dx, dy);
      p.vx = d > 8 ? dx/d*1.7 : 0; p.vy = d > 8 ? dy/d*1.7 : 0; p.x += p.vx; p.y += p.vy; p.frame += Math.hypot(p.vx, p.vy)*.1;
      if (d > 8) { p.fx = dx/d; p.fy = dy/d; }
    }
    if (m.t % 6 === 0) FX.burst(s.x + rand(-30, 30), s.y - 30, pick(['#ffcc33','#3dffe0','#ff5a6a','#fff']), 5, 2);
    if (m.goalT) return;
    const team = 1 - m.conceded;
    if (this.mode === 'sudden') { if (m.score[team] >= 3) this.finish(); else this.nextRound(m.conceded); }
    else if (m.golden) this.finish();
    else this.kickoff(m.conceded);
  },
  stepItems(){
    const m = this.m, b = m.ball, F = m.F;
    if (--m.crateT <= 0) { m.crateT = 420; if (m.crates.length < 2) m.crates.push({x:rand(90, 390), y:rand(50, 235), k:pick(Object.keys(CRATES))}); }
    m.crates = m.crates.filter(c => {
      const p = m.p.find(q => q.role && Math.hypot(q.x-c.x, q.y-c.y) < 13);
      if (!p) return true;
      if (c.k === 'speed') p.speed = 360;
      if (c.k === 'power') p.power = 480;
      if (c.k === 'wall') m.walls.push({x:this.dir(p.team) > 0 ? F.x+18 : F.r-24, y:m.cy-26, w:6, h:52, life:360});
      if (c.k === 'freeze') for (const q of m.p) if (q.team !== p.team) q.stun = 90;
      p.energy = 100; p.stam = 1; FX.say(CRATES[c.k][2], 60); emit('power', c.x, c.y, CRATES[c.k][1]);
      return false;
    });
    m.walls = m.walls.filter(w => --w.life > 0);
    const bounce = r => {
      if (b.owner >= 0 || b.z > 20 || b.x < r.x-3 || b.x > r.x+r.w+3 || b.y < r.y-3 || b.y > r.y+r.h+3) return false;
      const left = b.x-(r.x-3), right = r.x+r.w+3-b.x, top = b.y-(r.y-3), bot = r.y+r.h+3-b.y, n = Math.min(left, right, top, bot);
      if (n === left) { b.x = r.x-3; b.vx = -Math.abs(b.vx)*.8; } else if (n === right) { b.x = r.x+r.w+3; b.vx = Math.abs(b.vx)*.8; }
      else if (n === top) { b.y = r.y-3; b.vy = -Math.abs(b.vy)*.8; } else { b.y = r.y+r.h+3; b.vy = Math.abs(b.vy)*.8; }
      return true;
    };
    for (const w of m.walls) if (b.type !== 'fire' && bounce(w)) emit('post', b.x, b.y, '#c97b4a', 2, 6);
    if (this.mode !== 'chaos') return;
    for (const bl of m.blocks) {
      if (bl.hp <= 0) continue;
      if (b.owner < 0 && b.type === 'fire' && Math.abs(b.x-bl.x-4) < 8 && Math.abs(b.y-bl.y-7) < 10) { bl.hp = 0; emit('boom', b.x, b.y, '#c97b4a', 5, 20); }
      else if (bounce(bl)) { bl.hp -= Math.hypot(b.vx, b.vy) > 3 ? 2 : 1; emit(bl.hp <= 0 ? 'boom' : 'post', b.x, b.y, '#c97b4a', bl.hp <= 0 ? 4 : 2); }
    }
    if (m.t % 1500 === 0) this.buildBlocks();
    for (const r of RAMPS) if (b.owner < 0 && b.z < 4 && Math.abs(b.x-r.x) < r.w/2 && Math.abs(b.y-r.y) < 14) { b.vy += r.dy*.16; if (Math.abs(b.vx) > 2.5) b.vz = 2; }
    if (--m.cannonT <= 0) {
      m.cannonT = rand(100, 190);
      const x = pick([m.cx-80, m.cx, m.cx+80]), y = Math.random() < .5 ? F.y : F.b, dx = b.x-x, dy = b.y-y, d = Math.hypot(dx, dy) || 1;
      m.shells.push({x, y, vx:dx/d*2.6, vy:dy/d*2.6, life:140}); emit('boom', x, y, '#ff8a3d', 3);
    }
    m.shells = m.shells.filter(s => {
      s.x += s.vx; s.y += s.vy; s.life--;
      const hitBall = b.z < 20 && Math.hypot(s.x-b.x, s.y-b.y) < 9, hit = m.p.find(p => Math.hypot(s.x-p.x, s.y-p.y) < 9);
      if (hitBall) { b.owner = -1; b.lock = 8; b.vx = s.vx*1.7; b.vy = s.vy*1.7; b.vz = 2; }
      if (hit) { hit.stun = 45; hit.charge = hit.over = hit.hold = 0; hit.vx = s.vx; hit.vy = s.vy; if (m.p[b.owner] === hit) b.owner = -1; }
      if (hit || hitBall) { emit('boom', s.x, s.y, '#ff8a3d', 7, 22); return false; }
      return s.life > 0;
    });
  },

  /* ================= الكاميرا والرسم ================= */
  updateCamera(){
    const m = this.m, b = m.ball, c = this.cam, F = m.F, focus = !this.replay && this.focusPlayer();
    const pw = F.r - F.x, ph = F.b - F.y;
    /* المنظر الكامل يترك مساحة فوق الملعب لتظهر خلفية المكان */
    const extra = m.classic ? 230 : 150, mid = m.cy - (extra - 90)*.55;
    const fit = Math.min(VW/(pw + 80), VH/(ph + extra));
    let tx = m.cx, ty = mid, tz = fit;
    if (m.classic && SAVE.cam !== 'full') {
      const span = (SAVE.cam === 'near' ? 470 : m.size === 5 ? 620 : 800) * Math.min(1, VW/VH*1.5);
      tz = Math.max(fit, VW/span); tx = b.x + b.vx*14; ty = b.y + b.vy*10;
    } else if (!m.classic && SAVE.cam === 'near') { tz = fit*1.45; tx = b.x; ty = b.y; }
    if (this.replay) { tz = VW/(m.classic ? 440 : 360); tx = b.x; ty = b.y - 10; }
    else if (focus) { const k = Math.min(1, focus.over); tz = (m.classic ? 1.6 : 1.3) + k*1.2; tx = focus.x + focus.fx*18; ty = focus.y - 4; }
    else if (m.goalT && m.goalT < 130) { const s = m.p[m.scorer]; tz = 2.1; tx = s.x; ty = s.y; }
    const ease = c.snap ? 1 : focus ? .09 : .07, pan = c.snap ? 1 : ease*1.4; c.snap = false;
    c.z += (tz - c.z)*ease; c.x += (tx - c.x)*pan; c.y += (ty - c.y)*pan;
    const hw = VW/2/c.z, hh = VH/2/c.z, pad = 44;
    const lim = (v, mid, lo, hi) => lo > hi ? mid : clamp(v, lo, hi);
    return {x:lim(c.x, m.cx, F.x - pad + hw, F.r + pad - hw), y:lim(c.y, mid, F.y - pad - 70 + hh, F.b + pad - hh), z:c.z};
  },
  drawMatch(sx, sy){
    const m = this.m, b = m.ball, cam = this.updateCamera();
    ctx.fillStyle = STADIUMS[m.stadium].out || (m.stadium === 'desert' ? '#7b5328' : m.stadium === 'ice' ? '#27485e' : '#191b24'); ctx.fillRect(0, 0, VW, VH);
    ctx.save();
    ctx.translate(VW/2 + sx, VH/2 + sy); ctx.scale(cam.z, cam.z); ctx.translate(-cam.x, -cam.y);
    drawPitch(m);
    if (this.mode === 'chaos') {
      for (const r of RAMPS) { ctx.fillStyle = '#0004'; ctx.fillRect(r.x-r.w/2, r.y-14, r.w, 28); ctx.fillStyle = '#ffcc33'; for (let i = -18; i <= 18; i += 18) for (let j = 0; j < 4; j++) ctx.fillRect(r.x+i-j, r.y + r.dy*(6-j*3), j*2+1, 2); }
      for (const bl of m.blocks) if (bl.hp > 0) { ctx.fillStyle = '#0005'; ctx.fillRect(bl.x+3, bl.y+4, bl.w, bl.h); ctx.fillStyle = bl.hp > 1 ? '#c97b4a' : '#8d5635'; ctx.fillRect(bl.x, bl.y, bl.w, bl.h); ctx.fillStyle = '#fff3'; ctx.fillRect(bl.x, bl.y, bl.w, 2); }
      for (const x of [m.cx-80, m.cx, m.cx+80]) for (const y of [m.F.y-8, m.F.b]) { ctx.fillStyle = '#20232e'; ctx.fillRect(x-7, y, 14, 8); ctx.fillStyle = '#ff8a3d'; ctx.fillRect(x-2, y+2, 4, 4); }
    }
    for (const c of m.crates) { const bob = Math.sin(m.t/15 + c.x)*2; ctx.fillStyle = '#0005'; ctx.fillRect(c.x-7, c.y+7, 14, 3); ctx.fillStyle = CRATES[c.k][1]; ctx.fillRect(c.x-8, c.y-8+bob, 16, 16); ctx.fillStyle = '#0008'; ctx.fillRect(c.x-6, c.y-6+bob, 12, 12); text(CRATES[c.k][0], c.x, c.y+4+bob, 10, '#fff'); }
    for (const w of m.walls) { ctx.fillStyle = '#c97b4a'; ctx.fillRect(w.x, w.y, w.w, w.h); ctx.fillStyle = '#0005'; for (let y = w.y+6; y < w.y+w.h; y += 8) ctx.fillRect(w.x, y, w.w, 1); }
    const order = m.p.map((p, i) => i).sort((a, c) => m.p[a].y - m.p[c].y);
    let ballDrawn = false;
    const ball = () => { if (!ballDrawn) { ballDrawn = true; drawBall(b.x, b.y, b.type, m.t * (Math.hypot(b.vx, b.vy) > .2 ? 1 : 0), b.z); } };
    for (const i of order) {
      const p = m.p[i], lk = m.looks[p.team];
      if (p.y + 4 > b.y && b.z < 14) ball();
      const human = i === m.ctl[p.team] && (this.opts.opp === 'local' || p.team === this.side);
      const mineRing = human ? (p.team ? '#ff5a6a' : '#ffcc33') : '';
      if (mineRing) { ctx.strokeStyle = mineRing; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(p.x, p.y+7, 10, 4, 0, 0, 7); ctx.stroke(); }
      if (p.over) { ctx.fillStyle = BALLS[lk.ball].c + '44'; ctx.beginPath(); ctx.arc(p.x, p.y-4, 16 + Math.sin(m.t/3)*3, 0, 7); ctx.fill(); }
      const scoring = m.goalT && p.team !== m.conceded, cele = scoring ? Math.abs(Math.sin(m.t/8 + i))*7 : 0;
      const v = Math.hypot(p.vx, p.vy), down = p.stun > 14 || p.slide;
      const mood = m.goalT ? (scoring ? 'happy' : 'sad') : p.stun ? 'hurt' : p.charge || p.trick ? 'focus' : p.stam < .35 ? 'tired' : v > 1.9 ? 'sprint' : v > .5 ? 'run' : 'calm';
      const POSES = ['', 'stepover', 'rainbow', 'spin', 'elastico', 'drag', 'nutmeg', 'juggle', 'feint'];
      let pose = '', pk = 0, turn = 1;
      if (p.trick) { pose = POSES[p.trick]; pk = 1 - p.tt/p.tdur; if (p.trick === 7) pk = (pk*3) % 1; if (p.trick === 3) turn = Math.cos(pk*6.28) < 0 ? -1 : 1; }
      else if (p.kick) { pose = 'kick'; pk = 1 - p.kick/14; }
      else if (p.jz > 1) pose = 'jump';
      const face = (p.fx < 0 ? -1 : 1)*turn, look = {seed:p.seed, mood, t:m.t};
      if (p.jz > 0) { ctx.fillStyle = '#0005'; ctx.beginPath(); ctx.ellipse(p.x, p.y+8, 7, 2.4, 0, 0, 7); ctx.fill(); }
      if (down) { ctx.save(); ctx.translate(p.x, p.y - p.jz); ctx.rotate((p.fx < 0 ? 1 : -1)*(p.slide ? 1.05 : Math.min(1.45, (42 - p.stun)*.22 + .5))); drawChar(ctx, 0, 0, lk.style, lk.kit, 0, p.fx < 0 ? -1 : 1, p.role === 0, look); ctx.restore(); }
      else {
        /* ميلان الجسم مع السرعة حول القدمين */
        ctx.save(); ctx.translate(p.x, p.y + 8 - cele - p.jz); ctx.rotate(clamp(p.vx*.06, -.22, .22));
        drawChar(ctx, 0, -8, lk.style, lk.kit, p.frame, face, p.role === 0, {...look, fy:p.fy, moving:v > .25, tired:p.stam < .4, pose, pk});
        ctx.restore();
      }
      if (mineRing && p.energy >= 100) { ctx.strokeStyle = '#c6ff00'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(p.x, p.y+7, 13 + Math.sin(m.t/5)*1.5, 5.5, 0, 0, 7); ctx.stroke(); }
      if (mineRing) {
        ctx.fillStyle = mineRing; ctx.beginPath(); ctx.moveTo(p.x-4, p.y-27); ctx.lineTo(p.x+4, p.y-27); ctx.lineTo(p.x, p.y-22); ctx.fill();
        ctx.fillStyle = '#000a'; ctx.fillRect(p.x-9, p.y+11, 18, 3.5); ctx.fillStyle = p.stam > .35 ? '#3ddc84' : '#ff5a6a'; ctx.fillRect(p.x-8.5, p.y+11.5, 17*p.stam, 1.5); ctx.fillStyle = '#3dffe0'; ctx.fillRect(p.x-8.5, p.y+13, 17*p.energy/100, 1);
      }
      if (p.charge) {
        ctx.fillStyle = '#000c'; ctx.fillRect(p.x-12, p.y-35, 24, 5);
        ctx.fillStyle = p.charge < 1 ? '#3ddc84' : '#ffcc33'; ctx.fillRect(p.x-11, p.y-34, 22*p.charge, 3);
        if (p.over) { ctx.fillStyle = p.over > 1.2 ? '#ff2d2d' : BALLS[lk.ball].c; ctx.fillRect(p.x-11, p.y-34, 22*Math.min(1, p.over/1.2), 3); }
      }
    }
    for (const s of m.shells) { ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(s.x, s.y, 4.5, 0, 7); ctx.fill(); ctx.fillStyle = '#ff8a3d'; ctx.fillRect(s.x-1, s.y-1, 3, 3); }
    ball();
    drawGoals(m);
    FX.drawParts();
    ctx.restore();
    drawAtmosphere(m, this.focusPlayer());
    if (m.classic && SAVE.cam !== 'full') drawRadar(m);
    ctx.save(); ctx.translate((VW-W)/2, VH-H);
    const focus = !this.replay && this.focusPlayer();
    if (focus) text(focus.over > 1.2 ? 'كثير! ستطير' : 'تسديدة خارقة', W/2, H-9, 13, focus.over > 1.2 ? '#ff5a6a' : '#ffcc33');
    if (m.restart && !FX.msgT && (this.opts.opp === 'local' || m.restart.team === this.side)) text(m.restart.type === 'penalty' ? 'اختر الزاوية وسدّد' : 'مرّر أو سدّد', W/2, 80 - (VH-H), 12, '#fff');
    if (m.freeze > 0 && !FX.msgT && !m.restart) text(this.mode === 'sudden' ? `الجولة ${m.round}` : 'استعد!', W/2, 80 - (VH-H), 20, '#fff');
    ctx.restore();
    let sub;
    if (m.classic) {
      const limit = m.half*45, min = Math.min(Math.floor(m.clock), limit), extra = m.clock > limit ? `+${Math.ceil(m.clock-limit)}` : '';
      sub = `${m.half === 1 ? 'الشوط الأول' : 'الشوط الثاني'} · ${min}${extra}'`;
    } else {
      const clock = Math.max(0, Math.ceil(m.time));
      sub = this.mode === 'sudden' ? `جولة ${m.round} · ${clock}ث` : `${m.golden ? 'ذهبي ' : ''}${(clock/60)|0}:${String(clock%60).padStart(2,'0')}`;
    }
    UI.score(`${m.score[0]} - ${m.score[1]}`, sub, m.looks, m.classic);
  },
  finish(){
    if (this.over) return;
    this.over = true; emit('whistle', 0, 0, ''); this.call('end', 0);
    if (this.net && this.net.role === 'host') Net.sendState(true);
    this.showResult(this.m.score, this.side);
  },
  showResult(score, side){
    const mine = score[side], theirs = score[1-side], o = this.opts, m = this.m;
    if (o.ch) {
      const c = o.ch, ok = c.goals ? mine >= c.goals : c.long ? m.longCount >= c.long : c.beats ? m.beats >= c.beats : c.clean ? mine > theirs && theirs === 0 : mine > theirs;
      return challengeDone(o.challenge, ok, `${mine} - ${theirs}`);
    }
    let title = mine > theirs ? 'فوز! 🏆' : mine < theirs ? 'خسارة' : 'تعادل', info = `${mine} - ${theirs}`;
    if (o.opp === 'local') title = mine === theirs ? 'تعادل' : mine > theirs ? 'فاز اللاعب 1' : 'فاز اللاعب 2';
    else {
      SAVE.stats.matches++;
      const diff = o.diff || 3, mult = m.classic ? 2 : 1;
      if (mine > theirs) {
        const cups = (8 + diff*4)*mult; SAVE.cups += cups; SAVE.stats.wins++; info += ` · +${cups} كأس · +${earn((60 + diff*30 + SAVE.village.stadium*20)*mult)} ذهب`; progress('wins');
      } else if (mine < theirs) {
        if (SAVE.shields > 0 && SAVE.cups > 0) { SAVE.shields--; info += ' · درع الحماية حفظ كؤوسك'; }
        else { const lose = Math.min(SAVE.cups, 8); SAVE.cups -= lose; info += ` · -${lose} كأس`; }
        info += ` · +${earn(25*mult)} ذهب`;
      } else info += ` · +${earn(40*mult)} ذهب`;
    }
    if (m.classic) {
      const s = m.stats, tot = s.poss[0] + s.poss[1] || 1, mineP = Math.round(s.poss[side]/tot*100);
      info += `\nالاستحواذ ${mineP}% - ${100-mineP}% · التسديدات ${s.shots[side]} - ${s.shots[1-side]} · الركنيات ${s.corners[side]} - ${s.corners[1-side]} · الأخطاء ${s.fouls[side]} - ${s.fouls[1-side]}`;
    }
    persist();
    const btns = [['القائمة', () => this.quit()]];
    if (!this.net) btns.unshift(['إعادة', () => this.start(this.mode, this.opts), 'primary']);
    else if (this.net.role === 'host') btns.unshift(['مباراة جديدة', () => Net.rematch(), 'primary']);
    UI.overlay(title, info, btns);
  }
};
const RAMPS = [{x:185, y:65, w:56, dy:1}, {x:295, y:220, w:56, dy:-1}];
function colorDist(a, b){ const n = h => [1,3,5].map(i => parseInt(h.slice(i, i+2), 16)); const x = n(a), y = n(b); return Math.hypot(x[0]-y[0], x[1]-y[1], x[2]-y[2]); }
function teamColor(kit){ return typeof kit === 'object' ? kit.a : KITS[kit].a; }

/* ---------- رسم الملعب (يُخزن مرة واحدة) ---------- */
let pitchCache = {key:'', c:null};
const MARGIN = 170;
function drawPitch(m){
  const F = m.F, key = [m.stadium, F.r, F.b, m.classic].join();
  if (pitchCache.key !== key) {
    const c = document.createElement('canvas'); c.width = (F.r + F.x + MARGIN*2)*2; c.height = (F.b + F.y + MARGIN*2)*2;
    const g = c.getContext('2d'); g.scale(2, 2); g.translate(MARGIN, MARGIN);
    paintPitch(g, m); pitchCache = {key, c};
  }
  ctx.drawImage(pitchCache.c, -MARGIN, -MARGIN, pitchCache.c.width/2, pitchCache.c.height/2);
  /* جمهور متحرك */
  if (SAVE.quality !== 'low') for (let i = 0, x = F.x; x < F.r; x += 17, i++) {
    ctx.fillStyle = ['#ffcc33','#3dffe0','#ff5a6a','#fff'][i%4];
    const jump = Math.sin(m.t/(m.goalT ? 4 : 22) + i*2.3) > .6 ? (m.goalT ? 3 : 1) : 0;
    ctx.fillRect(x + (i*7)%11, F.y - 17 - jump - (i%3)*6, 2, 3);
  }
}
const TAGS = ['ملاعيب','الحارة','مهارة','كوبري!','الملوك','يلا','99','هدّاف'];
const NEON = ['#c6ff00','#ff3d8b','#22d3ee','#ff9f1c','#b388ff'];
function paintPitch(g, m){
  const s = STADIUMS[m.stadium], F = m.F, w = F.r-F.x, h = F.b-F.y, id = m.stadium;
  let seed = 7; const rnd = () => (seed = seed*16807 % 2147483647) / 2147483647;
  const L = -MARGIN, R = F.r+F.x+MARGIN, B = F.b+F.y+MARGIN;
  /* أرض الحي المحيطة */
  g.fillStyle = s.out || (id === 'desert' ? '#7b5328' : id === 'ice' ? '#27485e' : '#191b24'); g.fillRect(L, L, R-L, B-L);
  for (let i = 0; i < 1600; i++) { g.fillStyle = rnd() < .5 ? '#ffffff0c' : '#00000030'; g.fillRect(L + rnd()*(R-L), L + rnd()*(B-L), 2 + rnd()*5, 1.5); }
  if (!s.kind) {
  /* بيوت وشبابيك خلف الملعب */
  for (let x = L; x < R; ) {
    const bw = 44 + rnd()*46, bh = 34 + rnd()*40, top = F.y - 30 - bh;
    g.fillStyle = ['#3b2f3f','#2d3a4f','#4a3329','#283d39'][rnd()*4|0]; g.fillRect(x, top, bw-3, bh);
    g.fillStyle = '#0005'; g.fillRect(x, top, bw-3, 4);
    for (let wy = top+9; wy < F.y-42; wy += 14) for (let wx = x+6; wx < x+bw-13; wx += 13) { g.fillStyle = rnd() < .45 ? '#ffd772' : '#10131c'; g.fillRect(wx, wy, 7, 8); }
    x += bw;
  }
  /* جدار الجرافيتي */
  g.fillStyle = '#6d5a55'; g.fillRect(F.x-40, F.y-34, w+80, 22);
  g.strokeStyle = '#0003'; g.lineWidth = .7; for (let y = F.y-34; y < F.y-12; y += 5.5) { g.beginPath(); g.moveTo(F.x-40, y); g.lineTo(F.r+40, y); g.stroke(); }
  g.textAlign = 'center';
  for (let x = F.x, i = 0; x < F.r; x += 66, i++) {
    g.save(); g.translate(x + rnd()*16, F.y-18); g.rotate(rnd()*.16-.08); g.font = `${13 + rnd()*5}px Lalezar,Tahoma`;
    g.lineWidth = 3; g.strokeStyle = INK; g.strokeText(TAGS[i % TAGS.length], 0, 0); g.fillStyle = NEON[i % NEON.length]; g.fillText(TAGS[i % TAGS.length], 0, 0); g.restore();
  }
  } else paintScene(g, m, s.kind, rnd, L, R, B);
  /* المتفرجون على الجوانب */
  for (let i = 0; i < 110; i++) {
    const below = i % 3 === 0, x = below ? F.x + rnd()*w : (rnd() < .5 ? F.x - 34 - rnd()*30 : F.r + 34 + rnd()*30), y = below ? F.b + 26 + rnd()*34 : F.y + rnd()*h;
    g.fillStyle = NEON[rnd()*5|0]; g.beginPath(); g.ellipse(x, y, 3.5, 4.5, 0, 0, 7); g.fill(); g.fillStyle = SKINS[rnd()*5|0]; g.beginPath(); g.arc(x, y-6, 2.6, 0, 7); g.fill();
  }
  /* أرضية الملعب */
  g.fillStyle = s.g2; g.fillRect(F.x-24, F.y-12, w+48, h+22);
  const stripes = m.classic ? 14 : 6;
  for (let i = 0; i < stripes; i++) { g.fillStyle = i%2 ? s.g1 : s.g2; g.fillRect(F.x + i*w/stripes, F.y, w/stripes+.5, h); }
  for (let i = 0; i < w*h/60; i++) { g.fillStyle = rnd() < .5 ? '#ffffff12' : '#00000020'; g.fillRect(F.x + rnd()*w, F.y + rnd()*h, 1.2, 1.2); }
  /* بقع طلاء وتشققات */
  for (let i = 0; i < 16; i++) {
    const x = F.x + rnd()*w, y = F.y + rnd()*h, c = NEON[rnd()*5|0];
    g.fillStyle = c + '22'; for (let k = 0; k < 9; k++) { g.beginPath(); g.arc(x + rnd()*22-11, y + rnd()*14-7, 1 + rnd()*5, 0, 7); g.fill(); }
  }
  g.strokeStyle = id === 'ice' ? '#ffffffaa' : '#00000040'; g.lineWidth = .6;
  for (let i = 0; i < (id === 'ice' ? 70 : 26); i++) { let x = F.x+rnd()*w, y = F.y+rnd()*h; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 3; k++) { x = clamp(x + rnd()*22-11, F.x, F.r); y = clamp(y + rnd()*12-6, F.y, F.b); g.lineTo(x, y); } g.stroke(); }
  /* شعار الوسط */
  g.save(); g.translate(m.cx, m.cy); g.rotate(-.14); g.globalAlpha = .32; g.font = `${m.size > 7 ? 66 : 38}px Lalezar,Tahoma`; g.textAlign = 'center';
  g.fillStyle = '#c6ff00'; g.fillText('ملاعيب', 0, m.size > 7 ? 20 : 12); g.restore();
  /* الخطوط */
  g.strokeStyle = s.line; g.lineWidth = 2; g.strokeRect(F.x, F.y, w, h);
  g.beginPath(); g.moveTo(m.cx, F.y); g.lineTo(m.cx, F.b); g.stroke();
  const rad = m.size > 7 ? 62 : 34;
  g.beginPath(); g.arc(m.cx, m.cy, rad, 0, 7); g.stroke(); g.fillStyle = s.line; g.fillRect(m.cx-2, m.cy-2, 4, 4);
  const bw = m.size > 7 ? 130 : m.classic ? 90 : 56, bh = m.size > 7 ? 150 : m.classic ? 100 : 60;
  for (const [x, d] of [[F.x, 1], [F.r, -1]]) {
    g.strokeRect(Math.min(x, x+d*bw), m.cy-bh, bw, bh*2);
    g.strokeRect(Math.min(x, x+d*bw*.38), m.cy-bh*.55, bw*.38, bh*1.1);
    if (m.classic) g.fillRect(x + d*(m.size > 7 ? 90 : 62) - 1.5, m.cy-1.5, 3, 3);
  }
  for (const [x, y, a] of [[F.x,F.y,0],[F.r,F.y,1.57],[F.r,F.b,3.14],[F.x,F.b,4.71]]) {
    g.beginPath(); g.arc(x, y, 8, a, a+1.57); g.stroke();
    g.fillStyle = '#fff'; g.fillRect(x-.5, y-10, 1, 10); g.fillStyle = '#c6ff00'; g.fillRect(x+.5, y-10, 5, 4);
  }
  /* سياج القفص */
  g.save(); g.beginPath(); g.rect(F.x-34, F.y-12, w+68, h+36); g.rect(F.x-24, F.y-2, w+48, h+14); g.clip('evenodd');
  g.strokeStyle = '#c9d2e055'; g.lineWidth = .6; g.beginPath();
  for (let x = F.x-34-h-40; x < F.r+34+h+40; x += 7) { g.moveTo(x, F.y-12); g.lineTo(x+h+40, F.b+28); g.moveTo(x, F.b+28); g.lineTo(x+h+40, F.y-12); }
  g.stroke(); g.restore();
  g.strokeStyle = '#8d97ab'; g.lineWidth = 2; g.strokeRect(F.x-34, F.y-12, w+68, h+36);
  for (let x = F.x-34; x <= F.r+35; x += (w+68)/10) for (const y of [F.y-12, F.b+24]) { g.fillStyle = '#c3ccda'; g.fillRect(x-1.5, y-7, 3, 10); }
}
function drawGoals(m){
  const F = m.F;
  [[F.x, -1, 0], [F.r, 1, 1]].forEach(([x, d, k]) => {
    const top = m.cy-m.gh, bot = m.cy+m.gh, depth = 18 + m.net[k]*Math.abs(Math.sin(m.t/3)), H_ = 20;
    ctx.strokeStyle = '#ffffff66'; ctx.lineWidth = .5; ctx.beginPath();
    for (let y = top; y <= bot; y += 6) { ctx.moveTo(x, y-H_); ctx.lineTo(x+d*depth, y-6); ctx.lineTo(x+d*depth, y+2); }
    for (let i = 0; i <= 3; i++) { const px = x+d*depth*i/3, h = H_ - (H_-6)*i/3; ctx.moveTo(px, top-h); ctx.lineTo(px, bot-h); ctx.moveTo(px, top-h); ctx.lineTo(px, top); ctx.moveTo(px, bot-h); ctx.lineTo(px, bot); }
    ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.fillRect(x-1.5, top-H_, 3, H_+1); ctx.fillRect(x-1.5, bot-H_, 3, H_+1); ctx.fillRect(x-1.5, top-H_-1.5, 3, bot-top+3);
  });
}
function drawAtmosphere(m, focus){
  const W = VW, H = VH;
  if (SAVE.quality !== 'low') {
    const g = ctx.createRadialGradient(W/2, H/2, H*.35, W/2, H/2, W*.62);
    g.addColorStop(0, '#0000'); g.addColorStop(1, focus ? '#000d' : m.stadium === 'night' ? '#0008' : '#0004');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    if (m.stadium === 'night') for (const x of [0, W]) { const l = ctx.createRadialGradient(x, 0, 0, x, 0, 190); l.addColorStop(0, '#fffbe044'); l.addColorStop(1, '#fffbe000'); ctx.fillStyle = l; ctx.fillRect(0, 0, W, H); }
    if (m.stadium === 'desert') { ctx.fillStyle = '#ffd59a55'; for (let i = 0; i < 24; i++) ctx.fillRect((i*67 + m.t*2.2) % W, (i*41 + Math.sin(m.t/30+i)*9) % H, 3, 1); }
    if (m.stadium === 'ice') { ctx.fillStyle = '#ffffffbb'; for (let i = 0; i < 40; i++) ctx.fillRect((i*53 + Math.sin(m.t/40+i)*14 + W) % W, (i*29 + m.t*.7) % H, 1.5, 1.5); }
  }
  const kind = STADIUMS[m.stadium].kind;
  if (kind === 'city') { ctx.strokeStyle = '#bfe6ff66'; ctx.lineWidth = .7; ctx.beginPath(); for (let i = 0; i < 90; i++) { const x = (i*47 + m.t*2) % W, y = (i*83 + m.t*9) % H; ctx.moveTo(x, y); ctx.lineTo(x-2, y+9); } ctx.stroke(); }
  if (kind === 'snow') { ctx.fillStyle = '#fff'; for (let i = 0; i < 60; i++) ctx.fillRect((i*53 + Math.sin(m.t/40+i)*14 + W) % W, (i*29 + m.t*.8) % H, 2, 2); }
  if (kind === 'space' || kind === 'camp') { for (let i = 0; i < 26; i++) { ctx.fillStyle = Math.sin(m.t/20 + i) > .3 ? '#fff' : '#ffffff55'; ctx.fillRect((i*137) % W, (i*71) % (H*.45), 1.2, 1.2); } }
  if (focus) { /* شريطان سينمائيان وخطوط تركيز */
    const k = Math.min(1, focus.over*2.5);
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, 20*k); ctx.fillRect(0, H-24*k, W, 24*k);
    ctx.strokeStyle = '#ffffff55'; ctx.lineWidth = 1; ctx.beginPath();
    for (let i = 0; i < 26; i++) { const a = i*.242 + (m.t%3)*.05, r = 150 + (i*37 + m.t*9)%60; ctx.moveTo(W/2 + Math.cos(a)*r, H/2 + Math.sin(a)*r*.6); ctx.lineTo(W/2 + Math.cos(a)*300, H/2 + Math.sin(a)*180); }
    ctx.stroke();
  }
}
function drawRadar(m){
  const F = m.F, w = 90, h = w*(F.b-F.y)/(F.r-F.x), x = VW/2-w/2, y = document.body.classList.contains('touch') ? (VH > VW ? 76 : 34) : VH-h-4;
  ctx.save(); ctx.globalAlpha = .8;
  ctx.fillStyle = '#0008'; ctx.fillRect(x, y, w, h); ctx.strokeStyle = '#fff5'; ctx.lineWidth = .5; ctx.strokeRect(x, y, w, h); ctx.beginPath(); ctx.moveTo(VW/2, y); ctx.lineTo(VW/2, y+h); ctx.stroke();
  const at = (px, py) => [x + (px-F.x)/(F.r-F.x)*w, y + (py-F.y)/(F.b-F.y)*h];
  for (const p of m.p) { const [a, b] = at(p.x, p.y); ctx.fillStyle = teamColor(m.looks[p.team].kit); ctx.fillRect(a-1.2, b-1.2, 2.4, 2.4); }
  const [a, b] = at(m.ball.x, m.ball.y); ctx.fillStyle = '#ffcc33'; ctx.fillRect(a-1.5, b-1.5, 3, 3);
  ctx.restore();
}
if (document.fonts) document.fonts.load('20px Lalezar', 'ملاعيب').then(() => { pitchCache.key = ''; }, () => {});

/* خلفيات الأماكن */
function paintScene(g, m, kind, rnd, L, R, B){
  const F = m.F, top = F.y - 34;
  const dot = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  const tri = (x, y, w, h, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(x - w/2, y); g.lineTo(x, y - h); g.lineTo(x + w/2, y); g.fill(); };
  const palm = (x, y) => { g.fillStyle = '#7a5230'; g.fillRect(x-2, y-30, 4, 30); for (let i = 0; i < 6; i++) { g.strokeStyle = i%2 ? '#2f8a3a' : '#3fa34a'; g.lineWidth = 3.5; g.beginPath(); g.moveTo(x, y-30); g.quadraticCurveTo(x + Math.cos(i*1.25)*14, y-40 + Math.sin(i)*4, x + Math.cos(i*1.25)*22, y-26 + Math.sin(i*2)*5); g.stroke(); } };
  if (kind === 'grand') {
    for (let row = 0; row < 9; row++) { g.fillStyle = row%2 ? '#2a3152' : '#232a47'; g.fillRect(L, top - 14 - row*11, R-L, 11); for (let x = L; x < R; x += 6) if (rnd() < .8) dot(x, top - 9 - row*11, 2.2, NEON[rnd()*5|0]); }
    for (let x = F.x; x <= F.r; x += (F.r-F.x)/4) { g.fillStyle = '#8b93ad'; g.fillRect(x-2, top-150, 4, 50); for (let i = -2; i <= 2; i++) dot(x + i*7, top-152, 3, '#fffbe0'); }
  } else if (kind === 'beach') {
    g.fillStyle = '#9fd8f0'; g.fillRect(L, L, R-L, top - 90 - L);
    for (let y = top-90; y < top; y += 9) { g.strokeStyle = '#ffffff55'; g.lineWidth = 1.5; g.beginPath(); for (let x = L; x < R; x += 14) { g.moveTo(x + (y%18), y); g.quadraticCurveTo(x+4 + (y%18), y-3, x+8 + (y%18), y); } g.stroke(); }
    dot(F.r - 60, top - 122, 20, '#ffd75e');
    for (let x = F.x - 20; x < F.r + 30; x += 120) palm(x + rnd()*30, F.y - 14);
  } else if (kind === 'heritage') {
    for (let x = L; x < R; ) { const w = 50 + rnd()*40, h = 40 + rnd()*44; g.fillStyle = ['#a9744a','#b98557','#96633e'][rnd()*3|0]; g.fillRect(x, top-h+20, w-4, h);
      for (let k = x; k < x+w-10; k += 10) tri(k+4, top-h+21, 9, 8, '#c99a6c');
      for (let k = x+8; k < x+w-16; k += 16) { tri(k+4, top-h+44, 8, 8, '#f3e2c0'); g.fillStyle = '#4a2b17'; g.fillRect(k, top-h+48, 8, 10); }
      g.fillStyle = '#3f7d6b'; g.fillRect(x + w/2 - 7, top-2, 12, 22); x += w; }
  } else if (kind === 'camp') {
    for (let i = 0; i < 9; i++) tri(L + i*(R-L)/8, top-20, 190 + rnd()*90, 40 + rnd()*40, '#4a2f45');
    dot(F.x + 70, top - 130, 16, '#f6efd0');
    for (let x = F.x; x < F.r; x += 130) { tri(x, top+18, 70, 40, '#8a2f2a'); tri(x, top+18, 24, 26, '#1b1020'); g.strokeStyle = '#e8d8b0'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x-30, top+2); g.lineTo(x, top-22); g.lineTo(x+30, top+2); g.stroke(); dot(x+55, top+14, 5, '#ff9f1c'); dot(x+55, top+11, 3, '#ffe066'); }
  } else if (kind === 'city') {
    for (let x = L; x < R; x += 36) { const h = 50 + rnd()*100; g.fillStyle = '#161d2e'; g.fillRect(x, top+20-h, 32, h); for (let y = top+28-h; y < top+10; y += 10) for (let k = 0; k < 3; k++) if (rnd() < .4) { g.fillStyle = NEON[rnd()*5|0]; g.fillRect(x+4+k*9, y, 4, 5); } }
    for (let i = 0; i < 40; i++) { g.fillStyle = '#9fd0ff22'; g.beginPath(); g.ellipse(F.x + rnd()*(F.r-F.x), F.b + 20 + rnd()*60, 8+rnd()*20, 3+rnd()*5, 0, 0, 7); g.fill(); }
  } else if (kind === 'snow') {
    g.fillStyle = '#8fb4d8'; g.fillRect(L, L, R-L, top-L);
    for (let i = 0; i < 10; i++) { const x = L + i*(R-L)/9, h = 90 + rnd()*60; tri(x, top+10, 190, h, '#56718f'); tri(x, top+10-h*.65, 190*.35, h*.35, '#f4f9ff'); }
    for (let x = L; x < R; x += 34) tri(x + rnd()*14, F.y-13, 20, 30 + rnd()*14, '#1f4a3a');
  } else if (kind === 'jungle') {
    for (let i = 0; i < 700; i++) { const x = L + rnd()*(R-L), y = L + rnd()*(B-L); if (x > F.x-40 && x < F.r+40 && y > F.y-20 && y < F.b+30) continue; dot(x, y, 7 + rnd()*13, ['#1d4a1a','#256024','#2f7a2c','#153a14'][rnd()*4|0]); }
    for (let x = F.x; x < F.r; x += 170) palm(x + rnd()*60, F.y - 15);
  } else if (kind === 'space') {
    for (let i = 0; i < 500; i++) { g.fillStyle = '#ffffff' + (rnd() < .5 ? '55' : 'cc'); g.fillRect(L + rnd()*(R-L), L + rnd()*(B-L), 1.2, 1.2); }
    dot(F.r - 90, top - 70, 42, '#c96f4a'); g.strokeStyle = '#ffd9a0aa'; g.lineWidth = 5; g.beginPath(); g.ellipse(F.r - 90, top - 70, 68, 14, -.3, 0, 7); g.stroke(); dot(F.x + 100, top - 100, 18, '#7df9ff');
  }
}
