// 戰術畫面的右鍵選單（滑鼠操作）：左鍵只管選取，右鍵點空間列出選取的小組在那裡能做的事，最上面是推薦行動
'use strict';

// 屋頂分區能做的事（tacTgtOK 只看建物內的空間，屋頂另外判斷）
const TAC_MENU_RF = {
  attack: (x) => x.h > 0.03,
  extg: (x) => x.h > 0.03,
  master: (x) => x.h > 0.03,
  overhaul: (x) => !!x.emb,
  roofres: () => true,
  roof: (x, B) => x.rfKind === 'stair' && !!B.roof,
  move: () => true,
};
/** 沒有煙、沒有氣體的現場不列排煙（與下方指令列相同） */
const TAC_MENU_VENT = new Set(['vent', 'hydro', 'npv', 'ppv', 'vvent']);
/** 沒有小組做得到時不列灰字原因的指令（到處都成立，列出來只會變長） */
const TAC_MENU_MUTE = { search2: 1, hsearch: 1, gas: 1, vvent: 1, ladder: 1, master: 1, move: 1, exit: 1, confine: 1 };

/** 點道路或房間時，實際要下的指令：道路上幫浦／雲梯車移車、排煙組正壓排煙、室內小組撤出（'' 為不適用） */
/** @param {TacticalState} B @param {Squad} q @param {string} k @param {string | null} side @param {number} f */
function tacClickOrd(B, q, k, side, f) {
  if (side && k === 'guide') return k; // 引導目的地為屋外安全區（f=-1）
  // 防火巷的後門：破壞、門控與送風都走得進去
  if (side && !tacIn(q) && tacBackDoor(B, side) && (k === 'force' || k === 'dctrl' || k === 'ppv')) return k;
  if (side && B.exp[side] !== undefined && !((B.sd || {})[side] || {}).road)
    k = q.ty === 'pump' || q.vol ? 'cover' : '';
  else if (side && k !== 'truck' && k !== 'cover' && k !== 'guard' && k !== 'force' && k !== 'dctrl')
    k = tacIn(q)
      ? 'exit'
      : (q.ty === 'pump' || q.ty === 'ladder') && side !== q.tside
        ? 'truck'
        : q.ty === 'vent'
          ? 'ppv'
          : k;
  if (k === 'guard' && side) k = 'cover';
  if (k === 'cover' && !side && B.out && f >= 0) k = 'guard'; // 室外場景：點要保護的建物
  return k;
}

/** 推薦行動：這一組在這裡做得到的預設行動；做不到就改推薦移動過去，再不行就沒有（回傳 ''） */
function tacDefOrd(B, q, hit) {
  const side = hit.t === 'side' ? hit.s : null,
    f = side ? -1 : hit.f,
    c = side ? 0 : hit.c;
  const k = tacClickOrd(B, q, tacDefault(B, q, f, c), side, f);
  if (!k || (k === 'exit' && !tacIn(q))) return '';
  if (!tacMenuWhy(B, q, k, hit)) return k;
  return !side && k !== 'move' && tacMenuWhy(B, q, 'move', hit) === '' ? 'move' : '';
}

/** 選取的各組在這裡的推薦行動代碼（去掉重複與沒事可做的） */
const tacDefKeys = (B, qs, hit) => [...new Set(qs.map((q) => tacDefOrd(B, q, hit)).filter(Boolean))];

