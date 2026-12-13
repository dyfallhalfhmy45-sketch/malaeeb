'use strict';
/* ألعاب الأركيد الفردية */
const F = {x:24, y:26, r:456, b:258}, GOAL = {t:108, b:176};
function grass(t){
  const s = STADIUMS[SAVE.stadium];
  for (let i = 0; i < 9; i++) { ctx.fillStyle = i%2 ? s.g1 : s.g2; ctx.fillRect(-8, i*30, W+16, 30); }
}
function bigGoal(){
  ctx.fillStyle = '#ffffff22'; ctx.fillRect(130, 40, 220, 90);
  ctx.fillStyle = '#ffffff55'; for (let x = 138; x < 350; x += 11) ctx.fillRect(x, 40, .6, 90); for (let y = 50; y < 130; y += 11) ctx.fillRect(130, y, 220, .6);
  ctx.fillStyle = '#fff'; ctx.fillRect(126, 36, 5, 96); ctx.fillRect(349, 36, 5, 96); ctx.fillRect(126, 36, 228, 5);
}
function endArcade(mode, title, info, score, goldPer){
  if (G.opts.challenge !== undefined) {
    const c = CHALLENGES[G.opts.challenge], ok = mode === 'penalty' ? title.startsWith('فزت') : score >= c.target;
    emit('whistle', 0, 0, ''); return challengeDone(G.opts.challenge, ok, info);
  }
  G.over = true; emit('whistle', 0, 0, '');
  const g = earn(score*goldPer), rec = score > SAVE.best[mode];
  if (rec) { SAVE.best[mode] = score; SAVE.gems += 1; }
  persist();
  UI.overlay(title, `${info} · +${g} ذهب${rec ? ' · رقم قياسي جديد! +1 💎' : ''}`, [['إعادة', () => G.start(mode === 'bar' ? 'crossbar' : mode), 'primary'], ['القائمة', () => G.quit()]]);
}
/* ---------- تحدي الركلات (منظور خلفي) ---------- */
const Kicks = {
  init(){ this.n = 8; this.hits = 0; this.points = 0; this.t = 0; this.reset(); },
  reset(){
    this.aim = 0; this.power = .7; this.curve = 0; this.ball = null; this.wait = 0; this.prev = false;
    this.target = {x:rand(150, 330), y:0}; this.wallX = rand(180, 300);
  },
  step(){
    this.t++;
    const i = readInput(0, true), lv = 8 - this.n;
    this.wallPos = this.wallX + Math.sin(this.t*(.02 + lv*.004))*70;
    this.keeper = 240 + Math.sin(this.t*(.035 + lv*.005))*80;
    if (this.wait) {
      if (--this.wait === 0) { if (--this.n <= 0) this.finish(); else this.reset(); }
      return;
    }
    if (!this.ball) {
      /* يمين/يسار: الزاوية · أعلى/أسفل: القوة · تمرير/انزلاق: الدوران */
      this.aim = clamp(this.aim + i.x*.012, -.75, .75);
      this.power = clamp(this.power - i.y*.01, .35, 1);
      this.curve = clamp(this.curve + (i.slide ? .02 : 0) - (i.pass ? .02 : 0), -1, 1);
      if (i.shoot && !this.prev) {
        const v = 3 + this.power*4;
        this.ball = {x:240, y:235, vx:Math.sin(this.aim)*v, vy:-Math.cos(this.aim)*v};
        emit(this.power > .7 ? 'hard' : 'kick', 240, 235, '#fff', this.power*5);
      }
      this.prev = i.shoot; return;
    }
    const b = this.ball;
    b.vx += this.curve*.09; b.x += b.vx; b.y += b.vy; b.vx *= .995; b.vy *= .995;
    if (Math.abs(b.y-145) < 5 && Math.abs(b.x-this.wallPos) < 36) return this.end(false, 'ارتطمت بالحائط', 'post');
    if (Math.abs(b.y-62) < 6 && Math.abs(b.x-this.keeper) < 17) return this.end(false, 'تصدى الحارس!', 'post');
    for (const px of [130, 350]) if (Math.abs(b.y-45) < 8 && Math.abs(b.x-px) < 6) return this.end(false, 'في القائم!', 'post');
    if (b.y <= 45) {
      if (b.x > 133 && b.x < 347) {
        const bull = Math.abs(b.x-this.target.x) < 16; this.hits++; this.points += bull ? 3 : 1;
        SAVE.stats.kicks++; progress('kicks'); return this.end(true, bull ? 'في الهدف! +3' : 'هدف +1', 'goal');
      }
      return this.end(false, 'خارج المرمى', 'post');
    }
    if (b.x < 5 || b.x > W-5 || Math.hypot(b.vx, b.vy) < .3) this.end(false, 'خارج الملعب', 'post');
  },
  end(ok, msg, snd){ FX.say(msg, 60); emit(snd, this.ball.x, this.ball.y, ok ? '#ffcc33' : '#fff', 6, 24); this.wait = 65; },
  draw(){
    const s = STADIUMS[SAVE.stadium];
    for (let i = 0; i < 9; i++) { ctx.fillStyle = i%2 ? s.g1 : s.g2; ctx.fillRect(-8, i*30, W+16, 30); }
    ctx.fillStyle = '#ffffff30'; ctx.fillRect(130, 14, 220, 32);
    for (let x = 136; x < 350; x += 10) ctx.fillRect(x, 14, 1, 32);
    ctx.fillStyle = '#fff'; ctx.fillRect(127, 12, 4, 36); ctx.fillRect(349, 12, 4, 36); ctx.fillRect(127, 12, 226, 4);
    const tx = this.target.x;
    ctx.fillStyle = '#ff5a6a'; ctx.fillRect(tx-14, 20, 28, 22); ctx.fillStyle = '#fff'; ctx.fillRect(tx-9, 24, 18, 14); ctx.fillStyle = '#ff5a6a'; ctx.fillRect(tx-4, 28, 8, 6);
    drawChar(ctx, this.keeper || 240, 64, 'classic', 3, this.t/10, 1, true);
    for (let k = -2; k <= 2; k++) drawChar(ctx, (this.wallPos || 240) + k*14, 148, SAVE.style, (SAVE.kit+2)%KITS.length, 0, 1);
    drawChar(ctx, 225, 242, SAVE.style, SAVE.kit, 0, 1);
    if (!this.ball) {
      let x = 240, y = 235, vx = Math.sin(this.aim)*(3+this.power*4), vy = -Math.cos(this.aim)*(3+this.power*4);
      ctx.fillStyle = '#ffcc33';
      for (let n = 1; n <= 24; n++) { vx += this.curve*.09; x += vx; y += vy; vx *= .995; vy *= .995; if (n%3 === 0) ctx.fillRect(x-1, y-1, 3, 3); }
      drawBall(240, 235, '', 0);
    } else drawBall(this.ball.x, this.ball.y, this.power > .9 ? 'fire' : '', this.t);
    ctx.fillStyle = '#000b'; ctx.fillRect(8, 205, 108, 55);
    text(`القوة ${Math.round(this.power*100)}%`, 62, 222, 11, '#3ddc84');
    text(`الدوران ${Math.round(this.curve*100)}`, 62, 238, 11, '#3dffe0');
    text(`الزاوية ${Math.round(this.aim*57)}°`, 62, 254, 11, '#fff');
    UI.score(`${this.points} نقطة`, `ركلات متبقية: ${this.n}`);
  },
  finish(){
    if (G.opts.challenge !== undefined) return challengeDone(G.opts.challenge, this.points >= CHALLENGES[G.opts.challenge].target, `${this.points} نقطة`);
    G.over = true;
    const g = earn(this.points*12); if (this.hits >= 6) SAVE.gems += 2; persist();
    UI.overlay('انتهى التحدي', `أصبت ${this.hits} من 8 · ${this.points} نقطة · +${g} ذهب${this.hits >= 6 ? ' · +2 جوهرة' : ''}`,
      [['إعادة', () => G.start('kicks'), 'primary'], ['القائمة', () => G.quit()]]);
  }
};

