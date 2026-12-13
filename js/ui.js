'use strict';
/* الواجهة: القوائم، المتجر، التصنيف، القرية، الهوية، أزرار اللمس */
function el(tag, props={}, ...kids){
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids.filter(k => k !== null && k !== undefined));
  return e;
}
const btn = (label, fn, cls='') => el('button', {type:'button', className:cls, onclick:() => { SFX.unlock(); fn(); }}, label);
const card = (...kids) => el('div', {className:'card'}, ...kids);
const small = t => el('small', {}, t);
const field = (label, ...kids) => el('div', {className:'field'}, el('label', {}, label), ...kids);
const testSound = () => { SFX.unlock(); if (SAVE.muted) return toast('الصوت مكتوم: اضغط 🔊 داخل المباراة'); Voice.stop(); Voice.on('welcome'); Crowd.burst('cheer', .5); };
const casterField = again => field('المعلّق الرياضي', el('div', {}, choices(CASTERS, SAVE.caster, v => { SAVE.caster = v; persist(); Voice.stop(); SFX.unlock(); if (v !== 'off') Voice.on('welcome'); again(); }),
  btn('🔊 جرّب صوت المعلق والجمهور', testSound, 'small')));
function choices(map, current, onPick){
  return el('div', {className:'row'}, ...Object.entries(map).map(([k, label]) => btn(label, () => onPick(k), String(k) === String(current) ? 'sel' : '')));
}
function preview(style, kit){
  const c = el('canvas', {width:120, height:140, className:'prev'}), g = c.getContext('2d');
  g.scale(4.6, 4.6); drawChar(g, 13, 21, style, kit, 0, 1, false, {fy:1, moving:false, seed:3});
  return c;
}
function spend(gold, gems=0){
  if (SAVE.gold < gold || SAVE.gems < gems) { toast(SAVE.gold < gold ? 'الذهب لا يكفي' : 'الجواهر لا تكفي'); return false; }
  SAVE.gold -= gold; SAVE.gems -= gems; persist(); return true;
}

const setup = {opp:'bot', diff:2};
const CLASSIC_INFO = ['🏆','مباراة كلاسيك','11 ضد 11 · شوطان 90 دقيقة · أندية ومنتخبات'];
const MODES = {
  match:['⚽','مباراة أركيد','تمرير ومراوغة وانزلاق شراري وتسديد'],
  chaos:['💣','الفوضى والمدافع','منحدرات وحواجز تنكسر ومدافع جانبية'],
  sudden:['⏱️','الهدف الذهبي','جولات قصيرة تتسارع، أول من يسجل 3'],
  kicks:['🎯','الركلات المنحنية','زاوية وقوة ودوران ضد حائط وحارس'],
  runner:['🏃','مسار المراوغة','اخترق المدافعين والفخاخ قبل انتهاء الوقت'],
  penalty:['🥅','ركلات الترجيح','سدّد خمساً واحرس خمساً'],
  keeper:['🧤','تحدي الحارس','تصدَّ لأكبر عدد قبل ثلاثة أهداف'],
  juggle:['🤹','تنطيط الكرة','لا تدعها تلمس الأرض'],
  crossbar:['📐','تحدي العارضة','زاوية وقوة ودوران ورياح، والعارضة ترتج'],
  targets:['🎪','محطم الأهداف','أقراص متحركة، والصغير بثلاث نقاط'],
  hoop:['🏀','سلة بالقدم','أدخلها في السلة من مسافات مختلفة']
};

