'use strict';
/* ناديك: اسم وشعار وألوان وتشكيلة لاعبين مخترعين وبكجات */
const POS = ['حارس','مدافع','مدافع','مدافع','مدافع','وسط','وسط','وسط','مهاجم','مهاجم','مهاجم'];
const FIRST = ['سالم','ماجد','تركي','نواف','فيصل','بدر','ريان','عمر','ياسر','حمزة','زياد','مشعل','عادل','أنس','وليد','سامي'];
const LAST = ['الصقر','البرق','المدفع','الجدار','الساحر','القناص','الريح','الهداف','الأسد','المايسترو','الطيار','الصخرة'];
const SHAPES = {shield:'درع',circle:'دائرة',diamond:'معين'};
const newPlayer = (i, r) => ({n:pick(FIRST)+' '+pick(LAST), r, pos:POS[i]});
function defaultClub(){ return {made:false, name:'نادي الأبطال', a:'#0f9d58', b:'#ffffff', shape:'shield', players:POS.map((_, i) => newPlayer(i, 60 + Math.floor(Math.random()*9)))}; }
function sanitizeClub(c){
  const d = defaultClub(), col = v => /^#[0-9a-f]{6}$/i.test(v);
  if (!c || typeof c !== 'object') return d;
  d.made = !!c.made;
  if (typeof c.name === 'string' && c.name.trim()) d.name = c.name.slice(0, 20);
  if (col(c.a)) d.a = c.a; if (col(c.b)) d.b = c.b;
  if (Object.hasOwn(SHAPES, c.shape)) d.shape = c.shape;
  if (Array.isArray(c.players)) d.players = d.players.map((p, i) => { const q = c.players[i]; return q && typeof q.n === 'string' && Number.isFinite(q.r) ? {n:q.n.slice(0, 24), r:clamp(Math.floor(q.r), 50, 95), pos:POS[i]} : p; });
  return d;
}
const clubRating = () => Math.round(SAVE.club.players.reduce((s, p) => s + p.r, 0) / SAVE.club.players.length);
const clubTeam = () => ({n:SAVE.club.name, a:SAVE.club.a, b:SAVE.club.b, r:clubRating()});
function syncClub(){ LEAGUES.club = {n:'ناديي', teams:[clubTeam()]}; }
function badge(size=110){
  const c = SAVE.club, cv = document.createElement('canvas'); cv.width = cv.height = size; cv.className = 'badge-art';
  const g = cv.getContext('2d'); g.scale(size/100, size/100);
  g.beginPath();
  if (c.shape === 'circle') g.arc(50, 50, 45, 0, 7);
  else if (c.shape === 'diamond') { g.moveTo(50, 3); g.lineTo(96, 50); g.lineTo(50, 97); g.lineTo(4, 50); }
  else { g.moveTo(10, 8); g.lineTo(90, 8); g.lineTo(90, 52); g.quadraticCurveTo(86, 82, 50, 97); g.quadraticCurveTo(14, 82, 10, 52); }
  g.closePath(); g.fillStyle = c.a; g.fill(); g.lineWidth = 6; g.strokeStyle = c.b; g.stroke();
  g.fillStyle = c.b; g.font = '44px Lalezar,Tahoma'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
  g.fillText(c.name.replace(/^(نادي\s+)?(ال)?/, '').slice(0, 1), 50, 50);
  return cv;
}
function openPack(premium){
  const luck = Math.pow(Math.random(), premium ? 1.2 : 2.4), r = Math.round((premium ? 72 : 60) + luck*(premium ? 23 : 28));
  const i = Math.floor(Math.random()*11), got = newPlayer(i, r), old = SAVE.club.players[i];
  if (r > old.r) { SAVE.club.players[i] = got; return `${got.n} (${got.pos} ${r}) انضم بدل ${old.n} (${old.r})`; }
  SAVE.gold += 60; return `${got.n} (${r}) أضعف من ${old.n}، بعته بـ 60 ذهب`;
}