/* ---------- مسار المراوغة ---------- */
const Runner = {
  init(level){
    this.level = level; this.len = 1400 + level*220; this.x = 40; this.y = 142; this.vy = 0; this.t = 0;
    this.time = 22 + level*1.5; this.lives = 3; this.stun = 0; this.safe = 0; this.shot = null; this.obs = [];
    const gap = Math.max(52, 105 - level*6);
    for (let x = 250; x < this.len-160; x += gap) {
      const k = pick(['cone','cone','def','def','trap','boost']);
      this.obs.push({x:x+rand(-10, 10), y:rand(55, 225), k, ph:rand(0, 7)});
      if (level > 2 && Math.random() < .5) this.obs.push({x:x+20, y:rand(55, 225), k:'cone', ph:0});
    }
    this.boost = 0;
  },
  step(){
    this.t++;
    const i = readInput(0, true);
    this.time -= 1/60;
    if (this.shot) {
      const s = this.shot; s.x += 7; s.y += s.vy;
      const ky = 142 + Math.sin(this.t*(.04 + this.level*.006))*30;
      if (s.x >= this.len-14 && s.x < this.len-4 && Math.abs(s.y-ky) < 11) return this.finish(false, 'تصدى الحارس!');
      if (s.x >= this.len) return this.finish(s.y > GOAL.t && s.y < GOAL.b, s.y > GOAL.t && s.y < GOAL.b ? 'هـــدف!' : 'خارج المرمى');
      return;
    }
    if (this.time <= 0) return this.finish(false, 'انتهى الوقت');
    if (this.stun) this.stun--; if (this.safe) this.safe--; if (this.boost) this.boost--;
    let sp = 1.9 + i.x*.9 + (this.boost ? 1.4 : 0); if (this.stun) sp = .4;
    this.x = Math.min(this.x+sp, this.len-60);
    const grip = STADIUMS[SAVE.stadium].grip;
    this.vy += (i.y*2.6 - this.vy) * .4 * grip; this.y = clamp(this.y+this.vy, F.y+8, F.b-8);
    if (i.shoot && this.x > this.len-230) { this.shot = {x:this.x+10, y:this.y, vy:clamp((142 + i.y*30 - this.y)/((this.len-this.x)/7), -3, 3)}; emit('hard', 100, this.y, '#fff', 6); return; }
    for (const o of this.obs) {
      if (o.k === 'def') o.y = clamp(o.y + Math.sin(this.t*.04 + o.ph)*(1 + this.level*.15), 40, 244);
      if (o.gone || Math.abs(o.x-this.x) > 11 || Math.abs(o.y-this.y) > 11) continue;
      o.gone = true;
      if (o.k === 'boost') { this.boost = 90; emit('power', 100, this.y, '#ffd23f'); }
      else if (i.slide && o.k === 'cone') emit('slide', 100, this.y, '#ff8a3d', 3);
      else if (!this.safe) {
        this.lives--; this.safe = 70; this.stun = o.k === 'trap' ? 55 : 28; emit('boom', 100, this.y, '#ff5a6a', 7);
        if (this.lives <= 0) return this.finish(false, 'أوقفك الدفاع');
      }
    }
  },
  draw(){
    const s = STADIUMS[SAVE.stadium], cam = (this.shot ? Math.min(this.shot.x, this.len-300) : Math.min(this.x-100, this.len-400));
    ctx.fillStyle = '#0c1122'; ctx.fillRect(-8, -8, W+16, H+16);
    for (let i = -1; i < 15; i++) { const n = Math.floor(cam/40)+i; ctx.fillStyle = n%2 ? s.g1 : s.g2; ctx.fillRect(n*40-cam, F.y, 40, F.b-F.y); }
    ctx.fillStyle = s.line; ctx.fillRect(-8, F.y, W+16, 2); ctx.fillRect(-8, F.b, W+16, 2); ctx.fillRect(this.len-230-cam, F.y, 2, F.b-F.y);
    const gx = this.len-cam; ctx.fillStyle = '#ffffff44'; ctx.fillRect(gx, GOAL.t, 20, 68); ctx.fillStyle = '#fff'; ctx.fillRect(gx, GOAL.t-3, 22, 3); ctx.fillRect(gx, GOAL.b, 22, 3);
    for (const o of this.obs) {
      const x = o.x-cam; if (x < -20 || x > W+20 || (o.gone && o.k !== 'def')) continue;
      if (o.k === 'def') drawChar(ctx, x, o.y, 'classic', (SAVE.kit+1)%KITS.length, this.t/8, -1);
      else if (o.k === 'cone') { ctx.fillStyle = '#ff7a1a'; ctx.fillRect(x-6, o.y+3, 12, 3); ctx.fillRect(x-4, o.y-2, 8, 5); ctx.fillRect(x-2, o.y-8, 4, 6); ctx.fillStyle = '#fff'; ctx.fillRect(x-4, o.y-1, 8, 2); }
      else if (o.k === 'trap') { ctx.fillStyle = '#222'; ctx.fillRect(x-9, o.y-2, 18, 7); ctx.fillStyle = '#ff5a6a'; for (let k = -8; k < 8; k += 5) ctx.fillRect(x+k, o.y-6, 2, 5); }
      else { ctx.fillStyle = '#ffd23f'; ctx.fillRect(x-7, o.y-7, 14, 14); text('⚡', x, o.y+4, 10, '#000'); }
    }
    drawChar(ctx, gx-10, 142 + Math.sin(this.t*(.04 + this.level*.006))*30, 'robot', 3, 0, -1, true);
    if (!this.safe || this.t%8 < 4) drawChar(ctx, this.x-cam, this.y, SAVE.style, SAVE.kit, this.t/6, 1);
    const b = this.shot || {x:this.x+9, y:this.y+4};
    drawBall(b.x-cam, b.y, this.boost ? 'speed' : '', this.t);
    if (!this.shot && this.x > this.len-230) text('سدّد الآن!', W/2, 48, 16, '#ffcc33');
    ctx.fillStyle = '#000a'; ctx.fillRect(140, 262, 200, 5); ctx.fillStyle = '#3ddc84'; ctx.fillRect(140, 262, 200*this.x/this.len, 5);
    UI.score(`المرحلة ${this.level} · ${'❤'.repeat(Math.max(0, this.lives))}`, `${Math.max(0, this.time).toFixed(1)}ث`);
  },
  finish(win, msg){
    G.over = true; let info = msg;
    if (win) {
      emit('goal', this.len, 142, '#ffcc33', 8, 40); progress('goals'); SAVE.stats.goals++;
      info += ` · +${earn(40 + this.level*15)} ذهب`;
      if (this.level >= SAVE.stats.runner) SAVE.stats.runner = this.level+1;
    } else emit('whistle', 0, 0, '');
    persist();
    UI.overlay(win ? 'اجتزت المسار!' : 'حاول مرة أخرى', info,
      [[win ? 'المرحلة التالية' : 'إعادة', () => G.start('runner', {level:win ? this.level+1 : this.level}), 'primary'], ['القائمة', () => G.quit()]]);
  }
};