const UI = {
  current:'home', arg:null,
  go(name, arg){
    this.current = name; this.arg = arg;
    const s = $('#screen'); s.replaceChildren(); this.screens[name].call(this, s, arg);
    $('#intro').hidden = name !== 'home';
    const tabs = [['home','الرئيسية'],['club','ناديي'],['challenges','التحديات'],['online','أونلاين'],['look','المظهر'],['village','القرية والتحديات'],['shop','المتجر'],['board','التصنيف'],['profile','هويتي'],['guide','طريقة اللعب']];
    s.append(el('nav', {className:'tabs'}, ...tabs.map(([k, t]) => btn(t, () => this.go(k), k === name ? 'sel' : ''))));
    persist(); scrollTo(0, 0);
  },
  screens:{
    home(s){
      const tile = ([ico, n, d], fn, cls='card') => el('button', {type:'button', className:cls, onclick:() => { SFX.unlock(); fn(); }}, el('span', {className:'ico'}, ico), el('span', {}, n), small(d));
      s.append(poster(() => this.go('classic'), () => this.go('setup', 'match')), el('h2', {}, `هلا ${SAVE.name}`), tile(CLASSIC_INFO, () => this.go('classic'), 'card hero'),
        el('div', {className:'grid'}, tile(['🛡️', SAVE.club.made ? SAVE.club.name : 'ابنِ ناديك', 'شعار وألوان ولاعبين وبكجات، والعب به أونلاين'], () => this.go('club')),
          tile(['🌍','قابل لاعب أونلاين','مباراة سريعة أو غرفة برقم مع خويك'], () => this.go('online', 'classic')),
          tile(['🔥','مسيرة التحديات', `${SAVE.done.length} / ${CHALLENGES.length} منجزة`], () => this.go('challenges'))),
        el('h2', {}, 'ألعاب الأركيد'),
        el('div', {className:'grid'}, ...Object.entries(MODES).map(([k, info]) => tile(info, () => { if (ARCADE[k]) G.start(k); else this.go('setup', k); }))),
        el('div', {className:'row tools'}, btn('⛶ ملء الشاشة', () => this.fullscreen(), 'small'),
          btn(SAVE.quality === 'high' ? '✨ الجرافيكس: عالي' : '⚡ الجرافيكس: خفيف', () => { SAVE.quality = SAVE.quality === 'high' ? 'low' : 'high'; persist(); applyQuality(); this.go('home'); }, 'small')));
    },
    classic(s){
      const c = SAVE.classic, again = () => { persist(); this.go('classic'); };
      const teamBox = (title, lgKey, teamKey) => {
        if (!LEAGUES[c[lgKey]].teams[c[teamKey]]) c[teamKey] = 0;
        const team = findTeam(c[lgKey], c[teamKey]);
        const shirt = el('canvas', {width:120, height:140, className:'shirt'}), g = shirt.getContext('2d');
        g.scale(4.6, 4.6); drawChar(g, 13, 21, SAVE.style, team, 0, 1, false, {fy:1, moving:false, seed:c[teamKey]+2});
        return card(el('b', {}, title), shirt,
          el('select', {ariaLabel:'الدوري', onchange:e => { c[lgKey] = e.target.value; c[teamKey] = 0; again(); }}, ...Object.entries(LEAGUES).map(([k, l]) => el('option', {value:k, selected:k === c[lgKey]}, l.n))),
          el('select', {ariaLabel:'الفريق', onchange:e => { c[teamKey] = +e.target.value; again(); }}, ...LEAGUES[c[lgKey]].teams.map((t, i) => el('option', {value:i, selected:i === c[teamKey]}, t.n))),
          small(`القوة ${team.r}`));
      };
      s.append(el('h2', {}, 'مباراة كلاسيك'), el('div', {className:'grid'}, teamBox('فريقك', 'lg', 'team'), teamBox('الخصم', 'olg', 'opp')),
        field('الخصم', choices({bot:'ضد البوت', local:'لاعبان على نفس الجهاز', online:'أونلاين'}, setup.opp, v => { setup.opp = v; again(); })),
        setup.opp === 'bot' ? field('الصعوبة', choices({1:'سهل', 2:'متوسط', 3:'صعب', 4:'محترف', 5:'أسطوري'}, setup.diff, v => { setup.diff = +v; again(); })) : null,
        field('مدة المباراة الحقيقية (الساعة دائماً 90 دقيقة)', choices({4:'4 دقائق', 6:'6 دقائق', 10:'10 دقائق', 90:'90 دقيقة كاملة'}, c.len, v => { c.len = +v; again(); })),
        field('عدد اللاعبين', choices({11:'11 ضد 11', 7:'7 ضد 7', 5:'5 ضد 5'}, c.size, v => { c.size = +v; again(); })),
        casterField(again),
        field('الملعب', choices(Object.fromEntries(Object.entries(STADIUMS).map(([k, v]) => [k, v.n])), SAVE.stadium, v => { SAVE.stadium = v; again(); })),
        setup.opp === 'online' ? btn('إلى الغرف ▶', () => this.go('online', 'classic'), 'primary')
          : btn('ابدأ المباراة ▶', () => G.start('classic', {...setup, size:c.size, len:c.len, lg:c.lg, team:c.team, olg:c.olg, oppTeam:c.opp}), 'primary'));
    },
    setup(s, mode){
      const again = () => this.go('setup', mode);
      s.append(el('h2', {}, MODES[mode][1]),
        field('الخصم', choices({bot:'ضد البوت', local:'لاعبان على نفس الجهاز'}, setup.opp, v => { setup.opp = v; again(); })),
        setup.opp === 'bot' ? field('صعوبة البوت', choices({1:'سهل', 2:'متوسط', 3:'صعب', 4:'محترف', 5:'أسطوري'}, setup.diff, v => { setup.diff = +v; again(); })) : null,
        casterField(again),
        field('الملعب', choices(Object.fromEntries(Object.entries(STADIUMS).map(([k, v]) => [k, v.n])), SAVE.stadium, v => { SAVE.stadium = v; again(); })),
        field('كرتك الخاصة (شحن كامل)', choices(Object.fromEntries(SAVE.balls.map(k => [k, BALLS[k].n])), SAVE.ball, v => { SAVE.ball = v; again(); })),
        btn('ابدأ المباراة ▶', () => G.start(mode, {...setup}), 'primary'));
    },
    online(s, pre){
      const info = el('div', {className:'mute'});
      const input = el('input', {inputMode:'numeric', maxLength:6, placeholder:'رقم الغرفة (6 أرقام)', ariaLabel:'رقم الغرفة'});
      let mode = pre === 'classic' ? 'classic' : 'match';
      const select = el('select', {ariaLabel:'طور الغرفة', onchange:e => { mode = e.target.value; }},
        ...['classic','match','chaos','sudden'].map(k => el('option', {value:k, selected:k === mode}, k === 'classic' ? CLASSIC_INFO[1] : MODES[k][1])));
      const found = el('div', {className:'mute'});
      s.append(el('h2', {}, 'اللعب أونلاين'), casterField(() => this.go('online', pre)), el('div', {className:'card hero'}, el('b', {}, '🌍 قابل لاعب (مباراة كلاسيك سريعة)'),
          small(`تلعب بفريق: ${findTeam(SAVE.classic.lg, SAVE.classic.team).n} · غيّره من شاشة الكلاسيك`),
          el('div', {className:'row'}, btn('ابحث عن خصم', () => Net.quick(msg => { found.textContent = msg; }), 'primary'), btn('إلغاء', () => { Net.close(); found.textContent = ''; })), found),
        el('div', {className:'grid'},
        card(el('b', {}, 'إنشاء غرفة'), select, btn('أنشئ', () => {
          info.textContent = 'جاري إنشاء الغرفة...';
          Net.host(mode, code => {
            info.replaceChildren(el('h2', {}, `رقم الغرفة: ${code}`), 'أرسل الرقم لخويك. تبدأ المباراة فور دخوله. ',
              btn('نسخ رابط الدعوة', () => { const link = `${location.origin}${location.pathname}?room=${code}`; navigator.clipboard.writeText(link).then(() => toast('تم نسخ الرابط'), () => toast(link)); }, 'small'),
              btn('نسخ الرقم', () => navigator.clipboard.writeText(code).then(() => toast('تم النسخ'), () => toast(code)), 'small'));
          });
        }, 'primary'), info),
        card(el('b', {}, 'الانضمام لغرفة'), input, btn('انضم', () => {
          const code = input.value.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).trim();
          if (!/^\d{6}$/.test(code)) return toast('اكتب رقماً من 6 خانات');
          toast('جاري الاتصال...'); Net.join(code);
        }, 'primary'), small('إذا لم يوجد خصم تبدأ مباراة ضد البوت تلقائياً.'))),
        el('p', {className:'mute'}, 'في الكلاسيك: كل لاعب يلعب بالفريق الذي اختاره في شاشة الكلاسيك، والمضيف يحدد المدة والعدد والملعب.'),
        el('p', {className:'mute'}, 'الاتصال مباشر بين الجهازين. يحتاج إنترنت، وبعض الشبكات المقيدة قد تمنعه.'));
    },
    look(s){
      s.append(el('h2', {}, 'شكل الشخصية'), el('div', {className:'grid'}, ...Object.entries(STYLES).map(([k, n]) => {
        const own = SAVE.styles.includes(k);
        return card(preview(k, SAVE.kit), el('b', {}, n), btn(SAVE.style === k ? 'مختار ✓' : own ? 'اختيار' : `شراء ${STYLE_COST[k]} 🪙`, () => {
          if (!own) { if (!spend(STYLE_COST[k])) return; SAVE.styles.push(k); }
          SAVE.style = k; this.go('look');
        }, SAVE.style === k ? 'sel' : ''));
      })), el('h2', {}, 'طقم الفريق'), el('div', {className:'grid'}, ...KITS.map((k, i) =>
        card(preview(SAVE.style, i), btn(k.n, () => { SAVE.kit = i; this.go('look'); }, SAVE.kit === i ? 'sel' : '')))));
    },
    village(s){
      const B = {stadium:['🏟️','المدرجات','+20 ذهب لكل فوز'], academy:['🎓','الأكاديمية','+2% سرعة للاعبيك ضد البوت'], market:['🏪','السوق','+10% من الذهب المكتسب']};
      const d = daily();
      s.append(el('h2', {}, 'قريتك الكروية'), el('div', {className:'grid'}, ...Object.entries(B).map(([k, [ico, n, desc]]) => {
        const lv = SAVE.village[k], cost = 200*(lv+1), need = lv*20;
        return card(el('span', {className:'ico'}, ico), el('b', {}, `${n} · مستوى ${lv}/5`), small(desc),
          lv >= 5 ? small('اكتملت الترقية') : btn(`ترقية ${cost} 🪙`, () => {
            if (SAVE.cups < need) return toast(`تحتاج ${need} كأس`);
            if (spend(cost)) { SAVE.village[k]++; SFX.play('power'); this.go('village'); }
          }), lv < 5 && need ? small(`يتطلب ${need} 🏆`) : null);
      })), el('h2', {}, 'تحديات اليوم'), el('div', {className:'grid'}, ...DAILY.map((c, i) =>
        card(el('b', {}, c.n), small(`${Math.min(d.p[i], c.t)} / ${c.t} · مكافأة ${c.gold} 🪙 و ${c.gems} 💎`), d.done[i] ? el('b', {}, '✅ مكتمل') : null))));
    },
    shop(s){
      const done = msg => { SFX.play('power'); toast(msg); this.go('shop'); };
      const claimed = SAVE.gift === today();
      s.append(el('h2', {}, 'المتجر'), el('p', {className:'mute'}, 'كل العملات من داخل اللعبة، ولا يوجد دفع حقيقي.'), el('div', {className:'grid'},
        card(el('b', {}, '🎁 هدية يومية'), small('100 ذهب و 3 جواهر'), btn(claimed ? 'استلمتها اليوم' : 'استلام', () => {
          if (SAVE.gift === today()) return toast('عد غداً');
          SAVE.gift = today(); SAVE.gold += 100; SAVE.gems += 3; done('استلمت الهدية');
        }, claimed ? '' : 'primary')),
        card(el('b', {}, '🪙 كيس ذهب'), small('300 ذهب'), btn('10 💎', () => { if (spend(0, 10)) { SAVE.gold += 300; done('+300 ذهب'); } })),
        card(el('b', {}, '💰 صندوق ذهب'), small('1000 ذهب'), btn('28 💎', () => { if (spend(0, 28)) { SAVE.gold += 1000; done('+1000 ذهب'); } })),
        card(el('b', {}, '💎 باقة جواهر'), small('5 جواهر'), btn('250 🪙', () => { if (spend(250)) { SAVE.gems += 5; done('+5 جواهر'); } })),
        card(el('b', {}, '🛡️ درع حماية'), small('يحفظ كؤوسك عند خسارة واحدة'), btn('150 🪙', () => { if (spend(150)) { SAVE.shields++; done('+1 درع'); } })),
        ...Object.entries(BALLS).filter(([, b]) => b.cost).map(([k, b]) => card(el('b', {}, `الكرة ${b.n}`), small(b.d),
          SAVE.balls.includes(k) ? el('b', {}, '✅ تملكها') : btn(`${b.cost} 🪙`, () => { if (spend(b.cost)) { SAVE.balls.push(k); SAVE.ball = k; done('حصلت على كرة جديدة'); } })))));
    },
    board(s){
      const rivals = [['ذيب الهداف','اليمن',620],['برق الحارة','السعودية',480],['سهم الليل','مصر',350],['نمر الجبل','المغرب',260],['رعد المدرج','العراق',180],['فهد السريع','الأردن',110],['عقاب الصحراء','عمان',60],['ليث الملعب','تونس',20]];
      const rows = [...rivals.map(r => ({n:r[0], c:r[1], v:r[2]})), {n:SAVE.name, c:SAVE.country, v:SAVE.cups, me:true}].sort((a, b) => b.v - a.v);
      s.append(el('h2', {}, 'لوحة التصنيف'), el('p', {className:'mute'}, 'تصنيف محلي: منافسوك هنا أندية افتراضية على جهازك.'),
        el('table', {}, el('tbody', {}, ...rows.map((r, i) => el('tr', {className:r.me ? 'me' : ''}, el('td', {}, `#${i+1}`), el('td', {}, r.n), el('td', {}, r.c), el('td', {}, `${r.v} 🏆`))))),
        el('p', {className:'mute'}, `مبارياتك ${SAVE.stats.matches} · انتصارات ${SAVE.stats.wins} · أهداف ${SAVE.stats.goals}`));
    },
    profile(s){
      const name = el('input', {value:SAVE.name, maxLength:24, ariaLabel:'الاسم', onchange:e => { SAVE.name = e.target.value.trim() || SAVE.name; persist(); toast('تم الحفظ'); }});
      const country = el('select', {ariaLabel:'الدولة', onchange:e => { SAVE.country = e.target.value; persist(); }}, ...COUNTRIES.map(c => el('option', {value:c, selected:c === SAVE.country}, c)));
      const file = el('input', {type:'file', accept:'.json,application/json', hidden:true, onchange:async e => {
        try {
          const f = e.target.files[0]; if (!f) return;
          if (f.size > 100000) throw new Error('big');
          const data = JSON.parse(await f.text());
          if (!data || data.v !== 1 || typeof data.id !== 'string') throw new Error('format');
          SAVE = sanitizeSave(data); persist(); applyQuality(); toast('تم استيراد الحفظ'); this.go('profile');
        } catch (err) { toast('ملف الحفظ غير صالح'); }
      }});
      s.append(el('h2', {}, 'هويتي'), field('الاسم', name), field('الدولة', country), field('معرّف اللاعب (داخل اللعبة فقط)', el('b', {}, SAVE.id)),
        el('div', {className:'row'},
          btn('تصدير الحفظ', () => {
            const a = el('a', {href:URL.createObjectURL(new Blob([JSON.stringify(SAVE)], {type:'application/json'})), download:`kora-${SAVE.id}.json`});
            a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
          }),
          btn('استيراد الحفظ', () => file.click()),
          btn('هوية عشوائية جديدة', () => { const d = defaultSave(); SAVE.name = d.name; SAVE.country = d.country; SAVE.id = d.id; this.go('profile'); })), file);
    },
    club(s){
      const c = SAVE.club, save = () => { c.made = true; syncClub(); persist(); this.go('club'); };
      const name = el('input', {value:c.name, maxLength:20, ariaLabel:'اسم النادي', onchange:e => { c.name = e.target.value.trim() || c.name; save(); }});
      const color = (key, label) => field(label, el('input', {type:'color', value:c[key], className:'color', onchange:e => { c[key] = e.target.value; save(); }}));
      const shirt = el('canvas', {width:120, height:140, className:'shirt'}), g = shirt.getContext('2d');
      g.scale(4.6, 4.6); drawChar(g, 13, 21, SAVE.style, clubTeam(), 0, 1, false, {fy:1, moving:false, mood:'happy', seed:3});
      const pack = (cost, premium) => btn(`${premium ? 'بكج ذهبي' : 'بكج عادي'} · ${cost} 🪙`, () => { if (!spend(cost)) return; const msg = openPack(premium); SFX.play('goal'); save(); toast(msg); });
      s.append(el('h2', {}, `${c.name} · قوة ${clubRating()}`), el('div', {className:'grid'},
        card(el('div', {className:'row'}, badge(), shirt), field('اسم النادي', name)),
        card(color('a', 'اللون الأساسي'), color('b', 'اللون الثانوي'), field('شكل الشعار', choices(SHAPES, c.shape, v => { c.shape = v; save(); })))),
        el('div', {className:'row tools'}, pack(250, false), pack(700, true),
          btn('العب بناديك', () => { SAVE.classic.lg = 'club'; SAVE.classic.team = 0; c.made = true; persist(); this.go('classic'); }, 'primary'),
          btn('أونلاين بناديك', () => { SAVE.classic.lg = 'club'; SAVE.classic.team = 0; c.made = true; persist(); this.go('online', 'classic'); }, 'hot')),
        el('h2', {}, 'التشكيلة'), el('div', {className:'grid'}, ...c.players.map(p => card(el('b', {}, `${p.r} · ${p.n}`), small(p.pos),
          btn('تدريب +1 · 100 🪙', () => { if (p.r >= 95) return toast('وصل للحد'); if (spend(100)) { p.r++; SFX.play('power'); save(); } }, 'small')))));
    },
    challenges(s){
      s.append(el('h2', {}, `مسيرة التحديات ${SAVE.done.length}/${CHALLENGES.length}`), el('div', {className:'grid'}, ...CHALLENGES.map((c, i) =>
        el('button', {type:'button', className:SAVE.done.includes(i) ? 'card sel' : 'card', onclick:() => { SFX.unlock(); challengeStart(i); }},
          el('span', {className:'ico'}, SAVE.done.includes(i) ? '✅' : '🎯'), el('span', {}, c.n), small(`${c.d} · ${c.gold} 🪙`)))));
    },
    guide(s){
      const rows = [['الفعل','لاعب 1','لاعب 2','يد التحكم (Xbox / PS)'],['الحركة','WASD أو الأسهم','الأسهم','العصا اليسرى'],['تسديد (اضغط مطولاً)','J أو مسطرة','. أو Enter','B / ○'],['تمرير (مطولاً = عالية) · تبديل اللاعب','K',',','A / ✕'],['انزلاق / مهارة','L','/','X / □'],['ركض','Shift الأيسر','Shift الأيمن','RB,RT / R1,R2'],['مهارة (تدبيل)','I','\'','العصا اليمنى أو LB/L1'],['تغيير الكاميرا','C','','زر 🎥'],['إيقاف','Esc أو P','','Start / Options']];
      s.append(el('h2', {}, 'طريقة اللعب'), el('div', {className:'scroll'}, el('table', {}, el('tbody', {}, ...rows.map(r => el('tr', {}, ...r.map(c => el('td', {}, c))))))),
        ...['التدبيل (زر المهارة والكرة معك): بدون اتجاه = المقص وخداع الجسم · للأمام ومدافع قدامك = كوبري · للأمام بدونه = قوس قزح · للخلف = السحبة · للجانب = الدوامة · للجانب مع الركض = إلاستيكو · ضغط مطول وأنت واقف = تنطيط. تتابع الحركات يعطي كومبو يملأ الطاقة.',
          'التسديدة الخارقة: استمر بالضغط بعد امتلاء الشريط؛ تقترب الكاميرا ويبطؤ الزمن. اترك قبل أن يحمرّ الشريط وإلا طارت فوق المرمى.',
          'الشريط الأخضر لياقتك: الركض يستنزفها، وعند التعب يبطؤ اللاعب ويلهث.',
          'الكلاسيك: رميات تماس، ركنيات، ركلات مرمى، أخطاء، ضربات جزاء، وتسلل.',
          'الأركيد: ⚡ سرعة · 💥 قوة · 🧱 حاجز أمام مرماك · ❄ تجميد الخصم.',
          'الركلات المنحنية: يمين/يسار للزاوية، أعلى/أسفل للقوة، زرّا التمرير والانزلاق للدوران.'].map(t => el('p', {className:'mute'}, t)));
    }
  },
  fullscreen(){
    const d = document.documentElement, f = d.requestFullscreen || d.webkitRequestFullscreen;
    if (document.fullscreenElement) document.exitFullscreen();
    else if (f) Promise.resolve(f.call(d)).then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape')).catch(() => {});
    else toast('من قائمة المتصفح: إضافة إلى الشاشة الرئيسية');
  },

  /* ---------- شاشة اللعب ---------- */
  enterGame(mode, opts){
    document.body.classList.add('playing');
    $('#screen').hidden = true; $('#game').hidden = false; this.hideOverlay(); this.lastScore = '';
    const two = opts.opp === 'local';
    const pads = $('#pads'); pads.replaceChildren(); pads.className = two ? 'two' : '';
    const labels = mode === 'kicks' ? ['ركل','دوران ⟲','دوران ⟳','—','—'] : ['تسديد','تمرير','انزلاق','ركض','مهارة'];
    pads.dataset.mode = mode;
    pads.append(makePad(0, labels)); if (two) pads.append(makePad(1, labels));
    $('#help').textContent = two ? 'لاعب 1: WASD + J/K/L + Shift  |  لاعب 2: الأسهم + . , /'
      : ARCADE[mode] ? 'الأسهم أو WASD للحركة · J أو مسطرة · Esc إيقاف · تدعم يد التحكم' : 'WASD/الأسهم · J تسديد (مطولاً = خارقة) · K تمرير · L انزلاق · Shift ركض · I مهارة · C كاميرا';
    scrollTo(0, 0);
    if (document.body.classList.contains('touch') && innerHeight > innerWidth) toast('دوّر الجوال بالعرض ليكبر الملعب 🔄');
  },
  leaveGame(){ document.body.classList.remove('playing'); $('#game').hidden = true; $('#screen').hidden = false; clearInput(); this.go('home'); },
  score(main, sub, looks, names){
    const key = main + sub;
    if (key === this.lastScore) return;
    this.lastScore = key;
    const dot = k => { const i = el('span', {}, ' ■ '); i.style.color = teamColor(k); return i; };
    const tag = n => names ? el('span', {className:'tname'}, looks[n].name) : null;
    $('#score').replaceChildren(...(looks ? [tag(0), dot(looks[0].kit), el('bdi', {dir:'rtl'}, main.split(' - ').join(' : ')), dot(looks[1].kit), tag(1)].filter(Boolean) : [main]), el('div', {className:'mute'}, sub));
  },
  overlay(title, info, buttons){
    const o = $('#overlay');
    o.replaceChildren(el('h2', {}, title), el('p', {}, info), el('div', {className:'row'}, ...buttons.map(b => btn(...b))));
    o.hidden = false;
  },
  hideOverlay(){ $('#overlay').hidden = true; }
};