/** 這一組能不能在這裡做這件事：null 表示這裡不需要，'' 表示可以，其餘為原因 */
function tacMenuWhy(B, q, k, hit) {
  if (hit.t === 'sq' || k === 'ask') return null;
  if (TAC_MENU_VENT.has(k) && !tacCmdRel(B, k)) return null;
  if (hit.t === 'side') {
    const s = hit.s;
    const ent = B.ents.find((e) => e.side === s);
    if (k === 'exit') return tacIn(q) ? tacOrdWhy(B, q, k) : null;
    if (k === 'truck')
      return (q.ty === 'pump' || q.ty === 'ladder') && B.sd[s].road && (s !== q.tside || tacRsOn(B))
        ? tacOrdWhy(B, q, k)
        : null;
    if (k === 'cover')
      return B.exp[s] === undefined || (q.ty !== 'pump' && !q.vol)
        ? null
        : tacIn(q)
          ? '人員在室內'
          : tacOrdWhy(B, q, k);
    if (k === 'ppv') return q.ty === 'vent' && !tacIn(q) && ent ? tacOrdWhy(B, q, k) : null;
    if (k === 'force' || k === 'dctrl') {
      if (!ent || ent.free || B.openPerim || (k === 'force' ? !ent.lock : ent.gate || (!ent.lock && ent.open)))
        return null;
      return tacOrdWhy(B, q, k) || tacRefuse(B, q, k);
    }
    return null;
  }
  const { f, c } = hit,
    x = tacCel(B, f, c);
  if (k === 'exit') return tacIn(q) ? tacOrdWhy(B, q, k) : null;
  if (k === 'guide') return hit.t === 'psychAct' ? tacOrdWhy(B, q, k) : null;
  if (!x) return null; // 點到屋外的家屬、員警（f=-1）：那裡沒有房間，只能引導或撤出
  if (f >= B.F) {
    if (!TAC_MENU_RF[k] || !TAC_MENU_RF[k](x, B)) return null;
  } else if (k === 'roof' || k === 'roofres') {
    if (f !== B.F - 1 || !tacStair(B, c) || (k === 'roof' && !B.roof)) return null;
  } else if (k !== 'move' && (!TAC_NEEDT[k] || !tacTgtOK(B, q, k === 'hsearch' ? 'search' : k, f, c))) return null;
  // 這幾項有自己的目標判斷（tacTgtOK 已經看過）
  if (k === 'dcool' || k === 'veis' || k === 'pitchlad' || k === 'aeriallad') return tacOrdWhy(B, q, k);
  const ck = k === 'cover' && B.out ? 'guard' : k;
  return tacOrdWhy(B, q, k) || tacCan(B, q, ck, f, c) || tacRefuse(B, q, ck, f, c);
}

/** 選單內容：可以做的（依指令表順序分類）與這裡需要、但選取的小組做不到的 */
function tacMenuList(B, qs, hit) {
  /** @type {Array<{ g: string, k: string, n: number }>} */
  const can = [];
  /** @type {Array<{ k: string, why: string }>} */
  const no = [];
  for (const [g, os] of TAC_GRP)
    for (const [k] of os) {
      let n = 0,
        why = '';
      for (const q of qs) {
        const w = tacMenuWhy(B, q, k, hit);
        if (w === '') n++;
        else if (w && !why) why = w.replace(/^拒絕：/, '');
      }
      if (n) can.push({ g, k, n });
      else if (why && !TAC_MENU_MUTE[k]) no.push({ k, why });
    }
  return { can, no };
}

/** 不用選地點的指令（RIT、佔水、換裝…）中，選取的小組現在能做的 @returns {Array<{ k: string, n: number }>} */
function tacMenuNow(B, qs) {
  /** @type {Array<{ k: string, n: number }>} */
  const L = [];
  for (const [k] of TAC_ORD) {
    if (TAC_NEEDT[k] || k === 'exit' || k === 'duo' || !tacCmdRel(B, k)) continue;
    const n = qs.filter((q) => !tacOrdWhy(B, q, k)).length;
    if (n) L.push({ k, n });
  }
  return L;
}

const tacMenuEl = document.createElement('div');
tacMenuEl.id = 'tacMenu';
tacMenuEl.hidden = true;
tacMenuEl.setAttribute('role', 'menu');
document.body.appendChild(tacMenuEl);
/** 開啟中的選單：目標與點擊位置（畫布座標，破門要看點在哪扇門旁） @type {any} */
let tacMenuAt = null;