/* ---------- ركلات الترجيح: سدّد ثم احرس ---------- */
const Penalty = {
  init(){ this.scores = [[], []]; this.turn = 0; this.t = 0; this.reset(); },
  reset(){ this.aim = {x:240, y:90}; this.shot = null; this.wait = 0; this.prev = true; this.dive = {x:240, y:105}; this.cpu = null; this.windup = this.turn ? 100 : 0; },
  step(){
    this.t++;
    const i = readInput(0, true), attack = this.turn === 0;
    if (this.wait) { if (--this.wait === 0) this.next(); return; }
    if (!this.shot) {
      if (attack) {
        this.aim.x = clamp(this.aim.x + i.x*2.6 + Math.sin(this.t/9)*.8, 116, 364); this.aim.y = clamp(this.aim.y + i.y*2 + Math.cos(this.t/7)*.6, 26, 126);
        if (i.shoot && !this.prev) this.fire(this.aim.x, this.aim.y, {x:pick([170,240,310]), y:pick([70,105])});
        this.prev = i.shoot;
      } else {
        this.dive.x = clamp(this.dive.x + i.x*3.4, 145, 335); this.dive.y = clamp(this.dive.y + i.y*3, 62, 112);
        if (--this.windup <= 0) this.fire(rand(145, 335), rand(52, 122), null);
      }
      return;
    }
    const s = this.shot; s.k += 1/32;
    if (!attack) { this.dive.x = clamp(this.dive.x + i.x*3.4, 145, 335); this.dive.y = clamp(this.dive.y + i.y*3, 62, 112); }
    else { this.dive.x += (this.cpu.x - this.dive.x)*.09; this.dive.y += (this.cpu.y - this.dive.y)*.09; }
    if (s.k >= 1) {
      const inside = s.tx > 132 && s.tx < 348 && s.ty > 42;
      const saved = inside && Math.abs(s.tx - this.dive.x) < 30 && Math.abs(s.ty - this.dive.y) < 30;
      const goal = inside && !saved;
      this.scores[this.turn].push(goal);
      if (goal && attack) { SAVE.stats.goals++; progress('goals'); }
      FX.say(goal ? 'هدف!' : saved ? 'تصدّي!' : 'خارج!', 60); emit(goal ? 'goal' : 'post', s.tx, s.ty, goal ? '#ffcc33' : '#fff', 6, 30); this.wait = 75;
    }
  },
  fire(tx, ty, cpu){ this.shot = {tx, ty, k:0}; this.cpu = cpu; emit('hard', 240, 225, '#fff', 4); },
  next(){
    const [a, b] = this.scores, sum = l => l.filter(Boolean).length;
    this.turn = 1 - this.turn;
    if (this.turn === 0) {
      const n = a.length, left = Math.max(0, 5-n);
      if (Math.abs(sum(a)-sum(b)) > left || (n >= 5 && sum(a) !== sum(b))) {
        const win = sum(a) > sum(b); if (win) progress('wins');
        return endArcade('penalty', win ? 'فزت بالترجيح! 🏆' : 'خسرت الترجيح', `${sum(a)} - ${sum(b)}`, sum(a), win ? 30 : 10);
      }
    }
    this.reset();
  },
  draw(){
    grass(); bigGoal();
    const attack = this.turn === 0;
    ctx.save(); ctx.translate(this.dive.x, this.dive.y); ctx.scale(2.4, 2.4);
    ctx.rotate(this.shot ? clamp((this.dive.x-240)/90, -1.1, 1.1) : 0);
    drawChar(ctx, 0, 0, attack ? 'robot' : SAVE.style, attack ? 3 : SAVE.kit, 0, 1, true, {fy:attack ? 1 : -1, moving:false, t:this.t});
    ctx.restore();
    ctx.save(); ctx.translate(200, 232); ctx.scale(2.2, 2.2); drawChar(ctx, 0, 0, attack ? SAVE.style : 'classic', attack ? SAVE.kit : 1, 0, 1, false, {fy:-1, moving:false, t:this.t}); ctx.restore();
    const s = this.shot, k = s ? Math.min(1, s.k) : 0;
    const x = s ? 240 + (s.tx-240)*k : 240, y = s ? 225 + (s.ty-225)*k : 225;
    ctx.save(); ctx.translate(x, y); ctx.scale(2.4 - k, 2.4 - k); drawBall(0, 0, '', this.t); ctx.restore();
    if (!s && attack) { ctx.strokeStyle = '#ffcc33'; ctx.lineWidth = 2; ctx.strokeRect(this.aim.x-9, this.aim.y-9, 18, 18); }
    if (!s && !attack) text('حرّك الحارس!', W/2, 160, 16, '#ffcc33');
    const row = l => l.map(v => v ? '🟢' : '🔴').join(' ') || '—';
    text(`أنت ${row(this.scores[0])}`, 90, 258, 10, '#fff'); text(`الخصم ${row(this.scores[1])}`, 390, 258, 10, '#fff');
    UI.score(`${this.scores[0].filter(Boolean).length} - ${this.scores[1].filter(Boolean).length}`, attack ? 'دورك: سدّد' : 'دورك: احرس');
  }
};

