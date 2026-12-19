/* 窗口前的那一句 —— 引擎（改自〈那天，在案家〉） */
(() => {
const $ = id => document.getElementById(id);
const IMG = n => `img/${n}.webp`;
const KEY = 'pharmrpg_v1';
const LV = {good:'這樣做很好', ok:'可以更好', risk:'要留意'};

/* ---------- 狀態 ---------- */
let S = fresh('main');
let store = {seen:[], done:[], save:null};
try { Object.assign(store, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch(e){}
function fresh(story){ return {story, scene:story, i:0, flags:{}, w:20, picks:[], log:[], used:{}, chap:'', bg:'', show:null, mood:''}; }
function persist(){
  store.save = S.ended ? null : JSON.parse(JSON.stringify(S));
  try { localStorage.setItem(KEY, JSON.stringify(store)); } catch(e){}
}
if (window.claude?.hot?.snapshot) window.claude.hot.snapshot(() => ({store, S}));

/* ---------- 畫面切換 ---------- */
function screen(id){
  document.querySelectorAll('.screen').forEach(s => s.classList.toggle('on', s.id === id));
  if (id !== 'game') hush();
  if (id !== 'game') location.hash = id === 'home' ? '' : id;
  if (id === 'home') refreshHome();
  if (id === 'sides') renderSides();
  if (id === 'know') renderKnow();
  const pg = $(id); if (pg.classList.contains('page')) pg.scrollTop = 0;
}
function refreshHome(){
  $('btnContinue').hidden = !store.save;
  $('btnStart').textContent = store.done.includes('main') ? '重玩主線' : '開始故事';
}
const ov = (id, on) => $(id).classList.toggle('on', on);

/* ---------- 舞台元件 ---------- */
let bgFlip = false;
function setBg(name){
  if (S.bg === name && $('bgA').style.backgroundImage) return;
  S.bg = name;
  const a = $(bgFlip ? 'bgA' : 'bgB'), b = $(bgFlip ? 'bgB' : 'bgA');
  a.style.backgroundImage = `url(${IMG('bg_' + name)})`;
  a.classList.add('on'); b.classList.remove('on'); bgFlip = !bgFlip;
}
function setShow(key){
  const el = $('chara');
  S.show = key;
  if (!key){ el.classList.remove('on'); return; }
  const who = key.replace(/\d+$/, '');
  const src = IMG(key);
  if (!el.src.endsWith(src)){
    el.src = src;
    el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
  }
  el.style.setProperty('--h', CAST[who]?.h || .86);
  el.classList.add('on');
}
function setMood(m){ S.mood = m || ''; $('stage').classList.toggle('heavy', S.mood === 'heavy'); }
function setWeight(d){
  S.w = Math.max(0, Math.min(100, S.w + (d || 0)));
  $('weightBar').style.width = S.w + '%';
}
function toast(t){ const el = $('toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), 2600); }
function unlock(id){
  if (!store.seen.includes(id)){
    store.seen.push(id);
    const c = CARDS.find(c => c.id === id);
    if (c) toast('解鎖知識卡：' + c.title);
  }
  $('knowCount').textContent = store.seen.length;
}

/* ---------- 語音 ---------- */
const voice = new Audio(); voice.preload = 'auto';
function hush(){ try { voice.pause(); } catch(e){} }
function speak(h){
  hush();
  if (!h || store.mute) return;
  voice.src = 'audio/' + h + '.mp3'; voice.currentTime = 0;
  const p = voice.play(); if (p && p.catch) p.catch(() => {});
}
function refreshVoiceBtn(){ const b = $('btnVoice'); b.textContent = store.mute ? '靜音' : '有聲'; b.title = store.mute ? '點一下開啟對話語音' : '點一下關閉對話語音'; b.classList.toggle('off', !!store.mute); }
let curVo = null;

/* ---------- 打字 ---------- */
let typing = null, waiting = null;
function say({name, text, mode, face, cls}){
  const d = $('dialog');
  d.className = 'dialog ' + (mode || '') + (face ? ' me' : '');
  $('dName').textContent = name || ''; $('dName').className = 'name' + (cls ? ' ' + cls : '');
  if (face) $('face').src = IMG(face);
  $('chara').classList.toggle('dim', !!face || mode === 'narr');
  const el = $('dText'); el.textContent = ''; $('dNext').classList.remove('on');
  S.log.push({n:name || '', t:text, m:mode});
  speak(curVo);
  let k = 0;
  const done = () => { clearInterval(typing); typing = null; el.textContent = text; $('dNext').classList.add('on'); waiting = next; };
  waiting = done;
  typing = setInterval(() => { k++; el.textContent = text.slice(0, k); if (k >= text.length) done(); }, 26);
}
function advance(){
  if (document.querySelector('.overlay.on')) return;
  if ($('titlecard').classList.contains('on')){ $('titlecard').classList.remove('on'); next(); return; }
  if ($('choices').classList.contains('on') || $('phone').classList.contains('on')) return;
  if (waiting){ const f = waiting; waiting = null; f(); }
}

/* ---------- 主迴圈 ---------- */
function next(){
  waiting = null; hush();
  const sc = SCENES[S.scene];
  if (!sc || S.i >= sc.length) return;
  const st = sc[S.i++];
  curVo = (typeof VO !== 'undefined' && VO[S.scene]) ? VO[S.scene][S.i - 1] : null;
  if (st.if && !S.flags[st.if]) return next();
  if (st.ifn && S.flags[st.ifn]) return next();
  if (st.ifn2 && S.flags[st.ifn2]) return next();
  persist();

  if (st.bg){ setBg(st.bg); return next(); }
  if ('show' in st){ setShow(st.show); return next(); }
  if ('mood' in st){ setMood(st.mood); return next(); }
  if (st.set){ Object.assign(S.flags, st.set); return next(); }
  if (st.card){ unlock(st.card); return next(); }
  if (st.go){ S.scene = st.go; S.i = 0; return next(); }
  if (st.fx){
    if (st.fx === 'flash'){ const f = $('flash'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); }
    if (st.fx === 'shake'){ const g = $('stage'); g.classList.remove('shake'); void g.offsetWidth; g.classList.add('shake'); }
    return next();
  }
  if (st.chapter){
    S.chap = st.chapter.join('　'); $('chapLabel').textContent = S.chap;
    $('tcNo').textContent = st.chapter[0]; $('tcName').textContent = st.chapter[1];
    $('dialog').classList.add('hide'); $('titlecard').classList.add('on');
    S.log.push({n:'', t:'—— ' + S.chap + ' ——', m:'chap'});
    return;
  }
  if (st.n) return say({text:st.n, mode:'narr'});
  if (st.me) return say({name:'小安', text:st.me, face:'an' + (st.e || 1), cls:'me'});
  if (st.th) return say({name:'小安', text:st.th, mode:'thought', face:'an' + (st.e || 2), cls:'me'});
  if (st.c){
    const who = CAST[st.c];
    setShow(st.c + (who.one ? 1 : (st.e || 1)));
    return say({name:who.name, text:st.t});
  }
  if (st.phone) return showPhone(st.phone);
  if (st.choice) return showChoice(st.choice);
  if (st.check) return showCheck(st.check);
  if (st.end) return showEnd(st.end);
  next();
}

/* ---------- 手機訊息 ---------- */
function showPhone(p){
  $('dialog').classList.add('hide');
  $('phoneHead').textContent = p.from;
  const body = $('phoneBody'); body.innerHTML = '';
  p.msgs.forEach((m, k) => { const d = document.createElement('div'); d.className = 'msg'; d.textContent = m; d.style.animationDelay = (k * .75) + 's'; body.appendChild(d); });
  S.log.push({n:p.from + '（訊息）', t:p.msgs.join(' ／ ')});
  $('phoneOk').style.visibility = 'hidden';
  setTimeout(() => $('phoneOk').style.visibility = '', p.msgs.length * 750 + 200);
  $('phone').classList.add('on');
}
$('phoneOk').onclick = () => { $('phone').classList.remove('on'); next(); };

/* ---------- 選項 ---------- */
let curChoice = null;
function showChoice(c){
  curChoice = c;
  $('dialog').classList.add('hide');
  $('chQ').textContent = c.q;
  const list = $('chList'); list.innerHTML = '';
  c.opts.forEach((o, k) => {
    if (o.once && S.used[c.id + k]) return;
    const b = document.createElement('button'); b.className = 'opt';
    b.innerHTML = `<b>${'ＡＢＣＤ'[k]}</b><span></span>`; b.lastChild.textContent = o.t;
    b.onclick = () => pick(c, o, k);
    list.appendChild(b);
  });
  $('choices').classList.add('on');
  list.firstChild?.focus({preventScroll:true});
}
let afterFb = null;
function pick(c, o, k){
  $('choices').classList.remove('on');
  S.used[c.id + k] = 1;
  if (o.set) Object.assign(S.flags, o.set);
  setWeight(o.w);
  S.picks.push({q:c.q, t:o.t, lv:o.lv, title:o.title});
  S.log.push({n:'你的選擇', t:o.t, m:'pick'});
  const sh = $('fbSheet'); sh.className = 'sheet fb ' + o.lv;
  $('fbStamp').textContent = LV[o.lv];
  $('fbPick').textContent = '你選了：' + o.t;
  $('fbTitle').textContent = o.title;
  $('fbBody').innerHTML = o.body;
  $('fbLaw').textContent = o.law ? '依據｜' + o.law : '';
  afterFb = () => { if (o.go){ S.scene = o.go; S.i = 0; } next(); };
  ov('ovFeedback', true); sh.scrollTop = 0;
  persist();
}
$('fbOk').onclick = () => { ov('ovFeedback', false); const f = afterFb; afterFb = null; f && f(); };

/* ---------- 複選清單 ---------- */
let ckState = null;
function showCheck(c){
  $('dialog').classList.add('hide');
  ckState = {c, done:false, sel:new Set()};
  $('ckTitle').textContent = c.title; $('ckHint').textContent = c.hint;
  $('ckResult').innerHTML = ''; $('ckOk').textContent = '選好了';
  const list = $('ckList'); list.innerHTML = '';
  c.items.forEach((it, k) => {
    const b = document.createElement('button'); b.className = 'ck'; b.innerHTML = '<i></i><span></span>'; b.lastChild.textContent = it.t;
    b.onclick = () => { if (ckState.done) return; ckState.sel.has(k) ? ckState.sel.delete(k) : ckState.sel.add(k); b.classList.toggle('sel'); };
    list.appendChild(b);
  });
  ov('ovCheck', true);
}
$('ckOk').onclick = () => {
  const {c, sel} = ckState;
  if (!ckState.done){
    ckState.done = true; let right = 0;
    [...$('ckList').children].forEach((b, k) => {
      const it = c.items[k], hit = sel.has(k) === !!it.ok; if (hit) right++;
      b.classList.add(it.ok ? 'yes' : 'no');
      const s = document.createElement('small'); s.textContent = (it.ok ? '要記。' : '不用記。') + it.why; b.lastChild.appendChild(s);
    });
    $('ckResult').innerHTML = `<p><b>${right} / ${c.items.length} 項判斷正確。</b>藍框是該留下的，紅框是不需要的。</p>` + (c.after || '');
    S.picks.push({q:c.title, t:`答對 ${right} / ${c.items.length}`, lv: right >= c.items.length - 1 ? 'good' : 'ok', title:'蒐證清單'});
    $('ckOk').textContent = '繼續故事';
    $('ckResult').scrollIntoView({behavior:'smooth', block:'nearest'});
  } else { ov('ovCheck', false); next(); }
};

/* ---------- 結尾 ---------- */
function showEnd(id){
  const e = ENDS[id]; S.ended = true;
  if (!store.done.includes(id)) store.done.push(id);
  if (id === 'main') ['k6','k7','k11'].forEach(unlock);
  persist();
  $('dialog').classList.add('hide');
  $('endKicker').textContent = e.kicker; $('endTitle').textContent = e.title;
  const good = S.picks.filter(p => p.lv === 'good').length;
  let h = e.text + '<p><b>你的選擇回顧</b></p><ul class="endlist">';
  S.picks.forEach(p => h += `<li><i class="${p.lv}">${LV[p.lv]}</i><span>${esc(p.t)}</span></li>`);
  h += `</ul><p class="muted">不管當下怎麼反應，都不是當事人的錯。重點是事後有人接住——那是機構和同事的責任。已解鎖知識卡 ${store.seen.length} / ${CARDS.length} 張。</p>`;
  $('endBody').innerHTML = h;
  $('endNext').textContent = e.next[0];
  $('endNext').onclick = () => { ov('ovEnd', false); screen(e.next[1]); };
  ov('ovEnd', true); $('ovEnd').firstElementChild.scrollTop = 0;
}
const esc = s => s.replace(/[&<>]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
$('endKnow').onclick = () => { ov('ovEnd', false); screen('know'); };
$('endHome').onclick = () => { ov('ovEnd', false); screen('home'); };

/* ---------- 開始 / 接續 ---------- */
function start(story){
  S = fresh(story);
  resetStage(); screen('game'); next();
}
function resume(){
  S = store.save; const bg = S.bg, sh = S.show;
  resetStage(); S.bg = ''; if (bg) setBg(bg); setShow(sh); setMood(S.mood);
  $('chapLabel').textContent = S.chap; setWeight(0);
  S.i = Math.max(0, S.i - 1);          // 重播停下來的那一步
  screen('game'); next();
}
function resetStage(){
  clearInterval(typing); typing = null; waiting = null;
  ['choices','phone','titlecard'].forEach(i => $(i).classList.remove('on'));
  document.querySelectorAll('.overlay.on').forEach(o => o.classList.remove('on'));
  $('dialog').classList.add('hide'); $('chara').classList.remove('on');
  $('chapLabel').textContent = S.chap || (S.story === 'main' ? '' : SIDES.find(s => s.id === S.story)?.tag || '');
  setMood(''); setWeight(0); $('knowCount').textContent = store.seen.length;
  inGame = true;
}
let inGame = false;

/* ---------- 支線、知識、帶領者 ---------- */
function renderSides(){
  const g = $('sideGrid'); g.innerHTML = '';
  SIDES.forEach(s => {
    const b = document.createElement('button'); b.className = 'side';
    b.innerHTML = `<div class="pic" style="background-image:url(${IMG('bg_' + s.bg)})"><img src="${IMG(s.ch)}" alt=""></div>
      <div class="in"><span class="tag">${s.tag}</span><h4>${s.title}</h4><p>${s.desc}</p>${store.done.includes(s.id) ? '<span class="done">已玩過・可以重玩</span>' : ''}</div>`;
    b.onclick = () => start(s.id);
    g.appendChild(b);
  });
}
function renderKnow(){
  $('kTotal').textContent = CARDS.length;
  const g = $('knowGrid'); g.innerHTML = '';
  CARDS.forEach((c, k) => {
    const b = document.createElement('button'); b.className = 'kc';
    b.innerHTML = `<span class="no">No. ${String(k + 1).padStart(2, '0')}</span><h4>${c.title}</h4><p>${c.sum}</p>${store.seen.includes(c.id) ? '<span class="seen">故事中遇過</span>' : ''}`;
    b.onclick = () => { $('kcNo').textContent = '知識卡 ' + (k + 1) + ' / ' + CARDS.length; $('kcTitle').textContent = c.title; $('kcBody').innerHTML = c.body; ov('ovCard', true); $('ovCard').firstElementChild.scrollTop = 0; };
    g.appendChild(b);
  });
  $('srcBox').innerHTML = '<h4>資料來源</h4><ul>' + SOURCES.map(s => `<li>${s[0]}<br><a href="${s[1]}" target="_blank" rel="noopener">${s[1]}</a></li>`).join('') + '</ul><p style="margin-top:10px">法規以主管機關最新公告為準（本頁整理於 2026 年 12 月）。內容為教育用途，不是個案的法律意見。</p>';
  $('knowBackGame').hidden = !(inGame && !S.ended);
}
$('guideBody').innerHTML = GUIDE;
$('homeBg').style.backgroundImage = `url(${IMG('bg_cover')})`;

/* ---------- 事件 ---------- */
$('btnStart').onclick = () => start('main');
window.startStory = start; window.advanceStory = advance;
$('btnContinue').onclick = resume;
document.querySelectorAll('[data-open]').forEach(b => b.onclick = () => screen(b.dataset.open));
document.querySelectorAll('[data-home]').forEach(b => b.onclick = () => { inGame = false; screen('home'); });
document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => b.closest('.overlay').classList.remove('on'));
$('knowBackGame').onclick = () => screen('game');
$('dialog').onclick = advance;
$('titlecard').onclick = advance;
$('stage').addEventListener('click', e => { if (e.target.classList.contains('bg') || e.target.classList.contains('vignette') || e.target.id === 'chara') advance(); });
document.addEventListener('keydown', e => {
  if (!$('game').classList.contains('on')) return;
  if (e.key === 'Escape'){ const o = document.querySelector('.overlay.on'); if (o && !['ovFeedback','ovCheck','ovEnd'].includes(o.id)) o.classList.remove('on'); return; }
  if ((e.key === ' ' || e.key === 'Enter') && !e.target.closest('button')){ e.preventDefault(); advance(); }
});
$('btnLog').onclick = () => {
  $('logList').innerHTML = S.log.map(l => l.m === 'pick' ? `<p class="pick">▶ ${esc(l.t)}</p>` : `<p>${l.n ? '<b>' + esc(l.n) + '</b>' : ''}${esc(l.t)}</p>`).join('');
  ov('ovLog', true); const L = $('logList'); L.scrollTop = L.scrollHeight;
};
$('btnMenu').onclick = () => ov('ovMenu', true);
$('btnVoice').onclick = () => { store.mute = !store.mute; if (store.mute) hush(); refreshVoiceBtn(); persist(); };
refreshVoiceBtn();
$('btnKnow').onclick = $('mKnow').onclick = () => { ov('ovMenu', false); screen('know'); };
$('mRestart').onclick = () => start(S.story);
$('mHome').onclick = () => { ov('ovMenu', false); inGame = false; screen('home'); };

/* 預載圖片 */
const pre = n => { const i = new Image(); i.src = IMG(n); };
['bg_counter','bg_consult','bg_back','an1','an2','an3','son1','son2','ama1','ama2','ama3'].forEach(pre);
setTimeout(() => ['bg_cafe','bg_night','bg_office','bg_police','bg_ending','bg_bedroom','sup1','sup2','sup3','juan1','juan2','juan3','son3','cm1','police1','boss1','boss2','boss3','lin1','lin2','lin3','kai2','kai3'].forEach(pre), 1500);

/* 起始畫面 */
const boot = d => {
  if (d && d.store){ store = d.store; }
  const h = location.hash.slice(1);
  screen(['sides','know','guide'].includes(h) ? h : 'home');
};
window.claude?.hot?.ready ? window.claude.hot.ready(boot) : boot(window.claude?.hot?.data);
window.addEventListener('hashchange', () => { const h = location.hash.slice(1); if (['sides','know','guide'].includes(h) && !$(h).classList.contains('on')) screen(h); });
})();
