'use strict';
/* النواة: الحفظ، الهوية، الصوت، الرسم */
const $ = s => document.querySelector(s);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rand = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];

const KITS = [
  {n:'أحمر كلاسيكي',a:'#e63946',b:'#ffffff'},{n:'أزرق ملكي',a:'#2b6fff',b:'#ffd23f'},
  {n:'أخضر الصقور',a:'#0f9d58',b:'#ffffff'},{n:'أصفر وأسود',a:'#ffcc00',b:'#222222'},
  {n:'بنفسجي نيون',a:'#9b4dff',b:'#3dffe0'},{n:'برتقالي حديث',a:'#ff7a1a',b:'#1d2b53'},
  {n:'أبيض وذهبي',a:'#f4f4f4',b:'#c9a227'},{n:'أسود ليلي',a:'#262a3d',b:'#ff4fa3'}
];
const STYLES = {classic:'لاعب شوارع',bighead:'رأس كبير',robot:'روبوت',knight:'فارس',arcade:'نجم الحارة'};
const STYLE_COST = {classic:0,bighead:0,robot:300,knight:500,arcade:800};
const STADIUMS = {
  street:{n:'حارة الأسفلت',g1:'#4a4d59',g2:'#474a55',line:'#e8e8e8',friction:.985,grip:1},
  night:{n:'قفص الليل',g1:'#1d6a46',g2:'#196040',line:'#dfffe0',friction:.985,grip:1},
  roof:{n:'سطح الحي',g1:'#7a5a4a',g2:'#705243',line:'#ffe9c9',friction:.987,grip:1},
  desert:{n:'ساحة الرمل',g1:'#d9a95b',g2:'#cf9d4f',line:'#fff6dd',friction:.975,grip:1},
  ice:{n:'صالة الجليد',g1:'#bfe6f5',g2:'#addbee',line:'#2a6f97',friction:.997,grip:.25},
  grand:{n:'الاستاد الكبير',g1:'#2f8f3f',g2:'#287d36',line:'#ffffff',friction:.985,grip:1,kind:'grand',out:'#1a2036'},
  beach:{n:'كورنيش البحر',g1:'#e8cf94',g2:'#e0c487',line:'#ffffff',friction:.974,grip:.85,kind:'beach',out:'#1b7fa8'},
  heritage:{n:'الحارة التراثية',g1:'#b98a5e',g2:'#b08155',line:'#fff3dc',friction:.981,grip:1,kind:'heritage',out:'#6e4a2f'},
  camp:{n:'مخيم البر',g1:'#c0793f',g2:'#b57038',line:'#ffe8c2',friction:.976,grip:.95,kind:'camp',out:'#241a33'},
  rain:{n:'ليلة ممطرة',g1:'#1f5c4a',g2:'#1b5242',line:'#d8f6ff',friction:.993,grip:.6,kind:'city',out:'#0d131f'},
  snow:{n:'قمة الثلج',g1:'#dfe9f2',g2:'#d3e0ec',line:'#c0392b',friction:.97,grip:.55,kind:'snow',out:'#5b7590'},
  jungle:{n:'ملعب الغابة',g1:'#3f7d2a',g2:'#377022',line:'#f0ffd8',friction:.982,grip:1,kind:'jungle',out:'#10270f'},
  space:{n:'ملعب الفضاء',g1:'#2b2a5e',g2:'#252452',line:'#7df9ff',friction:.99,grip:.8,kind:'space',out:'#05040f',gravity:.075}
};
const BALLS = {
  fire:{n:'النارية',d:'تخترق الحواجز وتطيح بالمدافعين',c:'#ff6b1a',cost:0},
  speed:{n:'الصاروخية',d:'أسرع بكثير',c:'#3dffe0',cost:0},
  magnet:{n:'المغناطيسية',d:'تنجذب نحو المرمى',c:'#d04bff',cost:400},
  heavy:{n:'الثقيلة',d:'تدفع كل من في طريقها',c:'#8a8f99',cost:600}
};
const COUNTRIES = ['السعودية','اليمن','مصر','المغرب','الجزائر','تونس','العراق','الأردن','الإمارات','قطر','الكويت','عمان','السودان','ليبيا','فلسطين','لبنان','سوريا','البحرين'];
const NAMES1 = ['صقر','ذيب','برق','سهم','نمر','شهاب','رعد','فهد','عقاب','ليث'];
const NAMES2 = ['الملعب','الحارة','الصحراء','الليل','الهداف','السريع','الجبل','المدرج'];