/** 關閉選單；原本就沒開回傳 false */
function tacMenuClose() {
  if (!tacMenuAt) return false;
  tacMenuAt = null;
  clearTimeout(tacSubT);
  TAC.mnu = null;
  tacMenuEl.hidden = true;
  return true;
}

function tacMenuHTML(B, qs, hit) {
  if (hit.t === 'civ') return tacAskMenuHTML(B, qs, hit.id);
  if (hit.t === 'door') return tacDrMenu(B, qs, hit);
  const side = hit.t === 'side' ? hit.s : null,
    self = hit.t === 'sq',
    f = side ? -1 : hit.f,
    c = side ? 0 : hit.c;
  const item = (a, em, n, x, cls) =>
    '<button role="menuitem" data-tmenu="' +
    a +
    '"' +
    (cls ? ' class="' + cls + '"' : '') +
    '><i class="emo">' +
    em +
    '</i><span>' +
    n +
    '</span>' +
    (x ? '<small>' + x + '</small>' : '') +
    '</button>';
  let h =
    '<div class="tmn-t"><b>' +
    esc(self ? '小組指令' : side ? TAC_SDN[side] + '側 ' + B.sd[side].nm : tacNm(B, f, c)) +
    '</b><span>' +
    (!qs.length ? '未選小組' : qs.length > 1 ? qs.length + ' 組' : esc(qs[0].cs)) +
    '</span></div>';
  // 同一處已經有人在做、或一次派好幾組：先說再派有沒有幫助
  const team = (/** @type {string} */ k) => (self ? null : tacTeamHint(B, qs, k, f, c, side)),
    teamTx = (/** @type {string} */ k) => {
      const t = team(k);
      return t ? '<b class="' + (t.full ? 'tmn-full' : 'tmn-more') + '">' + t.tx + '</b>' : '';
    };
  /** @param {{ k: string, n: number }} o */
  const ordItem = (o) => {
    const od = TAC_ORD.find((y) => y[0] === o.k) || [];
    return item(
      o.k,
      TAC_EMO[o.k] || '',
      esc((tacAltN(B, o.k) || [od[1]])[0] || o.k),
      (qs.length > 1 && o.n < qs.length ? o.n + '/' + qs.length + ' 組 ' : '') + (teamTx(o.k) || od[2] || ''),
      '',
    );
  };
  // 同一類有兩項以上就收成子選單，只有一項直接列出
  const sub = (/** @type {string} */ n, /** @type {string} */ body) =>
    '<div class="tmn-s"><button role="menuitem" aria-haspopup="menu" data-tsub="1"><span>' +
    n +
    '</span><small>▸</small></button><div class="tmn-fly" role="menu">' +
    body +
    '</div></div>';
  /** @param {Array<{ k: string, n: number }>} L */
  const groups = (L) =>
    TAC_GRP.map(([g, os]) => {
      const a = L.filter((o) => os.some((x) => x[0] === o.k));
      return a.length > 1 ? sub(g, a.map(ordItem).join('')) : a.map(ordItem).join('');
    }).join('');
  const now = qs.length ? tacMenuNow(B, qs) : [];
  // 救護組分頭：直接列出另一個人能做的事
  const duo = side || f >= B.F ? '' : tacDuoMenu(B, qs, hit).map((j) => item('duo:' + esc(j.v), j.e, '一人' + esc(j.n), '分頭', '')).join(''); // prettier-ignore
  if (self) {
    const nIn = qs.filter((q) => tacIn(q) && !tacOrdWhy(B, q, 'exit')).length;
    if (nIn) now.push({ k: 'exit', n: nIn });
    return now.length || duo
      ? h + duo + groups(now)
      : h + '<div class="tmn-no">現在沒有不用選地點的指令；右鍵點房間或道路可以下令</div>';
  }
  if (!qs.length) return h + duo + '<div class="tmn-no">先左鍵點選小組，再右鍵點空間下令</div>';
  const L = tacMenuList(B, qs, hit);
  // 各組推薦的事不同時，一個按鈕讓各組各做各的
  const ks = tacDefKeys(B, qs, hit),
    one = ks.length === 1 ? ks[0] : '',
    dn = one ? tacTN(B, one) || one : ks.length ? '各組自動判斷' : '';
  if (dn) h += item('def', TAC_EMO[one] || '▶', esc(dn), (one && teamTx(one)) || '推薦', 'def');
  h += duo;
  // 推薦的那一項已經在最上面，分類裡不重複
  /** @type {Array<{ k: string, n: number }>} */
  const can = L.can.filter((o) => !(o.k === one && o.n === qs.length));
  h += groups(can.concat(now.filter((o) => !L.can.some((x) => x.k === o.k))));
  if (!dn && !L.can.length) h += '<div class="tmn-no">這一組在這裡沒有可做的事</div>';
  if (L.no.length) {
    // 原因相同的併成一行
    /** @type {Map<string, string[]>} */
    const by = new Map();
    for (const o of L.no) by.set(o.why, (by.get(o.why) || []).concat(tacTN(B, o.k) || o.k));
    h += sub(
      '現在做不到',
      [...by]
        .map(([w, ns]) => '<div class="tmn-no"><b>' + esc(ns.join('、')) + '</b><br>' + esc(w) + '</div>')
        .join(''),
    );
  }
  return h;
}