/* ---------- تحدي الحارس ---------- */
const Keeper = {
  init(){ this.x = 240; this.y = 200; this.saves = 0; this.lives = 3; this.balls = []; this.t = 0; this.next = 60; this.dive = 0; this.vx = 0; },
  step(){
    this.t++;
    const i = readInput(0, true);
    if (this.dive) this.dive--;
    else if ((i.shoot || i.slide) && Math.abs(i.x) > .3) { this.dive = 24; this.vx = i.x*7; emit('slide', this.x, this.y, ''); }
    this.vx = this.dive ? this.vx*.91 : this.vx + (i.x*3.6 - this.vx)*.3;
    this.x = clamp(this.x + this.vx, 110, 370); this.y = clamp(this.y + i.y*2, 170, 225);
    if (--this.next <= 0) {
      const lv = Math.min(30, this.saves);
      this.next = Math.max(28, 75 - lv*2);
      const sx = rand(60, 420), tx = rand(125, 355), dur = Math.max(34, 78 - lv*1.7);
      this.balls.push({x:sx, y:20, vx:(tx-sx)/dur, vy:(250-20)/dur, curve:this.saves > 8 ? rand(-.05, .05) : 0, z:rand(0, 26)});
      emit('kick', sx, 20, '#fff');
    }
    this.balls = this.balls.filter(b => {
      b.vx += b.curve; b.x += b.vx; b.y += b.vy;
      const reach = this.dive ? 30 : 15;
      if (Math.abs(b.y - this.y) < 9 && Math.abs(b.x - this.x) < reach) { this.saves++; emit('post', b.x, b.y, '#3ddc84', 4); FX.say('تصدّي!', 25); return false; }
      if (b.y > 248) {
        if (b.x > 132 && b.x < 348) { this.lives--; emit('boom', b.x, b.y, '#ff5a6a', 7); FX.say('هدف عليك', 40); }
        return false;
      }
      return true;
    });
    if (this.lives <= 0) endArcade('keeper', 'انتهت المباراة', `تصديت لـ ${this.saves} كرة`, this.saves, 8);
  },
  draw(){
    grass();
    ctx.fillStyle = '#ffffff22'; ctx.fillRect(132, 248, 216, 22); ctx.fillStyle = '#fff'; ctx.fillRect(129, 244, 4, 26); ctx.fillRect(347, 244, 4, 26); ctx.fillRect(60, 160, 360, 1.5);
    for (const b of this.balls) drawBall(b.x, b.y, '', this.t, b.z*(1 - b.y/260));
    ctx.save(); ctx.translate(this.x, this.y); ctx.scale(1.8, 1.8); if (this.dive) ctx.rotate(this.vx > 0 ? 1.2 : -1.2);
    drawChar(ctx, 0, 0, SAVE.style, SAVE.kit, this.t/8, 1, true, {fy:-1, moving:Math.abs(this.vx) > .5 && !this.dive, t:this.t}); ctx.restore();
    UI.score(`${this.saves} تصدي`, `${'❤'.repeat(Math.max(0, this.lives))} · زر التسديد + اتجاه = قفزة`);
  }
};

