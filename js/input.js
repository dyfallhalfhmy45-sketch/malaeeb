'use strict';
/* الإدخال: لوحة المفاتيح، اللمس، يد إكس بوكس / بلايستيشن */
const NOINPUT = () => ({x:0,y:0,shoot:false,pass:false,slide:false,sprint:false,skill:false,sx:0,sy:0});
const keys = new Set(), touch = [NOINPUT(), NOINPUT()];
const GAMEKEYS = ['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Slash','Period','Comma','Enter','Quote'];
addEventListener('keydown', e => {
  if (!G.run) return;
  if (GAMEKEYS.includes(e.code) && $('#overlay').hidden) e.preventDefault();
  keys.add(e.code);
  if (e.code === 'KeyC' && !e.repeat) G.cycleCam();
  if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) G.pause();
});
addEventListener('keyup', e => keys.delete(e.code));
function clearInput(){ keys.clear(); touch[0] = NOINPUT(); touch[1] = NOINPUT(); }
addEventListener('blur', clearInput);

const pads = () => [...(navigator.getGamepads ? navigator.getGamepads() : [])].filter(p => p && p.connected);
/* التوزيع القياسي: 0=A/✕ تمرير، 1=B/○ تسديد، 2=X/□ انزلاق، 5/7=ركض، 9=إيقاف */
function padInput(n){
  const p = pads()[n]; if (!p) return NOINPUT();
  const b = i => !!(p.buttons[i] && p.buttons[i].pressed), dz = v => Math.abs(v || 0) < .2 ? 0 : v;
  return {x:dz(p.axes[0]) + b(15) - b(14), y:dz(p.axes[1]) + b(13) - b(12),
    pass:b(0), shoot:b(1) || b(3), slide:b(2), sprint:b(5) || b(7),
    skill:b(4) || b(6) || Math.hypot(p.axes[2] || 0, p.axes[3] || 0) > .6, sx:dz(p.axes[2]), sy:dz(p.axes[3])};
}
function rumble(n, strong=.6, ms=160){
  const p = pads()[n], v = p && p.vibrationActuator;
  if (v && v.playEffect) v.playEffect('dual-rumble', {duration:ms, strongMagnitude:strong, weakMagnitude:strong*.6}).catch(() => {});
}
/* i: رقم اللاعب البشري. solo: لاعب واحد يستخدم كل شيء */
function readInput(i, solo){
  const k = c => keys.has(c) ? 1 : 0, t = touch[i], g = padInput(i);
  let x = 0, y = 0, shoot = false, pass = false, slide = false, sprint = false, skill = false;
  if (i === 0) {
    x = k('KeyD') - k('KeyA'); y = k('KeyS') - k('KeyW');
    shoot = !!(k('KeyJ') || k('Space')); pass = !!k('KeyK'); slide = !!k('KeyL'); sprint = !!k('ShiftLeft'); skill = !!k('KeyI');
  }
  if (i === 1 || solo) {
    x += k('ArrowRight') - k('ArrowLeft'); y += k('ArrowDown') - k('ArrowUp');
    if (i === 1) {
      shoot = !!(k('Period') || k('Numpad1') || k('Enter')); pass = !!(k('Comma') || k('Numpad2'));
      slide = !!(k('Slash') || k('Numpad3')); sprint = !!(k('ShiftRight') || k('Numpad0')); skill = !!(k('Quote') || k('Numpad4'));
    } else sprint = sprint || !!k('ShiftRight');
  }
  x += t.x + g.x; y += t.y + g.y;
  const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; }
  return {x, y, shoot:shoot || t.shoot || g.shoot, pass:pass || t.pass || g.pass, slide:slide || t.slide || g.slide, sprint:sprint || t.sprint || g.sprint, skill:skill || t.skill || g.skill, sx:g.sx, sy:g.sy};
}

/* التنقل في القوائم باليد */
let navPrev = {}, navHold = 0;
function padNav(){
  requestAnimationFrame(padNav);
  if (!pads().length) return;
  const i = padInput(0), start = pads().some(p => p.buttons[9] && p.buttons[9].pressed);
  const now = {start, ok:i.pass, back:i.shoot, dir:i.x > .5 ? 'r' : i.x < -.5 ? 'l' : i.y > .5 ? 'd' : i.y < -.5 ? 'u' : ''};
  const prev = navPrev; navPrev = now;
  if (G.run && now.start && !prev.start) G.pause();
  const inGame = G.run && $('#overlay').hidden;
  if (inGame) return;
  const root = G.run ? $('#overlay') : document.body;
  const list = [...root.querySelectorAll('button,select,input:not([type=file])')].filter(e => e.offsetParent && !e.disabled && !e.closest('#pads'));
  if (!list.length) return;
  const cur = list.includes(document.activeElement) ? document.activeElement : null;
  navHold = now.dir && now.dir === prev.dir ? navHold + 1 : 0;
  if (now.dir && (now.dir !== prev.dir || (navHold > 20 && navHold % 8 === 0))) {
    if (!cur) list[0].focus();
    else {
      const c = cur.getBoundingClientRect(); let best = null, score = 1e9;
      for (const e of list) {
        const r = e.getBoundingClientRect(), dx = r.x + r.width/2 - c.x - c.width/2, dy = r.y + r.height/2 - c.y - c.height/2;
        const main = now.dir === 'r' ? dx : now.dir === 'l' ? -dx : now.dir === 'd' ? dy : -dy;
        const side = now.dir === 'r' || now.dir === 'l' ? Math.abs(dy) : Math.abs(dx);
        if (main > 4 && main + side*2 < score) { score = main + side*2; best = e; }
      }
      if (best) { best.focus(); best.scrollIntoView({block:'nearest'}); }
    }
  }
  if (now.ok && !prev.ok) {
    if (!cur) list[0].focus();
    else if (cur.tagName === 'SELECT') { cur.selectedIndex = (cur.selectedIndex+1) % cur.options.length; cur.dispatchEvent(new Event('change')); }
    else cur.click();
  }
  if (now.back && !prev.back && !G.run && UI.current !== 'home') UI.go('home');
}
addEventListener('gamepadconnected', () => toast('تم توصيل يد التحكم 🎮'));
requestAnimationFrame(padNav);