/* ---------- الحفظ ---------- */
const SAVE_KEY = 'pixelKoraSave';
function newId(){
  const a = new Uint32Array(2); crypto.getRandomValues(a);
  return (a[0].toString(36) + a[1].toString(36)).toUpperCase().slice(0, 10);
}
function defaultSave(){
  return {v:1,name:pick(NAMES1)+' '+pick(NAMES2),country:pick(COUNTRIES),id:newId(),gold:300,gems:20,cups:0,shields:1,
    kit:0,style:'classic',stadium:'night',ball:'fire',styles:['classic','bighead'],balls:['fire','speed'],
    village:{stadium:0,academy:0,market:0},classic:{lg:'spl',team:0,olg:'spl',opp:1,len:6,size:11},quality:'high',cam:'tv',caster:'sultan',club:defaultClub(),done:[],best:{keeper:0,juggle:0,bar:0,penalty:0},stats:{matches:0,wins:0,goals:0,kicks:0,runner:1},daily:null,gift:'',muted:false};
}
/* يقبل فقط القيم السليمة (يحمي من ملفات الحفظ التالفة) */
function sanitizeSave(o){
  const d = defaultSave();
  if (!o || typeof o !== 'object') return d;
  const num = (v, def, max=1e9) => Number.isFinite(v) ? clamp(Math.floor(v), 0, max) : def;
  const str = (v, def) => typeof v === 'string' && v.trim() ? v.slice(0, 24) : def;
  d.name = str(o.name, d.name); d.id = str(o.id, d.id);
  if (COUNTRIES.includes(o.country)) d.country = o.country;
  for (const k of ['gold','gems','cups','shields']) d[k] = num(o[k], d[k]);
  d.kit = num(o.kit, 0, KITS.length - 1);
  if (Array.isArray(o.styles)) d.styles = [...new Set(['classic','bighead',...o.styles.filter(s => Object.hasOwn(STYLES, s))])];
  if (Array.isArray(o.balls)) d.balls = [...new Set(['fire','speed',...o.balls.filter(s => Object.hasOwn(BALLS, s))])];
  if (d.styles.includes(o.style)) d.style = o.style;
  if (d.balls.includes(o.ball)) d.ball = o.ball;
  if (Object.hasOwn(STADIUMS, o.stadium)) d.stadium = o.stadium;
  for (const k in d.village) d.village[k] = num(o.village && o.village[k], 0, 5);
  for (const k in d.stats) d.stats[k] = num(o.stats && o.stats[k], d.stats[k]);
  if (o.daily && typeof o.daily.date === 'string') d.daily = {date:o.daily.date,
    p:[0,1,2].map(i => num(o.daily.p && o.daily.p[i], 0)), done:[0,1,2].map(i => !!(o.daily.done && o.daily.done[i]))};
  d.gift = typeof o.gift === 'string' ? o.gift : '';
  d.muted = !!o.muted;
  const c = o.classic || {};
  if (['spl','eng','esp','ita','ger','fra','nat','club'].includes(c.lg)) d.classic.lg = c.lg;
  if (['spl','eng','esp','ita','ger','fra','nat','club'].includes(c.olg)) d.classic.olg = c.olg;
  d.classic.team = num(c.team, 0, 19); d.classic.opp = num(c.opp, 1, 19);
  if ([4,6,10,90].includes(c.len)) d.classic.len = c.len;
  if ([5,7,11].includes(c.size)) d.classic.size = c.size;
  if (o.quality === 'low') d.quality = 'low';
  if (['tv','full','near'].includes(o.cam)) d.cam = o.cam;
  d.club = sanitizeClub(o.club);
  if (['sultan','haytham','jack','off'].includes(o.caster)) d.caster = o.caster;
  if (Array.isArray(o.done)) d.done = o.done.filter(n => Number.isInteger(n) && n >= 0 && n < 100);
  for (const k in d.best) d.best[k] = num(o.best && o.best[k], 0);
  return d;
}
let SAVE;
try { SAVE = sanitizeSave(JSON.parse(localStorage.getItem(SAVE_KEY))); } catch (e) { SAVE = defaultSave(); }
function persist(){
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(SAVE)); } catch (e) { /* وضع التصفح الخاص */ }
  const w = $('#wallet');
  if (w) w.textContent = `🪙 ${SAVE.gold}   💎 ${SAVE.gems}   🏆 ${SAVE.cups}   🛡️ ${SAVE.shields}`;
}