/* ---------- تنطيط الكرة ---------- */
const Juggle = {
  init(){ this.x = 240; this.b = {x:240, y:60, vx:0, vy:0, a:0}; this.count = 0; this.t = 0; this.kick = 0; this.prev = true; },
  step(){
    this.t++;
    const i = readInput(0, true), b = this.b;
    this.x = clamp(this.x + i.x*3.5, 30, 450);
    if (this.kick) this.kick--;
    if (i.shoot && !this.prev && !this.kick) this.kick = 14;
    this.prev = i.shoot;
    b.vy += .16; b.x += b.vx; b.y += b.vy; b.vx *= .995; b.a += b.vx*.6;
    if (b.x < 12 || b.x > 468) { b.x = clamp(b.x, 12, 468); b.vx *= -.85; }
    if (b.vy > 0 && b.y > 200 && b.y < 245 && Math.abs(b.x - this.x) < 30 && this.kick > 4) {
      this.count++; this.kick = 0;
      b.vy = -rand(5.6, 6.6); b.vx = (b.x - this.x)*.11 + rand(-.6, .6)*Math.min(3, 1 + this.count/10);
      emit('kick', b.x, b.y+6, this.count % 10 ? '#fff' : '#ffcc33', this.count % 10 ? 0 : 5);
      if (this.count % 10 === 0) FX.say(`${this.count}! رائع`, 50);
    }
    if (b.y > 252) endArcade('juggle', 'سقطت الكرة', `نططت ${this.count} مرة`, this.count, 5);
  },
  draw(){
    grass(); ctx.fillStyle = '#0003'; ctx.fillRect(0, 254, W, 16);
    ctx.save(); ctx.translate(this.x, 232); ctx.scale(2.5, 2.5); drawChar(ctx, 0, this.kick > 4 ? -3 : 0, SAVE.style, SAVE.kit, this.kick ? 1 : 0, 1, false, {fy:1, moving:this.kick > 0, t:this.t}); ctx.restore();
    ctx.save(); ctx.translate(this.b.x, this.b.y); ctx.scale(2.3, 2.3); drawBall(0, 0, this.count >= 20 ? 'fire' : '', this.b.a/8); ctx.restore();
    text(String(this.count), W/2, 50, 34, '#fff');
    UI.score(`${this.count} تنطيطة`, `الأفضل ${SAVE.best.juggle} · اضغط تسديد والكرة قريبة`);
  }
};

const ARCADE = {kicks:Kicks, runner:{init(o){ Runner.init((o && o.level) || SAVE.stats.runner); }, step(){ Runner.step(); }, draw(){ Runner.draw(); }}, penalty:Penalty, keeper:Keeper, juggle:Juggle};