/* لوحة الواجهة: رسم أصلي بأسلوب ملصقات الشوارع */
function poster(onClassic, onStreet){
  const c = el('canvas', {width:1200, height:600, className:'art', ariaHidden:'true'});
  const paint = () => {
    const g = c.getContext('2d');
    const bg = g.createLinearGradient(0, 0, 1200, 600); bg.addColorStop(0, '#231046'); bg.addColorStop(.55, '#7a1650'); bg.addColorStop(1, '#ff7a18');
    g.fillStyle = bg; g.fillRect(0, 0, 1200, 600);
    let seed = 11; const rnd = () => (seed = seed*16807 % 2147483647) / 2147483647;
    for (let x = 0; x < 1200; x += 90) { const h = 120 + rnd()*190; g.fillStyle = '#12091f'; g.fillRect(x, 470-h, 84, h); g.fillStyle = '#ffd77288'; for (let y = 490-h; y < 440; y += 34) for (let k = 0; k < 3; k++) if (rnd() < .35) g.fillRect(x+12+k*24, y, 12, 16); }
    for (let i = 0; i < 26; i++) { g.fillStyle = NEON[i%5] + '55'; const x = rnd()*1200, y = rnd()*600; for (let k = 0; k < 14; k++) { g.beginPath(); g.arc(x+rnd()*90-45, y+rnd()*60-30, 2+rnd()*16, 0, 7); g.fill(); } }
    g.strokeStyle = '#ffffff30'; g.lineWidth = 2; g.beginPath(); for (let x = -300; x < 1500; x += 38) { g.moveTo(x, 250); g.lineTo(x+220, 470); g.moveTo(x, 470); g.lineTo(x+220, 250); } g.stroke();
    g.fillStyle = '#2a2b36'; g.fillRect(0, 468, 1200, 132); g.fillStyle = '#c6ff00'; g.fillRect(0, 468, 1200, 6);
    const hero = (x, y, sc, kit, seedN, frame, face) => { g.save(); g.translate(x, y); g.scale(sc, sc); drawChar(g, 0, 0, 'classic', kit, frame, face, false, {moving:true, seed:seedN}); g.restore(); };
    hero(215, 450, 12.5, 4, 4, .62, 1); hero(455, 500, 8, 5, 6, 1.9, -1);
    g.lineWidth = 8; g.strokeStyle = INK; g.fillStyle = '#fff'; g.beginPath(); g.arc(342, 500, 42, 0, 7); g.fill(); g.stroke();
    g.fillStyle = INK; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(342 + Math.cos(i*1.256)*26, 500 + Math.sin(i*1.256)*26, 7, 0, 7); g.fill(); } g.beginPath(); g.arc(342, 500, 12, 0, 7); g.fill();
    g.save(); g.translate(860, 250); g.rotate(-.07); g.textAlign = 'center'; g.direction = 'rtl'; g.lineJoin = 'round';
    g.font = '200px Lalezar,Tahoma'; g.lineWidth = 30; g.strokeStyle = INK; g.strokeText('ملاعيب', 0, 0); g.fillStyle = '#c6ff00'; g.fillText('ملاعيب', 0, 0);
    g.font = '66px Lalezar,Tahoma'; g.lineWidth = 14; g.strokeText('كورة على أصولها', 0, 120); g.fillStyle = '#fff'; g.fillText('كورة على أصولها', 0, 120); g.restore();
  };
  paint();
  if (document.fonts) document.fonts.load('40px Lalezar', 'ملاعيب').then(paint, () => {});
  return el('div', {className:'poster'}, c, el('div', {className:'row'}, btn('⚽ العب مباراة كلاسيك', onClassic, 'primary big'), btn('🔥 تحدي الشارع', onStreet, 'big hot')));
}