/* ---------- التحديات اليومية ---------- */
const DAILY = [
  {k:'goals',n:'سجّل 5 أهداف',t:5,gold:150,gems:2},
  {k:'wins',n:'افز بمباراتين',t:2,gold:200,gems:3},
  {k:'kicks',n:'أصب 4 ركلات',t:4,gold:120,gems:2}
];
const today = () => new Date().toLocaleDateString('en-CA');
function daily(){
  if (!SAVE.daily || SAVE.daily.date !== today()) SAVE.daily = {date:today(),p:[0,0,0],done:[false,false,false]};
  return SAVE.daily;
}
function progress(kind, n=1){
  const d = daily();
  DAILY.forEach((c, i) => {
    if (c.k !== kind || d.done[i]) return;
    d.p[i] += n;
    if (d.p[i] >= c.t) { d.done[i] = true; SAVE.gold += c.gold; SAVE.gems += c.gems; toast(`اكتمل التحدي: ${c.n} (+${c.gold} ذهب)`); }
  });
  persist();
}
/* مكافأة الذهب مع ترقية السوق */
function earn(gold){ const g = Math.round(gold * (1 + SAVE.village.market * .1)); SAVE.gold += g; persist(); return g; }

let toastTimer;
function toast(msg){
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
}

/* ---------- الصوت البرمجي (بدون موسيقى) ---------- */
const SFX = {
  ctx:null,
  unlock(){
    if (!this.ctx) { const C = window.AudioContext || window.webkitAudioContext; if (C) this.ctx = new C(); }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  },
  tone(f1, f2, dur, type='square', vol=.12, delay=0){
    if (!this.ctx || SAVE.muted) return;
    const t = this.ctx.currentTime + delay, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    o.connect(g).connect(this.ctx.destination); o.start(t); o.stop(t + dur);
  },
  noise(dur, vol=.2, freq=900){
    if (!this.ctx || SAVE.muted) return;
    const c = this.ctx, buf = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = buf; f.type = 'lowpass'; f.frequency.value = freq; g.gain.value = vol;
    s.connect(f).connect(g).connect(c.destination); s.start();
  },
  /* صيحة الهدف البعيد: صوت عربي من الجهاز إن وُجد، وإلا صوت مُركّب، مع هدير الجمهور */
  shout(){
    if (!this.ctx || SAVE.muted) return;
    this.noise(3, .22, 900); this.noise(2.4, .12, 2400);
    const synth = window.speechSynthesis, voice = synth && synth.getVoices().find(v => /^ar/i.test(v.lang));
    if (voice) {
      const u = new SpeechSynthesisUtterance('قوووووووووول! يا سلام على التسديدة');
      u.voice = voice; u.lang = voice.lang; u.rate = .85; u.pitch = 1.25; synth.cancel(); synth.speak(u);
    } else this.vowel(2.2);
  },
  /* حرف "أوو" ممدود: منشار يمر عبر مرشحي رنين */
  vowel(dur){
    const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain(), lfo = c.createOscillator(), depth = c.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(190, t); o.frequency.linearRampToValueAtTime(300, t + .5); o.frequency.linearRampToValueAtTime(215, t + dur);
    lfo.frequency.value = 6; depth.gain.value = 7; lfo.connect(depth).connect(o.frequency);
    g.gain.setValueAtTime(.001, t); g.gain.exponentialRampToValueAtTime(.5, t + .12); g.gain.setValueAtTime(.5, t + dur - .5); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    for (const f of [450, 850]) { const b = c.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = 6; o.connect(b).connect(g); }
    g.connect(c.destination); o.start(t); lfo.start(t); o.stop(t + dur); lfo.stop(t + dur);
  },
  play(name){
    if (name === 'kick') { this.tone(180, 60, .1, 'square', .15); this.noise(.05, .12, 2000); }
    else if (name === 'hard') { this.tone(300, 40, .22, 'sawtooth', .18); this.noise(.12, .2, 2500); }
    else if (name === 'whistle') { this.tone(2100, 2200, .18, 'square', .06); this.tone(2100, 2000, .3, 'square', .06, .22); }
    else if (name === 'goal') { [392,523,659,784].forEach((f, i) => this.tone(f, f, .2, 'square', .1, i * .11)); this.noise(.9, .15, 700); }
    else if (name === 'boom') { this.noise(.45, .35, 500); this.tone(110, 30, .4, 'sawtooth', .2); }
    else if (name === 'post') this.tone(900, 700, .15, 'triangle', .2);
    else if (name === 'power') { this.tone(400, 1200, .18, 'square', .09); }
    else if (name === 'slide') this.noise(.18, .15, 1400);
  }
};

