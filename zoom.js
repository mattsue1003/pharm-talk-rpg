/* 長輩友善：字級切換＋點段落放大 */
(() => {
  const KEY = 'pharmrpg_fz';
  const LV = ['標準', '大', '特大'];
  let fz = +(localStorage.getItem(KEY) || 0);
  const apply = () => { document.documentElement.dataset.fz = fz; document.querySelectorAll('.fzbtn').forEach(b => b.textContent = '字級：' + LV[fz]); };
  const mk = cls => { const b = document.createElement('button'); b.className = cls + ' fzbtn'; b.title = '切換字的大小'; b.onclick = e => { e.stopPropagation(); fz = (fz + 1) % 3; localStorage.setItem(KEY, fz); apply(); }; return b; };
  const hudR = document.querySelector('.hud-r'); if (hudR) hudR.prepend(mk('hbtn'));
  const homeBtns = document.querySelector('.home-btns'); if (homeBtns) homeBtns.append(mk('btn ghost'));
  apply();

  // 放大鏡浮層
  const ov = document.createElement('div'); ov.id = 'zoomOv';
  ov.innerHTML = '<div class="zin"><div class="zbody" id="zoomBody"></div><p class="zhint">點任何地方關閉</p></div>';
  document.body.append(ov);
  const open = html => { document.getElementById('zoomBody').innerHTML = html; ov.classList.add('on'); };
  const close = () => ov.classList.remove('on');
  ov.addEventListener('click', e => { e.stopPropagation(); close(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && ov.classList.contains('on')) { e.stopImmediatePropagation(); close(); } }, true);

  // 知識卡、建議卡、勾選題、結尾：點段落就放大
  const ZONES = '#kcBody, #fbBody, #fbTitle, #fbLaw, #fbPick, #ckResult, #endBody, #guideBody, #ckList';
  const UNITS = 'p, li, tr, h5, .law, .box, table, .ck, h3';
  document.addEventListener('click', e => {
    const zone = e.target.closest(ZONES); if (!zone) return;
    if (e.target.closest('button:not(.ck), a, input')) return;
    let u = e.target.closest(UNITS); if (!u || !zone.contains(u)) u = zone;
    if (u.tagName === 'TR') { const t = u.closest('table'); const head = t.querySelector('tr'); open('<table>' + (head && head !== u ? head.outerHTML : '') + u.outerHTML + '</table>'); }
    else if (u.tagName === 'LI') open('<ul><li>' + u.innerHTML + '</li></ul>');
    else open(u.outerHTML);
  });
  document.querySelectorAll(ZONES).forEach(z => z.classList.add('zoomable'));

  // 對話框：右上角「放大」
  const dlg = document.getElementById('dialog');
  if (dlg) {
    const b = document.createElement('button'); b.className = 'dzoom'; b.textContent = '放大';
    b.title = '把這句話放大';
    b.onclick = e => { e.stopPropagation(); const n = document.getElementById('dName').textContent; const t = document.getElementById('dText').textContent; open((n ? '<h5>' + n + '</h5>' : '') + '<p>' + t + '</p>'); };
    dlg.append(b);
  }
  // 選項：每個選項旁的「放大」
  const list = document.getElementById('chList');
  if (list) new MutationObserver(() => {
    list.querySelectorAll('.opt').forEach(o => {
      if (o.querySelector('.ozoom')) return;
      const z = document.createElement('span'); z.className = 'ozoom'; z.textContent = '放大'; z.title = '把這個選項放大';
      z.onclick = e => { e.stopPropagation(); e.preventDefault(); const c = o.cloneNode(true); c.querySelector('.ozoom')?.remove(); open('<p>' + c.innerHTML + '</p>'); };
      o.append(z);
    });
  }).observe(list, {childList: true});
})();