/** 在滑鼠位置開啟選單 @param {any} inc @param {any} hit @param {{ clientX: number, clientY: number }} e @param {number} x @param {number} y */
function tacMenuOpen(inc, hit, e, x, y) {
  const B = inc.tac;
  if (hit.c !== undefined && hit.f >= 0 && (!B.L.N[hit.c] || !tacCel(B, hit.f, hit.c))) return; // 剛換案件，畫面還是上一張平面圖
  const spot = hit.t === 'door' ? tacSpotAt(x, y) : null;
  tacMenuAt = {
    id: inc.id,
    B,
    hit: Object.assign({}, hit),
    x,
    y,
    at: { clientX: e.clientX, clientY: e.clientY },
    room: spot && spot.t === 'cell' ? spot.c : hit.c,
  };
  TAC.ord = null;
  TAC.guideTgt = null;
  TAC.pin = null;
  TAC.hov = null;
  TAC.mnu = hit.t === 'side' || hit.t === 'sq' || hit.t === 'civ' || hit.t === 'door' ? null : { f: hit.f, c: hit.c };
  tacMenuEl.innerHTML = tacMenuHTML(B, tacSelList(B), hit);
  tacMenuEl.hidden = false;
  tacMenuFit(e.clientX + 2, e.clientY + 2);
}

/** 靠近邊緣時往回收，不超出畫面 */
function tacMenuFit(x, y) {
  const w = tacMenuEl.offsetWidth,
    h = tacMenuEl.offsetHeight;
  tacMenuEl.style.left = Math.max(4, Math.min(x, innerWidth - w - 4)) + 'px';
  tacMenuEl.style.top = Math.max(4, Math.min(y, innerHeight - h - 4)) + 'px';
}

/** 選了一項 @param {string} k */
function tacMenuPick(k) {
  const M = tacMenuAt;
  tacMenuClose();
  const inc = findInc(TAC.id);
  if (!M || !inc || inc.id !== M.id || inc.tac !== M.B) return;
  msg = '';
  if (M.hit.t === 'civ') tacAskGo(inc, M.B, M.hit.id, k);
  else if (k === 'door:room') {
    tacMenuOpen(inc, { t: 'cell', f: M.hit.f, c: M.room }, M.at, M.x, M.y);
    return;
  } else if (k.startsWith('door:')) tacDrGo(inc, M.B, k.slice(5), M.hit);
  else if (k.startsWith('duo:')) tacDuoPick(inc, M.B, k.slice(4));
  else if (k !== 'def' && !TAC_NEEDT[k] && !(k === 'ppv' && M.hit.t === 'side')) tacCmd(k);
  else {
    TAC.ord = k === 'def' ? null : k;
    tacClick(inc, M.B, M.hit, M.x, M.y);
  }
  tTopH = tWarnH = tBotH = tSideH = '';
  tacUI();
}