/* ---------- رسم اللاعبين بأسلوب كرة الشوارع (رسم متجهي متحرك) ---------- */
const SKINS = ['#f1c7a0','#dba276','#b97a50','#8a5537','#e8b48a'];
const HAIR = ['#17110e','#2e1c10','#0d0d12','#4a2b14','#d9a441'];
const INK = '#0b0b10';
function shade(hex, f){
  const n = parseInt(hex.slice(1), 16);
  const c = v => Math.round(clamp(f < 0 ? v*(1+f) : v + (255-v)*f, 0, 255));
  return `rgb(${c(n>>16)},${c(n>>8&255)},${c(n&255)})`;
}
/* خط بحدود سوداء (طرف من أطراف الجسم) */
function limb(g, pts, width, color){
  g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i+1]);
  g.strokeStyle = INK; g.lineWidth = width + 1.1; g.stroke();
  g.strokeStyle = color; g.lineWidth = width; g.stroke();
}
function shape(g, fill, path){
  g.beginPath(); path(); g.closePath();
  g.fillStyle = fill; g.fill(); g.strokeStyle = INK; g.lineWidth = .8; g.stroke();
}
/* kit: رقم طقم أو كائن ألوان {a,b}. o: {fy, moving, t, tired, seed} */
function drawChar(g, x, y, style, kit, frame=0, face=1, keeper=false, o={}){
  const k = typeof kit === 'object' ? kit : (KITS[kit] || KITS[0]);
  const main = keeper ? k.gk || k.b : k.a, alt = keeper ? k.a : k.b;
  const seed = o.seed === undefined ? 1 : o.seed, t = o.t || 0;
  const pose = o.pose || '', pk = o.pk || 0; /* نوع الحركة وتقدمها 0..1 */
  const mood = o.mood || 'calm';
  const view = o.fy > .8 ? 'front' : o.fy < -.8 ? 'back' : 'side';
  const moving = o.moving === undefined ? frame !== 0 : o.moving;
  const phase = frame*2.6, stride = moving ? Math.sin(phase) : 0;
  const breath = moving ? 0 : Math.sin(t*(o.tired ? .24 : .075) + seed)*(o.tired ? .9 : .45);
  const bob = moving ? Math.abs(Math.cos(phase))*1.1 : 0;
  let lean = moving && view === 'side' ? (mood === 'sprint' ? 2.8 : 1.6) : o.tired && !moving ? 1.2 : 0;
  if (pose === 'kick') lean = -1.8*Math.sin(pk*3.14);
  if (pose === 'rainbow') lean = 3.4*Math.sin(pk*3.14);
  if (pose === 'drag') lean = -2.4*Math.sin(pk*3.14);
  if (pose === 'feint') lean = Math.sin(pk*12.6)*2.6;
  const skin = style === 'robot' ? '#c6cedd' : SKINS[seed % SKINS.length];
  const hair = HAIR[(seed*3 + 1) % HAIR.length];
  g.save(); g.translate(x, y);
  g.fillStyle = '#0007'; g.beginPath(); g.ellipse(0, 8, 7.5, 2.6, 0, 0, 7); g.fill();
  if (face < 0) g.scale(-1, 1);
  const hipY = -1 - bob, shY = -10.5 - bob - breath, side = view === 'side';
  const leg = dir => { /* dir: ‎1 أو ‎-1 */
    const sw = stride*dir, lift = moving ? Math.max(0, Math.cos(phase)*dir)*2.8 : 0;
    const hx = dir*(side ? 1 : 2.2), fx = side ? sw*5.5 + dir*1.2 : dir*3, fy = 7 - lift;
    let px = fx, py = fy; /* موضع القدم حسب الحركة */
    const w = Math.sin(pk*3.14);
    if (pose === 'kick' && dir > 0) { px = -5 + 14*Math.min(1, pk*1.8); py = 7 - 7*w; }
    else if (pose === 'stepover') { const a = pk*12.6 + (dir > 0 ? 0 : 3.14); px = dir*3 + Math.cos(a)*4; py = 6 - Math.max(0, Math.sin(a))*4; }
    else if (pose === 'elastico' && dir > 0) { px = 2 + Math.sin(pk*9.4)*7; py = 6; }
    else if (pose === 'rainbow' && dir < 0) { px = -5*w; py = 7 - 9*w; }
    else if (pose === 'drag' && dir > 0) { px = 7 - 11*pk; py = 5; }
    else if (pose === 'nutmeg' && dir > 0) { px = 2 + 8*w; py = 7 - 2*w; }
    else if (pose === 'juggle') { const up = Math.max(0, Math.sin(pk*6.28)*dir); px = dir*2 + up*4; py = 7 - up*7; }
    else if (pose === 'spin') { px = dir*3.5; py = 7 - (dir > 0 ? w*3 : 0); }
    else if (pose === 'jump') { px = dir*3; py = 4 + dir; }
    const kx = side ? (hx + px)/2 + 1.3 + lift*.5 : (hx + px)/2 + dir*.6, ky = (hipY + py)/2 - lift*.35;
    limb(g, [hx, hipY, kx, ky], 3.3, shade(alt, -.08));
    limb(g, [kx, ky, px, py], 2.5, style === 'robot' || style === 'knight' ? '#9aa3b8' : skin);
    limb(g, [(kx+px)/2, (ky+py)/2 + .6, px, py], 2.7, main);
    limb(g, [px - .3, py + .4, px + (side ? 2.4 : dir*.8), py + .5], 2.6, dir > 0 ? '#f7f7f7' : '#d8d8e0');
  };
  const arm = dir => {
    const sw = -stride*dir, sx = side ? dir*1.6 + lean : dir*4.6;
    const ex = sx + (side ? sw*3.2 : dir*2 + sw*.6), ey = shY + 4.2 - (side ? Math.abs(sw)*.6 : 0);
    let hx = ex + (side ? sw*2.6 + 1 : dir*.3), hy = ey + 3.6 - (moving ? 1.8 : 0);
    if (o.tired && !moving) { hx = dir*3.5; hy = hipY + .5; } /* يداه على خصره */
    if (mood === 'happy') { hx = dir*7.5 + Math.sin(t*.3 + dir)*1.5; hy = shY - 8; }
    else if (mood === 'sad') { hx = dir*2.5; hy = shY - 7; } /* يداه على رأسه */
    else if (pose && pose !== 'kick') { hx = dir*(7 + Math.sin(pk*6.28)*1.5); hy = shY + 1; } /* توازن */
    else if (pose === 'kick') { hx = -dir*5; hy = shY + 2 + dir*2; }
    limb(g, [sx, shY + 1.2, ex, ey], 2.6, dir > 0 ? main : shade(main, -.25));
    limb(g, [ex, ey, hx, hy], 1.9, keeper ? '#f4f4f4' : skin);
    if (keeper) limb(g, [hx, hy, hx + .4, hy + .6], 3, '#ffffff');
  };
  arm(-1); leg(-1); leg(1);
  /* السروال */
  shape(g, shade(alt, -.12), () => { g.moveTo(-3.8, hipY - 2.6); g.lineTo(3.8, hipY - 2.6); g.lineTo(3.4, hipY + 1.6); g.lineTo(-3.4, hipY + 1.6); });
  /* القميص */
  const wide = side ? 3.9 : 5.2;
  const grad = g.createLinearGradient(-wide, 0, wide, 0); grad.addColorStop(0, shade(main, -.3)); grad.addColorStop(.6, main); grad.addColorStop(1, shade(main, .25));
  shape(g, grad, () => { g.moveTo(-wide + lean, shY); g.quadraticCurveTo(lean, shY - 1.6 - breath*.4, wide + lean, shY); g.lineTo(3.7, hipY - 1.8); g.lineTo(-3.7, hipY - 1.8); });
  if (view === 'back') { g.fillStyle = alt; g.font = 'bold 5.5px Lalezar,Tahoma'; g.textAlign = 'center'; g.fillText(String(seed % 98 + 2), 0, shY + 6); }
  else { g.strokeStyle = alt; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-3 + lean*.6, shY + 3.6); g.lineTo(3 + lean*.6, shY + 3.6); g.stroke(); }
  if (style === 'knight') shape(g, '#b8c0d4', () => { g.moveTo(-3 + lean, shY + 1); g.lineTo(3 + lean, shY + 1); g.lineTo(lean, shY + 6); });
  arm(1);
  /* الرأس */
  const big = style === 'bighead', r = big ? 6.6 : 4.7, hx = lean*1.3 + (side ? .6 : 0), hy = shY - r + .5 - (big ? .6 : 0) + (mood === 'tired' ? .8 : 0);
  limb(g, [lean, shY, hx, hy + r*.6], 2.4, style === 'robot' ? '#9aa3b8' : skin);
  g.fillStyle = skin; g.strokeStyle = INK; g.lineWidth = .8;
  g.beginPath(); g.arc(hx, hy, r, 0, 7); g.fill(); g.stroke();
  /* الشعر أو الخوذة */
  const flow = moving ? (mood === 'sprint' ? 2.2 : 1) + Math.sin(phase*2)*.4 : 0; /* يتطاير مع الجري */
  const cut = seed % 4;
  if (style === 'robot') { limb(g, [hx, hy - r, hx - flow, hy - r - 2.2], .8, alt); g.fillStyle = '#10131f'; if (view !== 'back') g.fillRect(hx - r*.75, hy - r*.45, r*1.7, r*.7); }
  else if (style === 'knight') { shape(g, '#aab2c6', () => g.arc(hx, hy - r*.3, r + .4, 3.14, 6.28)); limb(g, [hx, hy - r - .8, hx - 2.5 - flow*1.6, hy - r - 2.2], 2, main); }
  else if (style === 'arcade') shape(g, alt, () => { g.moveTo(hx - r, hy - r*.2); g.lineTo(hx - r - .6 - flow, hy - r); g.lineTo(hx - r*.3, hy - r*.7); g.lineTo(hx - flow, hy - r - 3); g.lineTo(hx + r*.4, hy - r*.8); g.lineTo(hx + r + .3, hy - r - .8); g.lineTo(hx + r*.9, hy - r*.4); });
  else if (view === 'back') { g.fillStyle = hair; g.beginPath(); g.arc(hx, hy - .3, r*.93, 0, 7); g.fill(); }
  else if (cut === 0) shape(g, hair, () => g.arc(hx - .5 - flow*.4, hy - r*.55, r*1.02, 3, 6.3));
  else if (cut === 1) { shape(g, hair, () => g.arc(hx, hy - .5, r + .2, 3.4, 6)); g.fillStyle = main; g.fillRect(hx - r, hy - r*.66, r*2, 1.2); limb(g, [hx - r, hy - r*.55, hx - r - 1 - flow*1.5, hy - r*.3], .8, main); }
  else if (cut === 2) limb(g, [hx - r*.6, hy - r*.7, hx - flow, hy - r - 1.8, hx + r*.6, hy - r*.7], 2.2, hair);
  else shape(g, hair, () => { g.arc(hx, hy - .4, r + .15, 3.1, 5.9); g.lineTo(hx - flow, hy - r*.6); });
  if (view !== 'back') face_(g, hx + (side ? r*.18 : 0), hy, r, mood, style, side, t + seed*17);
  g.restore();
}

