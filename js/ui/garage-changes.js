// 改裝中心：跟車上現在的配備比，改了哪些、哪些是換低；還沒套用就換車的提醒；用滑鼠拖曳器材
'use strict';

/** 這輛車的現況：已採購、等著送廠的改裝也算 @param {Unit | null} u */
const garageBase = (u) => (u ? u.refitCfg || u.cfg || null : null);

/** 選項的費用 @param {any} cls @param {string} key @param {any} v */
function garTierCost(cls, key, v) {
  if (key === 'chassis') return (cls.chassis[v] || cls.chassis[1]).cost;
  const g = VEH_BODY[key] || VEH_ITEMS[key];
  return ((g && g.tiers[v]) || { cost: 0 }).cost || 0;
}
/** 選項的簡短名稱 @param {any} cls @param {string} key @param {any} v */
function garTierName(cls, key, v) {
  if (key === 'chassis') return 'Lv.' + v;
  const t = (VEH_BODY[key] || VEH_ITEMS[key]).tiers[v];
  return v === 'none' || !t ? '不裝' : t.short || t.n;
}
/**
 * 從 a 改成 b 動了哪些規格；down 表示換成比較便宜的 @param {string} code @param {any} a @param {any} b
 * @returns {{ n: string, a: string, b: string, down: boolean }[]}
 */
function garageChanges(code, a, b) {
  const cls = VEH_CLASSES[code],
    /** @type {{ n: string, a: string, b: string, down: boolean }[]} */
    out = [];
  if (!cls || !a || !b) return out;
  const add = (/** @type {string} */ key, /** @type {string} */ n, /** @type {any} */ x, /** @type {any} */ y) => {
    if (x !== y)
      out.push({
        n,
        a: garTierName(cls, key, x),
        b: garTierName(cls, key, y),
        down: garTierCost(cls, key, y) < garTierCost(cls, key, x) || (y === 'none' && x !== 'none'),
      });
  };
  if (!cls.noChassis) add('chassis', '底盤', a.body.chassis, b.body.chassis);
  for (const k of cls.bodyKeys) if (VEH_BODY[k]) add(k, VEH_BODY[k].label, a.body[k], b.body[k]);
  const tier = (/** @type {any} */ c, /** @type {string} */ k) =>
    (c.items.find((/** @type {any} */ x) => x.slot === k) || { tier: 'none' }).tier;
  for (const k of cls.itemKeys) if (VEH_ITEMS[k]) add(k, VEH_ITEMS[k].label, tier(a, k), tier(b, k));
  return out;
}
/** 頁尾的變更清單：前兩項寫出來，其餘滑過看 @param {ReturnType<typeof garageChanges>} L */
function garageChangeHTML(L) {
  if (!L.length) return '<span class="gdirty">● 只動了器材位置</span>';
  const one = (/** @type {any} */ c) => c.n + ' ' + c.a + '→' + c.b,
    dn = L.filter((c) => c.down).length;
  return (
    '<span class="gdirty" title="' +
    esc(L.map(one).join('\n')) +
    '">● 變更 ' +
    L.length +
    ' 項' +
    (dn ? '<b class="gdown">（' + dn + ' 項換低）</b>' : '') +
    '</span><span class="sub gchgs">' +
    esc(L.slice(0, 2).map(one).join('、')) +
    (L.length > 2 ? '…' : '') +
    '</span>'
  );
}
/** 單車改裝時，選項旁寫這一項要補多少；車上已經有的寫「裝備中」 @param {string} key @param {any} v @param {string} txt 平常顯示的價格 */
function garagePriceTxt(key, v, txt) {
  const u = garageCurUnit(),
    b = garageBase(u);
  if (!u || !b) return txt;
  const cls = VEH_CLASSES[u.code],
    it = b.items.find((/** @type {any} */ x) => x.slot === key),
    cur = VEH_ITEMS[key] && !VEH_BODY[key] ? (it ? it.tier : 'none') : b.body[key];
  if (cur === v) return '裝備中';
  const d = garTierCost(cls, key, v) - garTierCost(cls, key, cur);
  return d > 0 ? '+' + fmtMoney(d) : d < 0 ? '折抵 ' + fmtMoney(Math.round(-d * 0.6)) : '免費';
}

