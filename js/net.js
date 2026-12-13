'use strict';
/* الأونلاين: اتصال WebRTC مباشر عبر PeerJS. المضيف هو صاحب المحاكاة، والضيف يرسل أزراره فقط. */
const PREFIX = 'malaeeb-v6-';
const PKEYS = ['x','y','vx','vy','fx','fy','frame','charge','over','slide','stun','stam','energy','trick','tt','tdur','kick','jz'];
const Net = {
  peer:null, conn:null, remote:NOINPUT(), timer:0, watch:0, lastSeen:0, frame:0,
  status(s){
    const e = $('#net');
    e.className = 'badge ' + (s === 'on' ? 'on' : s === 'wait' ? 'wait' : 'off');
    e.textContent = s === 'on' ? 'متصل' : s === 'wait' ? 'جاري الاتصال' : 'أوفلاين';
  },
  available(){
    if (!window.Peer || !window.RTCPeerConnection) { toast('متصفحك لا يدعم اللعب المباشر'); return false; }
    if (!navigator.onLine) { toast('لا يوجد إنترنت — العب أوفلاين'); return false; }
    return true;
  },
  look(){ return {kit:SAVE.kit, style:SAVE.style, ball:SAVE.ball, name:SAVE.name, lg:SAVE.classic.lg, team:SAVE.classic.team, side:findTeam(SAVE.classic.lg, SAVE.classic.team)}; },
  cleanTeam(t){
    const col = v => /^#[0-9a-f]{6}$/i.test(v) ? v : '#2b6fff';
    t = t || {};
    return {n:String(t.n || 'الخصم').slice(0, 24), a:col(t.a), b:col(t.b), r:Number.isFinite(t.r) ? clamp(t.r, 55, 95) : 75};
  },
  cleanLook(l){
    l = l || {};
    return {kit:Number.isInteger(l.kit) && KITS[l.kit] ? l.kit : 1, style:Object.hasOwn(STYLES, l.style) ? l.style : 'classic',
      ball:Object.hasOwn(BALLS, l.ball) ? l.ball : 'fire', name:String(l.name || 'خصم').slice(0, 24),
      lg:Object.hasOwn(LEAGUES, l.lg) ? l.lg : 'spl', side:l.side ? this.cleanTeam(l.side) : null, team:Number.isInteger(l.team) && l.team >= 0 && l.team < 20 ? l.team : 1};
  },
  host(mode, onCode){
    this.close(); if (!this.available()) return false;
    this.status('wait');
    const code = String(Math.floor(100000 + Math.random()*900000));
    const peer = this.peer = new Peer(PREFIX + code);
    this.timer = setTimeout(() => this.fail('تعذر الوصول لخادم الغرف'), 12000);
    peer.on('open', () => { clearTimeout(this.timer); onCode(code); });
    peer.on('connection', c => {
      if (this.conn) { c.on('open', () => { c.send({t:'full'}); setTimeout(() => c.close(), 300); }); return; }
      this.conn = c;
      c.on('data', d => this.onHost(d, mode));
      c.on('close', () => this.lost(c));
      c.on('error', () => this.lost(c));
    });
    peer.on('error', () => { if (!G.net) this.fail('خطأ في الاتصال'); });
    return true;
  },
  onHost(d, mode){
    if (!d || typeof d !== 'object') return;
    this.lastSeen = Date.now();
    if (d.t === 'hello' && !G.net) {
      this.guestLook = this.cleanLook(d.look); this.mode = mode; this.status('on'); this.rematch(); this.monitor();
    } else if (d.t === 'in') {
      const n = v => Number.isFinite(v) ? clamp(v, -1, 1) : 0;
      this.remote = {x:n(d.x), y:n(d.y), shoot:!!d.shoot, pass:!!d.pass, slide:!!d.slide, sprint:!!d.sprint, skill:!!d.skill, sx:n(d.sx), sy:n(d.sy)};
    } else if (d.t === 'bye') this.lost(this.conn);
  },
  rematch(){
    if (!this.conn) return;
    this.remote = NOINPUT(); G.net = {role:'host'};
    const g = this.guestLook, c = SAVE.classic;
    const opts = {opp:'online', diff:3, oppLook:g, stadium:SAVE.stadium, size:c.size, len:c.len === 90 ? 90 : c.len, lg:c.lg, team:c.team, olg:g.lg, oppTeam:g.team, teams:[findTeam(c.lg, c.team), g.side || findTeam(g.lg, g.team)]};
    G.start(this.mode, opts);
    this.conn.send({t:'start', mode:this.mode, opts, looks:G.m.looks});
  },
  join(code){
    this.close(); if (!this.available()) return this.offline('تعذر الأونلاين');
    this.status('wait');
    const peer = this.peer = new Peer();
    this.timer = setTimeout(() => this.offline('لم يتم العثور على الخصم'), 12000);
    peer.on('open', () => {
      const c = this.conn = peer.connect(PREFIX + code, {reliable:true});
      c.on('open', () => c.send({t:'hello', look:this.look()}));
      c.on('data', d => this.onGuest(d));
      c.on('close', () => this.lost(c));
      c.on('error', () => this.lost(c));
    });
    peer.on('error', () => { if (!G.net) this.offline('الغرفة غير موجودة'); });
  },
  /* قابل لاعباً: غرف انتظار عامة مرقمة. ينضم لأول منتظر، وإلا ينتظر هو */
  quick(onStatus, k=1){
    if (k === 1) { this.close(); if (!this.available()) return; this.status('wait'); }
    if (k > 8) return this.fail('كل الغرف مشغولة، جرّب بعد قليل');
    const slot = PREFIX + 'q' + k;
    const next = () => { if (this.peer !== peer) return; clearTimeout(this.timer); this.conn = null; this.peer = null; peer.destroy(); this.quick(onStatus, k+1); };
    const wait = () => {
      if (this.peer !== peer) return; clearTimeout(this.timer); this.conn = null; this.peer = null; peer.destroy();
      const h = this.peer = new Peer(slot);
      h.on('open', () => onStatus('بانتظار خصم... خلّك في هذه الصفحة'));
      h.on('connection', c => {
        if (this.conn) { c.on('open', () => { c.send({t:'full'}); setTimeout(() => c.close(), 300); }); return; }
        this.conn = c; c.on('data', d => this.onHost(d, 'classic')); c.on('close', () => this.lost(c)); c.on('error', () => this.lost(c));
      });
      h.on('error', e => { if (this.peer !== h || G.net) return; if (e && e.type === 'unavailable-id') { this.peer = null; h.destroy(); this.quick(onStatus, k); } else this.fail('خطأ في الاتصال'); });
    };
    onStatus('ندوّر على لاعب...');
    const peer = this.peer = new Peer();
    this.timer = setTimeout(() => this.fail('تعذر الوصول لخادم الغرف'), 12000);
    peer.on('open', () => {
      clearTimeout(this.timer); this.timer = setTimeout(next, 9000);
      const c = this.conn = peer.connect(slot, {reliable:true});
      c.on('open', () => c.send({t:'hello', look:this.look()}));
      c.on('data', d => { if (d && d.t === 'full') next(); else this.onGuest(d); });
      c.on('close', () => this.lost(c)); c.on('error', () => this.lost(c));
    });
    peer.on('error', e => { if (G.net) return; if (e && e.type === 'peer-unavailable') wait(); else this.fail('خطأ في الاتصال'); });
  },
  onGuest(d){
    if (!d || typeof d !== 'object') return;
    this.lastSeen = Date.now();
    if (d.t === 'full') { this.close(); toast('الغرفة ممتلئة'); }
    else if (d.t === 'start') {
      clearTimeout(this.timer); this.status('on'); G.net = {role:'guest'};
      const mode = ['match','chaos','sudden','classic'].includes(d.mode) ? d.mode : 'match', o = d.opts || {}, host = this.cleanLook(o);
      const opts = {opp:'online', diff:3, stadium:Object.hasOwn(STADIUMS, o.stadium) ? o.stadium : 'night',
        size:[5,7,11].includes(o.size) ? o.size : 11, len:[4,6,10,90].includes(o.len) ? o.len : 6,
        teams:Array.isArray(o.teams) ? o.teams.slice(0, 2).map(t => this.cleanTeam(t)) : undefined, lg:host.lg, team:host.team, olg:this.cleanLook({lg:o.olg}).lg, oppTeam:this.cleanLook({team:o.oppTeam}).team};
      G.start(mode, opts); G.side = 1;
      if (mode !== 'classic') G.m.looks = d.looks.map(l => this.cleanLook(l));
      else G.m.looks.forEach((l, i) => { l.style = this.cleanLook(d.looks[i]).style; l.ball = this.cleanLook(d.looks[i]).ball; });
      this.monitor();
    } else if (d.t === 's' && G.net && G.m) {
      const {p, ...state} = d.m;
      Object.assign(G.m, state);
      p.forEach((a, i) => { const q = G.m.p[i]; if (q) PKEYS.forEach((k, n) => { q[k] = a[n]; }); });
      for (const e of d.ev) { if (e[0] === '@') { G.call(e[1], e[2] ? 1 : 0); continue; } SFX.play(e[0]); if (e[3]) FX.burst(e[1], e[2], e[3], e[5]); FX.shake = Math.max(FX.shake, e[4]); if (e[4] >= 4) rumble(0, .6); }
      if (d.msg[1] > FX.msgT) FX.say(d.msg[0], d.msg[1]);
      if (d.over && !G.over) { G.over = true; G.showResult(G.m.score, 1); }
    } else if (d.t === 'bye') this.lost(this.conn);
  },
  sendState(force){
    if (!this.conn || !this.conn.open || (!force && ++this.frame % 2)) return;
    const {p, looks, F, ...rest} = G.m, r = v => typeof v === 'number' ? Math.round(v*100)/100 : v;
    this.conn.send({t:'s', m:{...rest, p:p.map(q => PKEYS.map(k => r(q[k])))}, ev:G.events.splice(0), msg:[FX.msg, FX.msgT], over:G.over});
  },
  sendInput(i){ if (this.conn && this.conn.open) this.conn.send({t:'in', ...i}); },
  /* كشف الانقطاع الصامت */
  monitor(){
    clearInterval(this.watch); this.lastSeen = Date.now();
    this.watch = setInterval(() => { if (!navigator.onLine || Date.now() - this.lastSeen > 7000) this.lost(this.conn); }, 1000);
  },
  /* انقطاع أثناء اللعب: يكمل البوت مكان الخصم */
  lost(c){
    if (!c || c !== this.conn) return;
    if (!G.net || !G.run) { this.close(); return; }
    const finished = G.over;
    this.close();
    if (finished) return;
    /* الطرف المتبقي يحتفظ بفريقه ويصبح الخصم بوتاً */
    G.opts = {...G.opts, opp:'bot', diff:3}; G.pause(false);
    FX.say('انقطع الاتصال — أكمل ضد البوت', 180); toast('تحولت المباراة إلى أوفلاين');
  },
  fail(msg){ this.close(); toast(msg); UI.go('online'); },
  offline(msg){ this.close(); toast(msg + ' — بدأت مباراة أوفلاين ضد البوت'); G.start('match', {opp:'bot', diff:2}); },
  close(){
    clearTimeout(this.timer); clearInterval(this.watch);
    const c = this.conn, p = this.peer;
    this.conn = this.peer = null; G.net = null; this.remote = NOINPUT();
    if (c && c.open) { try { c.send({t:'bye'}); } catch (e) { /* القناة مغلقة */ } }
    if (p) setTimeout(() => p.destroy(), 150);
    this.status('off');
  }
};
