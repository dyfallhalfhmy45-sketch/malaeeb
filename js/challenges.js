'use strict';
/* مسيرة التحديات + ألعاب التسديد الفيزيائية (العارضة، الأهداف، السلة) */
const CHALLENGES = [
  {n:'أول خطوة',d:'سجّل هدفين خلال 60 ثانية',mode:'match',ch:{time:60,goals:2},diff:1,gold:100},
  {n:'ريمونتادا',d:'أنت متأخر 0-2، اقلبها وفز',mode:'match',ch:{time:100,start:[0,2],win:true},diff:2,gold:250},
  {n:'الدقيقة القاتلة',d:'تعادل 1-1 وباقي 30 ثانية، احسمها',mode:'match',ch:{time:30,start:[1,1],win:true},diff:3,gold:250},
  {n:'المدفعجي',d:'سجّل هدفاً من بعيد',mode:'match',ch:{time:120,long:1},diff:2,gold:250},
  {n:'ملك التدبيل',d:'تخطَّ 4 مدافعين بالمهارات',mode:'match',ch:{time:120,beats:4},diff:2,gold:200},
  {n:'الشباك النظيفة',d:'فز دون أن تستقبل أي هدف',mode:'match',ch:{time:90,clean:true},diff:3,gold:300},
  {n:'تحت القصف',d:'فز في طور المدافع',mode:'chaos',ch:{time:100,win:true},diff:3,gold:300},
  {n:'قاهر الأسطورة',d:'فز على أصعب بوت',mode:'match',ch:{time:120,win:true},diff:5,gold:600},
  {n:'عين الصقر',d:'العارضة: 3 إصابات',mode:'crossbar',target:3,gold:150},
  {n:'سيد العارضة',d:'العارضة: 6 إصابات',mode:'crossbar',target:6,gold:350},
  {n:'محطم الأهداف',d:'الأهداف: 12 نقطة',mode:'targets',target:12,gold:200},
  {n:'سلة بالقدم',d:'أدخل 4 كرات في السلة',mode:'hoop',target:4,gold:250},
  {n:'السحر المنحني',d:'الركلات: 10 نقاط',mode:'kicks',target:10,gold:250},
  {n:'الأخطبوط',d:'تصدَّ لـ 15 كرة',mode:'keeper',target:15,gold:250},
  {n:'رجل الأعصاب',d:'افز بركلات الترجيح',mode:'penalty',target:1,gold:200},
  {n:'بهلوان',d:'نطّط الكرة 25 مرة',mode:'juggle',target:25,gold:200}
];
function challengeStart(i){
  const c = CHALLENGES[i];
  G.start(c.mode, {opp:'bot', diff:c.diff || 3, ch:c.ch, challenge:i, stadium:SAVE.stadium});
  FX.say(c.d, 160);
}
function challengeDone(i, ok, info){
  const c = CHALLENGES[i];
  if (ok && !SAVE.done.includes(i)) { SAVE.done.push(i); SAVE.gems += 3; info += ` · +${earn(c.gold)} ذهب · +3 💎`; }
  persist(); G.over = true;
  const next = ok && i+1 < CHALLENGES.length ? [['التحدي التالي', () => challengeStart(i+1), 'primary']] : [['إعادة', () => challengeStart(i), 'primary']];
  UI.overlay(ok ? '✅ أنجزت التحدي' : 'ما ضبطت، جرّب مرة ثانية', info, [...next, ['القائمة', () => G.quit()]]);
}