/**
 * 有還沒套用的變更就先提醒，同一顆按鈕再按一次才離開 @param {string} key 要去的地方
 * @returns {boolean} true 表示先擋下
 */
function garageHold(key) {
  if (!garageDirty() || GAR.leaveArm === key) {
    GAR.leaveArm = '';
    return false;
  }
  GAR.leaveArm = key;
  const u = garageCurUnit();
  GAR.notice = (u ? u.cs : '範本') + '的變更還沒套用：再按一次就放棄這些變更';
  garageRender();
  return true;
}
/** 把草稿改回車上（或範本）原來的樣子 */
function garageRevert() {
  garageLoadDraft();
  GAR.notice = '已復原，跟' + (GAR.mode === 'tpl' ? '儲存的範本' : '車上現在的配備') + '一樣';
  garageRender();
}
/** 只換了器材位置：不用進廠，直接改好 @param {Unit} u */
function garageRepack(u) {
  if (u.refitCfg) u.refitCfg = vehCloneCfg(GAR.draft);
  else vehApplyToUnit(u, GAR.draft);
  garageLoadDraft();
  GAR.notice = u.cs + ' 的器材櫃已照新位置擺好，不用進廠';
}

// 用滑鼠把器材拖到新位置；觸控照原本的「點器材、點空位」，才不會擋住捲動
(function () {
  const el = document.getElementById('garage');
  if (!el) return;
  /** @type {{ slot: string, b: HTMLElement, x: number, y: number, dx: number, dy: number, on: boolean } | null} */
  let D = null,
    done = 0;
  el.addEventListener('pointerdown', (e) => {
    const b = /** @type {HTMLElement | null} */ (evEl(e).closest('.gblk')),
      u = garageCurUnit();
    if (!b || e.pointerType === 'touch' || e.button || (GAR.mode === 'unit' && (!u || u.st !== 'idle'))) return;
    const cells = el.querySelector('.gcab').getBoundingClientRect(),
      r = b.getBoundingClientRect(),
      w = cells.width / vehGrid(garageCurCode(), GAR.draft.body).w;
    D = {
      slot: b.dataset.gslot,
      b,
      x: e.clientX,
      y: e.clientY,
      dx: Math.floor((e.clientX - r.left) / w),
      dy: Math.floor((e.clientY - r.top) / w),
      on: false,
    };
  });
  addEventListener('pointermove', (e) => {
    if (!D) return;
    if (!D.on && Math.hypot(e.clientX - D.x, e.clientY - D.y) < 6) return;
    if (!D.on) {
      D.on = true;
      GAR.selSlot = D.slot;
      D.b.classList.add('drag');
    }
    D.b.style.transform = 'translate(' + (e.clientX - D.x) + 'px,' + (e.clientY - D.y) + 'px)';
    const g = el.querySelector('.gcab').getBoundingClientRect(),
      G = vehGrid(garageCurCode(), GAR.draft.body),
      x = Math.floor(((e.clientX - g.left) / g.width) * G.w),
      y = Math.floor(((e.clientY - g.top) / g.height) * G.h);
    GAR.hover = x < 0 || y < 0 || x >= G.w || y >= G.h ? null : { x: x - D.dx, y: y - D.dy };
    garageHoverPaint();
  });
  addEventListener('pointerup', () => {
    const d = D;
    D = null;
    if (!d || !d.on || !garageOn) return;
    done = performance.now();
    if (GAR.hover) garagePlaceAt(GAR.hover.x, GAR.hover.y);
    GAR.hover = null;
    garageRender();
  });
  addEventListener('pointercancel', () => {
    if (D && D.on && garageOn) garageRender();
    D = null;
  });
  // 放開滑鼠後瀏覽器還會送一次點擊，不能當成取消選取
  el.addEventListener(
    'click',
    (e) => {
      if (performance.now() - done < 80) e.stopImmediatePropagation();
    },
    true,
  );
})();