/* عصا وأزرار اللمس لكل لاعب (تدعم تعدد اللمس) */
function makePad(i, labels){
  const knob = el('div', {className:'knob'}), joy = el('div', {className:'joy'}, knob);
  let id = null;
  const move = e => {
    if (e.pointerId !== id) return;
    const r = joy.getBoundingClientRect(), max = r.width/2 - 8;
    let x = (e.clientX - r.left - r.width/2)/max, y = (e.clientY - r.top - r.height/2)/max;
    const d = Math.hypot(x, y); if (d > 1) { x /= d; y /= d; }
    touch[i].x = Math.abs(x) < .15 ? 0 : x; touch[i].y = Math.abs(y) < .15 ? 0 : y;
    knob.style.transform = `translate(${x*r.width*.3}px,${y*r.height*.3}px)`;
  };
  const end = e => { if (e.pointerId !== id) return; id = null; touch[i].x = touch[i].y = 0; knob.style.transform = ''; };
  joy.addEventListener('pointerdown', e => { e.preventDefault(); id = e.pointerId; joy.setPointerCapture(id); move(e); });
  joy.addEventListener('pointermove', move);
  for (const t of ['pointerup','pointercancel','lostpointercapture']) joy.addEventListener(t, end);
  const buttons = ['shoot','pass','slide','sprint','skill'].map((key, n) => {
    const b = el('button', {type:'button'}, labels[n]);
    b.addEventListener('pointerdown', e => { e.preventDefault(); SFX.unlock(); b.setPointerCapture(e.pointerId); touch[i][key] = true; });
    for (const t of ['pointerup','pointercancel','lostpointercapture']) b.addEventListener(t, () => { touch[i][key] = false; });
    b.addEventListener('contextmenu', e => e.preventDefault());
    return b;
  });
  return el('div', {className:'pad'}, joy, el('div', {className:'btns'}, ...buttons));
}