/* ---------- محرك قذف مشترك: زاوية + قوة + دوران + ارتداد فيزيائي ---------- */
function shooter(cfg){
  return {
    init(){ this.n = cfg.shots; this.score = 0; this.t = 0; this.streak = 0; this.state = {}; this.reset(); },
    reset(){ this.angle = .75; this.power = 0; this.phase = 0; this.ball = null; this.wait = 0; this.held = true; this.wind = cfg.wind ? rand(-.014, .014) : 0; this.spin = 0; this.shake = 0; cfg.setup(this); },
    launch(){ const v = 4 + this.power*5.2; return {x:this.px, y:222, vx:Math.cos(this.angle)*v, vy:-Math.sin(this.angle)*v, spin:this.spin, rot:0, hit:false, life:0}; },
    move(b){ b.vx += this.wind + 0; b.vy += .17; b.vy -= b.spin*b.vx*.012; b.vx *= .997; b.vy *= .997; b.x += b.vx; b.y += b.vy; b.rot += b.vx*.4; b.life++; },
    step(){
      this.t++; this.shake *= .9;
      if (cfg.tick) cfg.tick(this);
      const i = readInput(0, true);
      if (this.wait) { if (--this.wait === 0) { if (--this.n <= 0) this.finish(); else this.reset(); } return; }
      if (!this.ball) {
        this.angle = clamp(this.angle - i.y*.012, .15, 1.35);
        this.spin = clamp(this.spin + i.x*.02, -1, 1);
        if (i.shoot) { this.phase += .02 + this.score*.0006; this.power = 1 - Math.abs(1 - this.phase % 2); }
        else if (!this.held && this.phase) { this.ball = this.launch(); emit(this.power > .7 ? 'hard' : 'kick', this.px, 222, '#fff', this.power*4); }
        this.held = !i.shoot; return;
      }
      const b = this.ball; this.move(b);
      cfg.collide(this, b);
      if (this.wait) return;
      if (b.y > 228 && b.vy > 0) { b.y = 228; b.vy *= -.55; b.vx *= .7; b.spin *= .5; if (Math.abs(b.vy) < 1.2) return this.end(false); emit('kick', b.x, 228, ''); }
      if (b.x > W+20 || b.x < -20 || b.life > 420) this.end(false);
    },
    end(ok, pts=1, msg){
      if (this.wait) return;
      if (ok) { this.streak++; const bonus = this.streak >= 3 ? 1 : 0; this.score += pts + bonus; FX.say(msg + (bonus ? ' · سلسلة +1' : ''), 60); emit('goal', this.ball.x, this.ball.y, '#c6ff00', 7, 36); }
      else { this.streak = 0; FX.say('ضاعت', 45); emit('post', this.ball.x, this.ball.y, '#fff'); }
      this.wait = 65;
    },
    finish(){ endArcade(cfg.id, 'انتهى التحدي', `النتيجة ${this.score}`, this.score, cfg.gold); },
    draw(){
      const s = STADIUMS[SAVE.stadium];
      const sky = ctx.createLinearGradient(0, 0, 0, 232); sky.addColorStop(0, '#171447'); sky.addColorStop(1, '#8a3d6b'); ctx.fillStyle = sky; ctx.fillRect(-300, -300, W+600, H+600);
      for (let k = 0; k < 14; k++) { ctx.fillStyle = '#12102a'; ctx.fillRect(k*36, 190 - (k*47)%50, 30, 60 + (k*47)%50); ctx.fillStyle = '#ffd772'; ctx.fillRect(k*36+6, 200 - (k*47)%50, 4, 5); }
      ctx.fillStyle = s.g1; ctx.fillRect(-300, 232, W+600, 340); ctx.fillStyle = '#ffffff66'; ctx.fillRect(-300, 232, W+600, 2);
      cfg.draw(this);
      ctx.save(); ctx.translate(this.px - 14, 222); ctx.scale(2, 2); drawChar(ctx, 0, 0, SAVE.style, SAVE.kit, 0, 1, false, {moving:false, t:this.t, mood:this.wait ? (this.streak ? 'happy' : 'sad') : this.phase ? 'focus' : 'calm', pose:this.ball && this.ball.life < 14 ? 'kick' : '', pk:this.ball ? this.ball.life/14 : 0}); ctx.restore();
      if (!this.ball) {
        /* معاينة المسار: تقصر كلما زادت نقاطك */
        const b = this.launch(); if (!this.phase) { b.vx = Math.cos(this.angle)*7; b.vy = -Math.sin(this.angle)*7; }
        ctx.fillStyle = '#c6ff00'; for (let n = 1; n <= Math.max(10, 30 - this.score*2); n++) { this.move(b); if (n%3 === 0) ctx.fillRect(b.x-1.2, b.y-1.2, 2.4, 2.4); }
        drawBall(this.px, 222, '', 0);
      } else { ctx.save(); ctx.translate(this.ball.x, this.ball.y); ctx.scale(1.3, 1.3); drawBall(0, 0, this.power > .9 ? 'fire' : '', this.ball.rot); ctx.restore(); }
      ctx.fillStyle = '#000b'; ctx.fillRect(10, 250, 110, 10); ctx.fillStyle = this.power > .85 ? '#ff5a6a' : '#c6ff00'; ctx.fillRect(12, 252, 106*this.power, 6);
      if (this.wind) text(`الرياح ${this.wind > 0 ? '→' : '←'} ${Math.round(Math.abs(this.wind)*1000)}`, 60, 32, 12, '#8fe3ff');
      UI.score(`${this.score} نقطة`, `كرات: ${this.n} · أعلى/أسفل للزاوية · يمين/يسار للدوران`);
    }
  };
}
/* ارتداد الكرة عن نقطة صلبة */
function bouncePoint(b, x, y, r, e=.72){
  const dx = b.x-x, dy = b.y-y, d = Math.hypot(dx, dy) || 1;
  if (d >= r) return false;
  const nx = dx/d, ny = dy/d, dot = b.vx*nx + b.vy*ny;
  if (dot < 0) { b.vx -= (1+e)*dot*nx; b.vy -= (1+e)*dot*ny; }
  b.x = x + nx*r; b.y = y + ny*r; return true;
}
const CrossbarGame = shooter({
  id:'bar', shots:10, wind:true, gold:30,
  setup(s){ s.px = rand(60, 210); },
  collide(s, b){
    if (bouncePoint(b, 398, 122, 12)) { if (!b.hit) { b.hit = true; s.shake = 9; s.score += 1; s.streak++; FX.say(s.streak >= 3 ? 'العارضة! سلسلة 🔥' : 'العارضة! 🎯', 60); if (s.streak >= 3) s.score++; emit('post', 398, 122, '#c6ff00', 9, 40); } }
    if (b.hit && (b.y > 200 || b.x < 250)) { s.wait = 50; }
    if (!b.hit && b.x > 404 && b.x < 446 && b.y > 130) s.end(false);
  },
  draw(s){
    const sh = Math.sin(s.t*2)*s.shake*.4;
    ctx.strokeStyle = '#ffffff55'; ctx.lineWidth = .7; ctx.beginPath(); for (let y = 130; y <= 232; y += 9) { ctx.moveTo(400, y); ctx.lineTo(448, y); } for (let x = 400; x <= 448; x += 8) { ctx.moveTo(x, 122); ctx.lineTo(x, 232); } ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.fillRect(396, 122 + sh, 5, 110 - sh); ctx.fillRect(398, 119 + sh, 50, 4); ctx.beginPath(); ctx.arc(398, 122 + sh, 6, 0, 7); ctx.fill();
  }
});
const TargetsGame = shooter({
  id:'targets', shots:10, wind:false, gold:12,
  setup(s){ s.px = 70; if (!s.state.list || s.state.list.every(t => t.dead)) s.state.list = [0,1,2,3].map(i => ({x:250 + i*56 + rand(-12, 12), y:rand(60, 200), r:i === 3 ? 9 : 15, pts:i === 3 ? 3 : 1, v:rand(.5, 1.2)*(Math.random() < .5 ? -1 : 1), dead:false})); },
  tick(s){ for (const t of s.state.list) { t.y += t.v; if (t.y < 45 || t.y > 210) t.v *= -1; } },
  collide(s, b){ const t = s.state.list.find(t => !t.dead && Math.hypot(b.x-t.x, b.y-t.y) < t.r+5); if (t) { t.dead = true; FX.burst(t.x, t.y, '#ff3d8b', 24, 4); s.end(true, t.pts, `+${t.pts}`); } },
  draw(s){ for (const t of s.state.list) if (!t.dead) { ['#fff','#ff3d8b','#fff','#ff3d8b'].forEach((c, i) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(t.x, t.y, t.r*(1 - i*.24), 0, 7); ctx.fill(); }); } }
});
const HoopGame = shooter({
  id:'hoop', shots:10, wind:false, gold:30,
  setup(s){ s.px = rand(50, 190); s.state.y = rand(80, 140); },
  collide(s, b){
    const y = s.state.y;
    bouncePoint(b, 380, y, 7, .6); bouncePoint(b, 420, y, 7, .6);
    if (b.x > 424 && b.x < 436 && b.y < y+6 && b.y > y-60 && b.vx > 0) { b.x = 424; b.vx *= -.6; emit('post', b.x, b.y, '#fff', 3); }
    if (b.vy > 0 && b.y > y && b.y - b.vy <= y && b.x > 385 && b.x < 415) s.end(true, 1, 'دخلت! 🏀');
  },
  draw(s){ const y = s.state.y; ctx.fillStyle = '#e8ecff'; ctx.fillRect(428, y-60, 6, 70); ctx.fillStyle = '#8b93ad'; ctx.fillRect(432, y, 4, 232-y); ctx.strokeStyle = '#ffffff88'; ctx.lineWidth = .8; ctx.beginPath(); for (let i = 0; i <= 5; i++) { ctx.moveTo(380 + i*8, y); ctx.lineTo(387 + i*5.2, y+28); } ctx.moveTo(383, y+10); ctx.lineTo(417, y+10); ctx.stroke(); ctx.strokeStyle = '#ff7a18'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(380, y); ctx.lineTo(430, y); ctx.stroke(); }
});
ARCADE.crossbar = CrossbarGame; ARCADE.targets = TargetsGame; ARCADE.hoop = HoopGame;