tacMenuEl.addEventListener('click', (e) => {
  const b = evEl(e).closest('[data-tmenu]');
  if (b) tacMenuPick(b.dataset.tmenu);
});
// 子選單：滑到分類上展開；稍等一下才換，斜著移到子選單時不會被中間的分類搶走
let tacSubT = 0;
/** @param {HTMLElement | null} el */
function tacSubOpen(el) {
  clearTimeout(tacSubT);
  for (const x of tacMenuEl.querySelectorAll('.tmn-s.on')) if (x !== el) x.classList.remove('on');
  if (!el || el.classList.contains('on')) return;
  el.classList.add('on');
  const fly = /** @type {HTMLElement} */ (el.lastElementChild);
  // 右邊放不下改開在左邊，下面放不下往上移
  fly.classList.remove('lft');
  fly.style.top = '-6px';
  if (fly.getBoundingClientRect().right > innerWidth - 4) fly.classList.add('lft');
  const over = fly.getBoundingClientRect().bottom - (innerHeight - 4);
  if (over > 0) fly.style.top = -6 - over + 'px';
}
tacMenuEl.addEventListener('mouseover', (e) => {
  const el = /** @type {HTMLElement | null} */ (evEl(e).closest('.tmn-s'));
  clearTimeout(tacSubT);
  if (el && el.classList.contains('on')) return;
  if (!el && !evEl(e).closest('button')) return;
  tacSubT = window.setTimeout(() => tacSubOpen(el), tacMenuEl.querySelector('.tmn-s.on') ? 160 : 40);
});
tacMenuEl.addEventListener('click', (e) => {
  const b = evEl(e).closest('[data-tsub]');
  if (b) tacSubOpen(/** @type {HTMLElement} */ (b.parentElement));
});
tacMenuEl.addEventListener('contextmenu', (e) => e.preventDefault());
// 點選單以外的地方就關閉（畫布上的點擊由 tac-input.js 處理：只關選單，不下令）
document.addEventListener(
  'pointerdown',
  (e) => {
    if (tacMenuAt && e.target !== tcv && !tacMenuEl.contains(/** @type {Node} */ (e.target))) tacMenuClose();
  },
  true,
);
window.addEventListener('blur', () => tacMenuClose());
window.addEventListener('resize', () => tacMenuClose());
// 在看板的小組牌上按右鍵：列出這一組不用選地點的指令
domEl('tacBot').addEventListener('contextmenu', (e) => {
  const b = evEl(e).closest('[data-tsq]'),
    inc = findInc(TAC.id);
  if (!b || !inc || !inc.tac || TAC.touch) return;
  e.preventDefault();
  const q = inc.tac.sq.find((x) => String(x.u) === b.dataset.tsq);
  if (!q) return;
  if (!tacSelList(inc.tac).includes(q)) tacSel(inc.tac, q.u);
  tacMenuOpen(inc, { t: 'sq' }, e, 0, 0);
  tBotH = '';
  tacUI();
});

// ── 下方指令列：用滑鼠時右鍵選單已經涵蓋，預設收合；觸控沒有右鍵，一律顯示 ──
const TAC_BAR_KEY = 'hcfb.tac.cmdbar';
let tacBarOpen = false;
try {
  tacBarOpen = localStorage.getItem(TAC_BAR_KEY) === 'on';
} catch {}
const tacBarMouse = () =>
  !isPhone() &&
  !TAC.touch &&
  typeof matchMedia === 'function' &&
  matchMedia('(hover:hover) and (pointer:fine)').matches;
const tacBarHidden = () => !tacBarOpen && tacBarMouse();
function tacBarToggle() {
  tacBarOpen = !tacBarOpen;
  try {
    localStorage.setItem(TAC_BAR_KEY, tacBarOpen ? 'on' : 'off');
  } catch {}
  tBotH = '';
  tacUI();
}