/* ---------- التشغيل ---------- */
if (matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window) document.body.classList.add('touch');
$('#bar').addEventListener('click', e => { if (e.target.closest('[data-go]')) UI.go('home'); });
$('#pauseBtn').onclick = () => G.pause();
$('#camBtn').onclick = e => { e.currentTarget.blur(); G.cycleCam(); };
$('#fsBtn').onclick = e => { e.currentTarget.blur(); UI.fullscreen(); };
const muteIcon = () => { $('#muteBtn').textContent = SAVE.muted ? '🔇' : '🔊'; };
$('#muteBtn').onclick = () => { SAVE.muted = !SAVE.muted; persist(); muteIcon(); };
muteIcon();
addEventListener('offline', () => { if (Net.peer) { if (G.net) Net.lost(Net.conn); else Net.close(); } toast('انقطع الإنترنت — اللعب أوفلاين متاح'); });
addEventListener('online', () => toast('عاد الاتصال بالإنترنت'));
addEventListener('pagehide', () => { persist(); if (Net.peer) Net.close(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && G.run && !G.net && !G.paused) G.pause(true); });
syncClub();
UI.go('home');
/* رابط دعوة: ?room=123456 */
const invite = new URLSearchParams(location.search).get('room');
if (/^\d{6}$/.test(invite || '')) { history.replaceState(null, '', location.pathname); UI.go('online', 'classic'); toast('اضغط «انضم» لدخول غرفة خويك'); $('input[inputmode=numeric]').value = invite; }
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