/* تعابير الوجه: calm focus run sprint tired happy sad hurt */
function face_(g, x, y, r, mood, style, side, t){
  const ink = style === 'robot' ? '#3dffe0' : INK;
  const ex = side ? [x - r*.12, x + r*.52] : [x - r*.4, x + r*.4], ey = y - r*.08;
  const line = (x1, y1, x2, y2, w=.7, c=ink) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };
  const blink = mood !== 'hurt' && (t % 190) < 6;
  ex.forEach((e, i) => {
    if (mood === 'hurt') { line(e - .8, ey - .8, e + .8, ey + .8); line(e + .8, ey - .8, e - .8, ey + .8); }
    else if (mood === 'happy') { g.strokeStyle = ink; g.lineWidth = .8; g.beginPath(); g.arc(e, ey + .3, .9, 3.3, 6.1); g.stroke(); }
    else if (blink) line(e - .9, ey, e + .9, ey);
    else {
      if (style !== 'robot') { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(e, ey, 1.05, mood === 'tired' ? .75 : 1.2, 0, 0, 7); g.fill(); }
      g.fillStyle = ink; g.beginPath(); g.arc(e + (side ? .3 : 0), ey + .1, .62, 0, 7); g.fill();
    }
    /* الحواجب */
    const inner = i ? -1 : 1, by = ey - 1.9;
    if (mood === 'sprint' || mood === 'focus') line(e - inner*1.1, by - .6, e + inner*1.1, by + .5, .8);
    else if (mood === 'sad' || mood === 'tired') line(e - inner*1.1, by + .5, e + inner*1.1, by - .5, .7);
    else if (mood !== 'hurt') line(e - 1, by, e + 1, by - (mood === 'run' ? .3 : 0), .6);
  });
  const mx = side ? x + r*.28 : x, my = y + r*.52;
  g.fillStyle = '#3a0d10'; g.strokeStyle = INK; g.lineWidth = .6;
  if (mood === 'sprint') { g.fillStyle = '#fff'; g.fillRect(mx - 1.5, my - .7, 3, 1.5); g.strokeRect(mx - 1.5, my - .7, 3, 1.5); line(mx - 1.4, my + .05, mx + 1.4, my + .05, .35, INK); }
  else if (mood === 'run' || mood === 'hurt') { g.beginPath(); g.ellipse(mx, my, .9, 1, 0, 0, 7); g.fill(); g.stroke(); }
  else if (mood === 'tired') { g.beginPath(); g.ellipse(mx, my, 1.2, 1 + Math.abs(Math.sin(t*.18))*.8, 0, 0, 7); g.fill(); g.stroke(); }
  else if (mood === 'happy') { g.beginPath(); g.arc(mx, my - .5, 1.8, 0, 3.14); g.closePath(); g.fill(); g.stroke(); }
  else if (mood === 'sad') { g.beginPath(); g.arc(mx, my + .8, 1.2, 3.5, 5.9); g.stroke(); }
  else if (mood === 'focus') line(mx - 1.1, my, mx + 1.1, my, .7);
  else { g.beginPath(); g.arc(mx, my - .7, 1.2, .5, 2.6); g.stroke(); }
  /* عرق */
  if (mood === 'sprint' || mood === 'tired') { g.fillStyle = '#9fe6ff'; const d = (t*.25) % 4; g.beginPath(); g.ellipse(x - r - .6, y - r*.5 + d, .65, 1, 0, 0, 7); g.fill(); }
}
