// 局本部全車系客製化改裝中心 UI：6 大類別分頁、20 車系範本＋單車獨立改裝、2D 器材櫃網格、純升級 2 欄版面與 Lv.0~3 即時預覽
'use strict';
let garageOn = false;
const GAR = {
  mode: 'unit', // 'tpl' 車種範本 | 'unit' 單車獨立改裝 | 'donate' 民間捐贈規劃交車
  cat: 'fire', // 當前分類頁籤：VEH_CATS[*].id
  cls: '11', // 範本編輯中之車種代碼
  unitId: null, // 單車改裝中之車輛 ID
  donId: null, // 捐贈模式中之捐贈案 ID
  donCode: '91', // 捐贈模式中目前選取車種
  donSt: 0, // 捐贈模式中目前選取配屬分隊索引
  filter: 'all', // 單車清單於當前分類內的車種篩選：'all' | code
  draft: null, // 當前編輯草稿（VehicleConfig）
  selSlot: null, // 目前在器材櫃中選取的裝備槽位鍵值（可點格移動或旋轉）
  hover: null, // {x,y} 網格預覽座標
  prevLv0: false, // 預覽區是否切換檢視 Lv.0（訓練中心舊塗裝）對照
  notice: '', // 操作回饋訊息
};

function garageCatOf(code) {
  const c = VEH_CLASSES[code];
  return c && c.cat ? c.cat : 'fire';
}

function garageCatCodes(cat) {
  return VEH_CLASS_CODES.filter((c) => VEH_CLASSES[c].cat === cat);
}

function garageOwnedUnits(code, cat) {
  return S.units.filter(
    (u) =>
      !u.ma &&
      !u.trainee &&
      !u.gone &&
      vehSupports(u.code) &&
      (!code || u.code === code) &&
      (!cat || VEH_CLASSES[u.code].cat === cat),
  );
}

function garageCurDon() {
  if (GAR.mode !== 'donate') return null;
  return (S.donations || []).find((d) => d.id === GAR.donId) || null;
}

function garageCurUnit() {
  if (GAR.mode !== 'unit') return null;
  return S.units.find((u) => u.id === GAR.unitId && !u.gone && vehSupports(u.code)) || null;
}

function garageCurCode() {
  if (GAR.mode === 'donate') return vehSupports(GAR.donCode) ? GAR.donCode : '91';
  const u = garageCurUnit();
  return u ? u.code : vehSupports(GAR.cls) ? GAR.cls : '11';
}

function garageLoadDraft() {
  GAR.selSlot = null;
  GAR.hover = null;
  GAR.prevLv0 = false;
  if (GAR.mode === 'donate') {
    const don = garageCurDon();
    if (don) {
      const code = don.fixedCode || GAR.donCode || don.allowCodes[0];
      GAR.donCode = vehSupports(code) ? code : '91';
      const sts = econDonationStations(GAR.donCode);
      GAR.donSt = don.fixedSt != null ? don.fixedSt : sts.includes(GAR.donSt) ? GAR.donSt : sts[0] || 0;
      GAR.cls = GAR.donCode;
      GAR.cat = garageCatOf(GAR.donCode);
      GAR.draft = vehFactoryCfg(GAR.donCode, false);
      return;
    }
  }
  if (GAR.mode === 'unit') {
    const u = garageCurUnit();
    if (u) {
      if (!u.cfg) vehInitUnit(u, false, !!u.cafs);
      GAR.cls = u.code;
      GAR.cat = garageCatOf(u.code);
      GAR.draft = vehCloneCfg(u.cfg);
      return;
    }
  }
  GAR.cat = garageCatOf(GAR.cls);
  GAR.draft = vehGetTemplate(GAR.cls);
}

function garageOpen(opt) {
  const o = opt || {};
  GAR.notice = '';
  GAR.prevLv0 = false;
  GAR.closeArm = false;
  if (o.mode === 'donate' && o.donId) {
    const don = (S.donations || []).find((d) => d.id === o.donId);
    if (!don) {
      msg = '找不到該筆捐贈案';
      return;
    }
    GAR.mode = 'donate';
    GAR.donId = don.id;
    GAR.donCode = don.fixedCode || don.pickCode || don.allowCodes[0];
    const sts = econDonationStations(GAR.donCode);
    GAR.donSt = don.fixedSt != null ? don.fixedSt : sts.includes(don.pickSt) ? don.pickSt : sts[0] || 0;
    GAR.cls = GAR.donCode;
    GAR.cat = garageCatOf(GAR.donCode);
  } else if (o.unitId) {
    const u = S.units.find((x) => x.id === o.unitId && !x.gone && vehSupports(x.code));
    if (u) {
      GAR.mode = 'unit';
      GAR.unitId = u.id;
      GAR.cls = u.code;
      GAR.cat = garageCatOf(u.code);
      GAR.filter = 'all';
    }
  } else if (o.mode === 'tpl') {
    GAR.mode = 'tpl';
    if (o.cls && vehSupports(o.cls)) {
      GAR.cls = o.cls;
      GAR.cat = garageCatOf(o.cls);
    }
  } else {
    if (GAR.mode === 'donate') GAR.mode = 'unit';
    const own = garageOwnedUnits();
    if (!GAR.unitId && own.length) {
      GAR.unitId = own[0].id;
      GAR.cat = garageCatOf(own[0].code);
    }
    if (GAR.mode === 'unit' && !garageCurUnit()) {
      if (own.length) {
        GAR.unitId = own[0].id;
        GAR.cat = garageCatOf(own[0].code);
      } else GAR.mode = 'tpl';
    }
  }
  garageLoadDraft();
  garageOn = true;
  garageRender();
}

// 草稿是否有尚未套用（單車）或尚未儲存（範本）的變更
function garageDirty() {
  if (!garageOn || !GAR.draft || GAR.mode === 'donate') return false;
  if (GAR.mode === 'tpl') return !vehSameCfg(vehGetTemplate(GAR.cls), GAR.draft);
  const u = garageCurUnit();
  return !!(u && u.st === 'idle' && u.cfg && !vehSameCfg(u.cfg, GAR.draft));
}
// 關閉前若有未套用變更，第一次只提示，再按一次才放棄
function garageTryClose() {
  if (garageDirty() && !GAR.closeArm) {
    GAR.closeArm = true;
    GAR.notice = '尚有未套用的改裝變更：再按一次「關閉」（或 Esc）將放棄這些變更';
    garageRender();
    return;
  }
  garageClose();
}
function garageClose() {
  garageOn = false;
  GAR.hover = null;
  GAR.closeArm = false;
  const el = document.getElementById('garage');
  if (el) el.classList.remove('open');
  // 立即更新頂欄「管理中暫停」標示
  dirty();
}

// 嘗試移動或放置選定器材至 (gx, gy)；若點到靠邊格位自動往內對齊
function garagePlaceAt(gx, gy) {
  if (!GAR.selSlot || !GAR.draft) return;
  const code = garageCurCode(),
    cls = VEH_CLASSES[code];
  if (cls.noGrid) return;
  const it = GAR.draft.items.find((x) => x.slot === GAR.selSlot);
  if (!it) return;
  const d = vehItemDim(it.slot, it.tier, it.rot);
  if (!d.w || !d.h) return;
  const cx = Math.max(0, Math.min(vehGrid(code, GAR.draft.body).w - d.w, gx));
  const cy = Math.max(0, Math.min(vehGrid(code, GAR.draft.body).h - d.h, gy));
  if (vehCanPlace(code, GAR.draft.items, it.slot, it.tier, cx, cy, it.rot, it.slot, GAR.draft.body)) {
    it.x = cx;
    it.y = cy;
    GAR.notice = '';
  } else if (vehCanPlace(code, GAR.draft.items, it.slot, it.tier, gx, gy, it.rot, it.slot, GAR.draft.body)) {
    it.x = gx;
    it.y = gy;
    GAR.notice = '';
  } else {
    GAR.notice = '該位置與其他器材重疊或超出器材櫃範圍，可按 R 旋轉方向或點擊「自動排櫃」';
  }
}

// 旋轉當前選取之器材（優先原地旋轉，若碰壁自動微調或尋找空位）
function garageRotateSel() {
  if (!GAR.selSlot || !GAR.draft) return;
  const code = garageCurCode(),
    cls = VEH_CLASSES[code];
  if (cls.noGrid) return;
  const it = GAR.draft.items.find((x) => x.slot === GAR.selSlot);
  if (!it) return;
  const d0 = vehItemDim(it.slot, it.tier, 0);
  if (d0.w === d0.h) {
    GAR.notice = VEH_ITEMS[it.slot].label + '為正方形（' + d0.w + '×' + d0.h + '），旋轉不改變佔格';
    garageRender();
    return;
  }
  const nr = it.rot ? 0 : 1;
  if (it.x < 0 || it.y < 0) {
    it.rot = nr;
    GAR.notice = '';
    garageRender();
    return;
  }
  const d1 = vehItemDim(it.slot, it.tier, nr);
  const cx = Math.max(0, Math.min(vehGrid(code, GAR.draft.body).w - d1.w, it.x));
  const cy = Math.max(0, Math.min(vehGrid(code, GAR.draft.body).h - d1.h, it.y));
  if (vehCanPlace(code, GAR.draft.items, it.slot, it.tier, cx, cy, nr, it.slot, GAR.draft.body)) {
    it.x = cx;
    it.y = cy;
    it.rot = nr;
    GAR.notice = '';
  } else {
    const sp = vehFindSpot(code, GAR.draft.items, it.slot, it.tier, nr, it.slot, GAR.draft.body);
    if (sp && sp.rot === nr) {
      it.x = sp.x;
      it.y = sp.y;
      it.rot = nr;
      GAR.notice = '已自動移至鄰近空位並旋轉 90°';
    } else {
      GAR.notice = '周圍空間不足以旋轉 90°，請先移開鄰近器材或點擊「自動排櫃」';
    }
  }
  garageRender();
}

function garageSetItemTier(slot, tier) {
  if (!GAR.draft) return;
  const code = garageCurCode();
  const idx = GAR.draft.items.findIndex((x) => x.slot === slot);
  if (tier === 'none') {
    if (vehItemReq(code, slot)) return;
    if (idx >= 0) GAR.draft.items.splice(idx, 1);
    if (GAR.selSlot === slot) GAR.selSlot = null;
    GAR.notice = '';
    return;
  }
  if (idx >= 0) {
    const it = GAR.draft.items[idx];
    it.tier = tier;
    if (
      it.x >= 0 &&
      it.y >= 0 &&
      vehCanPlace(code, GAR.draft.items, slot, tier, it.x, it.y, it.rot, slot, GAR.draft.body)
    ) {
      GAR.selSlot = slot;
      GAR.notice = '';
      return;
    }
    const sp = vehFindSpot(code, GAR.draft.items, slot, tier, it.rot, slot, GAR.draft.body);
    if (sp) {
      it.x = sp.x;
      it.y = sp.y;
      it.rot = sp.rot;
      GAR.selSlot = slot;
      GAR.notice = '';
    } else {
      it.x = -1;
      it.y = -1;
      GAR.selSlot = slot;
      GAR.notice = '器材櫃空間不足，已移至暫放區，請重新排位或精簡其他器材';
    }
  } else {
    const sp = vehFindSpot(code, GAR.draft.items, slot, tier, 0, null, GAR.draft.body);
    const ni = sp ? { slot, tier, x: sp.x, y: sp.y, rot: sp.rot } : { slot, tier, x: -1, y: -1, rot: 0 };
    GAR.draft.items.push(ni);
    GAR.selSlot = slot;
    GAR.notice = sp ? '' : '器材櫃目前無空位，已置於暫放區，請按 R 旋轉或調整現有器材位置';
  }
}

function garageBatchStats(code, cfg) {
  const list = garageOwnedUnits(code);
  const idle = list.filter((u) => u.st === 'idle');
  let diffN = 0,
    busyN = 0,
    totCost = 0;
  // 待命車馬上送保養廠；出勤或報停中的車也一併採購，回到待命後自動送廠施工
  for (const u of list) {
    if (!u.cfg) vehInitUnit(u, false, !!u.cafs);
    const want = u.refitCfg || u.cfg;
    if (!vehSameCfg(want, cfg)) {
      diffN++;
      if (u.st !== 'idle') busyN++;
      totCost += vehDiffCost(code, want, cfg);
    }
  }
  return { tot: list.length, idleN: idle.length, diffN, busyN, totCost };
}

function garageUnitSummary(x) {
  if (!x.cfg) vehInitUnit(x, false, !!x.cafs);
  const cls = VEH_CLASSES[x.code],
    b = x.cfg.body,
    st = x.vstats || {},
    sum = [];
  if (!cls.noChassis && b.chassis !== 1) sum.push('Lv.' + b.chassis);
  if (b.pump === 'elec_ctrl') sum.push('穩壓');
  if (b.foam === 'cafs' || b.foam57 === 'cafs_hi' || b.robonoz === 'cafs') sum.push('CAFS');
  else if (b.foam === 'foam') sum.push('泡沫');
  if (b.foamliq_chem === 'f3' || b.foamliq_cafs === 'f3') sum.push('F3');
  else if (b.foamliq_chem === 'arafff') sum.push('AR-AFFF');
  if (b.ladder11 === 'fg3') sum.push('絕緣3節梯');
  else if (b.ladder16 === 'fg2') sum.push('絕緣2節梯');
  if (b.lad21) sum.push(b.lad21 + 'm');
  if (b.lad31) sum.push(b.lad31 + 'm');
  if (b.ladnozzle === 'curtain') sum.push('水簾');
  if (b.arff_turret === 'hret') sum.push('穿刺臂');
  if (b.comp === 'digital') sum.push('數位空壓');
  else if (b.comp === 'elec') sum.push('電動空壓');
  if (b.stretcher === 'elec_lift') sum.push('電擔＋舉升');
  else if (b.stretcher === 'elec') sum.push('電擔');
  if (b.stairchair === 'crawler') sum.push('爬梯機');
  if (b.bus_lift === 'hyd_lift') sum.push('尾門舉升');
  if (b.bus_ac === 'neg_iso') sum.push('負壓空調');
  if (b.bus_o2 === 'manifold') sum.push('集中供氧');
  if (b.medtent === 'neg_tent') sum.push('負壓帳');
  else if (b.medtent === 'tent') sum.push('醫療帳');
  if (b.fan75 === 'mistcannon') sum.push('水霧排煙砲');
  else if (b.fan75 === 'hiflow') sum.push('高風量');
  if (b.det75 === 'pid') sum.push('PID');
  if (b.decon_sys === 'heated_tent') sum.push('加溫除污');
  if (b.cmdmcv === 'wall') sum.push('螢幕牆');
  else if (b.cmd41 === 'tele' || b.cmdmcv === 'tele') sum.push('遙測站');
  if (b.satcom === 'sat') sum.push('衛星');
  else if (b.radio === 'repeater' || b.cmdradio === 'dual_hi') sum.push('中繼');
  if (b.winch === 'elec') sum.push('電絞盤');
  if (b.boatprop === 'jet') sum.push('噴流');
  if (b.robomod === 'sensor') sum.push('高解感測');
  else if (b.robomod === 'endure') sum.push('高續航');
  if (b.robofront === 'plow') sum.push('推鏟');
  else if (b.robofront === 'micro_mist') sum.push('水霧排煙');
  if (b.robocomm === 'lidar_hop') sum.push('光達中繼');
  if (st.cpapOn) sum.push('CPAP');
  if (st.spineVac) sum.push('抽吸擔架');
  if (st.standoffSpec) sum.push('遙測光譜');
  else if (st.identMult > 1.5) sum.push('FTIR');
  if (st.liftAuto) sum.push('自動頂舉');
  if (st.ropeElec) sum.push('電動上升器');
  if (st.lucasOn) sum.push('LUCAS');
  if (st.bloodOn) sum.push('全血');
  else if (st.istatOn) sum.push('i-STAT');
  if (st.traumaTac) sum.push('戰術創傷');
  if (st.warmthLv >= 3) sum.push('鋁毯烤燈');
  if (st.hasAed) sum.push('AED');
  if (st.rtfArmor > 0) sum.push('RTF甲');
  if (st.safetyTier === 'adas_pro') sum.push('V2X防撞');
  else if (st.safetyTier === 'adas') sum.push('AEB環景');
  return sum.slice(0, 3).join(' · ');
}

function garageDrawPreview() {
  const cv = /** @type {HTMLCanvasElement} */ (document.getElementById('garPrev'));
  if (!cv || !GAR.draft) return;
  const ctx = cv.getContext('2d');
  if (!ctx) return;
  const code = garageCurCode(),
    cls = VEH_CLASSES[code],
    ev = vehEval(code, GAR.draft);
  const W = cv.width,
    H = cv.height;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#101419';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(255,255,255,.05)';
  ctx.lineWidth = 1;
  for (let x = 16; x < W; x += 16) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
  for (let y = 12; y < H; y += 12) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
  const fakeU = {
    id: 1,
    code,
    trainee: !cls.noLvVisual && GAR.prevLv0 ? 1 : 0,
    cfg: GAR.draft,
    vstats: ev ? ev.stats : null,
    cafs: ev && ev.stats.cafs ? 1 : 0,
    foamSys: ev && ev.stats.foamSys ? 1 : 0,
  };
  const scale =
    code === '履'
      ? 26
      : code === '91' || code === '41' || code === '43' || code === '警'
        ? 17
        : code === '16' || code === '艇'
          ? 16.5
          : code === '95'
            ? 11.8
            : 13.5;
  const [vL, vW] = tacVehDim(code, scale, 26, fakeU);
  ctx.save();
  ctx.translate(W / 2, H / 2);
  tacVeh(ctx, fakeU, S.t || 0, Math.min(W - 24, vL), Math.min(H - 14, vW), 0.2);
  ctx.restore();
}

function garageRender() {
  const el = document.getElementById('garage');
  if (!el) return;
  el.classList.toggle('open', garageOn);
  if (garageOn) {
    // 重畫會讓每一欄捲回最上面：同一輛車（範本）保留捲動位置；換車時只保留車輛清單
    const key = [GAR.mode, GAR.cat, GAR.cls, GAR.unitId, GAR.donId, GAR.donCode].join(),
      same = key === garScrKey,
      top = GAR_SCR.map((q) => {
        const b = el.querySelector(q);
        return b && (same || q === '.gulist') ? [b.scrollTop, b.scrollLeft] : [0, 0];
      });
    garScrKey = key;
    el.innerHTML = garageHTML();
    GAR_SCR.forEach((q, i) => {
      const b = el.querySelector(q);
      if (b) [b.scrollTop, b.scrollLeft] = top[i];
    });
    garageDrawPreview();
  }
}
/** 改裝頁裡會捲動的欄位 */
const GAR_SCR = ['.gbox', '.gbody', '.gleft', '.gmid', '.gright', '.gulist', '.gcatbar'];
let garScrKey = '';

(function () {
  const el = document.getElementById('garage');
  if (!el) return;
  el.addEventListener('pointerover', (e) => {
    if (!garageOn || !GAR.selSlot) return;
    const c = evEl(e).closest('[data-gcell]');
    if (!c) return;
    const [x, y] = c.dataset.gcell.split(',').map(Number);
    if (!GAR.hover || GAR.hover.x !== x || GAR.hover.y !== y) {
      GAR.hover = { x, y };
      garageHoverPaint();
    }
  });
  el.addEventListener('pointerleave', () => {
    if (GAR.hover) {
      GAR.hover = null;
      if (garageOn) garageHoverPaint();
    }
  });
  el.addEventListener('click', (e) => {
    if (e.target === el) {
      garageTryClose();
      return;
    }
    const b = evEl(e).closest(
      '[data-mgmtrun],[data-gclose],[data-gcat],[data-gmode],[data-gcls],[data-gunit],[data-gfilt],[data-gauto],[data-gbody],[data-gitem],[data-gcell],[data-gslot],[data-gact],[data-gdoncode],[data-gdonst]',
    );
    if (!b) return;
    const D = b.dataset;
    if (D.gclose) {
      garageTryClose();
      return;
    }
    GAR.closeArm = false;
    if (D.mgmtrun) return; // 由 main.js 的全域點擊處理切換，避免重複觸發
    if (D.gdoncode) {
      const don = garageCurDon();
      if (don && !don.fixedCode && don.allowCodes.includes(D.gdoncode)) {
        GAR.donCode = D.gdoncode;
        GAR.notice = '';
        const sts = econDonationStations(GAR.donCode);
        if (don.fixedSt == null && !sts.includes(GAR.donSt)) GAR.donSt = sts[0] || 0;
        garageLoadDraft();
        garageRender();
      }
      return;
    }
    if (D.gdonst) {
      const don = garageCurDon();
      if (don && don.fixedSt == null) {
        GAR.donSt = +D.gdonst;
        GAR.notice = '';
        garageRender();
      }
      return;
    }
    if (D.gcat) {
      GAR.cat = D.gcat;
      GAR.filter = 'all';
      GAR.notice = '';
      GAR.prevLv0 = false;
      const cc = garageCatCodes(GAR.cat);
      if (GAR.mode === 'tpl') {
        if (!cc.includes(GAR.cls) && cc.length) GAR.cls = cc[0];
      } else {
        const own = garageOwnedUnits(null, GAR.cat);
        if (own.length) {
          GAR.unitId = own[0].id;
          GAR.cls = own[0].code;
        } else {
          GAR.unitId = null;
          if (cc.length) GAR.cls = cc[0];
        }
      }
      garageLoadDraft();
      garageRender();
      return;
    }
    if (D.gmode) {
      GAR.mode = D.gmode;
      GAR.notice = '';
      GAR.prevLv0 = false;
      if (GAR.mode === 'unit') {
        const ownCat = garageOwnedUnits(null, GAR.cat);
        if (!garageCurUnit() || garageCatOf(garageCurUnit().code) !== GAR.cat) {
          const pickU = ownCat[0] || garageOwnedUnits()[0];
          if (pickU) {
            GAR.unitId = pickU.id;
            GAR.cls = pickU.code;
            GAR.cat = garageCatOf(pickU.code);
          }
        }
      }
      garageLoadDraft();
      garageRender();
      return;
    }
    if (D.gcls) {
      GAR.cls = D.gcls;
      GAR.cat = garageCatOf(D.gcls);
      GAR.notice = '';
      garageLoadDraft();
      garageRender();
      return;
    }
    if (D.gunit) {
      GAR.unitId = +D.gunit;
      GAR.mode = 'unit';
      GAR.notice = '';
      garageLoadDraft();
      garageRender();
      return;
    }
    if (D.gfilt) {
      GAR.filter = D.gfilt;
      garageRender();
      return;
    }
    if (D.gauto) {
      const c = D.gauto;
      VEH_STORE.autoApply[c] = !VEH_STORE.autoApply[c];
      vehSaveStore();
      garageRender();
      return;
    }
    const code = garageCurCode(),
      u = garageCurUnit(),
      cls = VEH_CLASSES[code];
    const readOnly = GAR.mode === 'unit' && (!u || u.st !== 'idle');
    if (D.gbody && !readOnly) {
      const [fld, val] = D.gbody.split(':');
      GAR.draft.body[fld] = fld === 'chassis' ? +val : val;
      const td = VEH_BODY[fld] && VEH_BODY[fld].tiers[val];
      if (td && td.reqPump && cls.bodyKeys.includes('pump') && GAR.draft.body.pump !== td.reqPump) {
        GAR.notice = '提示：' + td.n + ' 須搭配「電腦穩壓幫浦」，請同步切換幫浦規格方可套用';
      } else if (td && td.reqFoam && cls.bodyKeys.includes('foam') && GAR.draft.body.foam === 'none') {
        GAR.notice = '提示：' + td.n + ' 須先加裝「車載泡沫系統」或「壓縮空氣泡沫（CAFS）」方可套用';
      } else GAR.notice = '';
      // 收納系統降階：超出邊界的器材自動重新排櫃
      if (cls.stowKey === fld) {
        const ev = vehEval(code, GAR.draft);
        if (ev && ev.outOfBounds.length && !vehAutoPack(code, GAR.draft))
          GAR.notice = '提示：收納空間縮小，部分器材放不下，請卸下或改小型器材';
      }
      GAR.prevLv0 = false;
      garageRender();
      return;
    }
    if (D.gitem && !readOnly) {
      const [sk, tk] = D.gitem.split(':');
      garageSetItemTier(sk, tk);
      garageRender();
      return;
    }
    if (D.gslot) {
      GAR.selSlot = GAR.selSlot === D.gslot ? null : D.gslot;
      GAR.hover = null;
      garageRender();
      return;
    }
    if (D.gcell && !readOnly) {
      const [x, y] = D.gcell.split(',').map(Number);
      if (GAR.selSlot) {
        garagePlaceAt(x, y);
        GAR.hover = null;
        garageRender();
      }
      return;
    }
    if (D.gact) {
      const act = D.gact;
      if (act === 'prevlv0') {
        GAR.prevLv0 = !GAR.prevLv0;
        garageRender();
        return;
      }
      if (act === 'rot' && !readOnly) {
        garageRotateSel();
        return;
      }
      if (act === 'pack' && !readOnly) {
        const ok = vehAutoPack(code, GAR.draft);
        GAR.notice = ok
          ? '已完成器材櫃自動最佳化排櫃！'
          : '器材櫃總格數仍不足以容納全部已選器材，請升級縮體積器材或移出部分選配';
        garageRender();
        return;
      }
      if (act === 'unplace' && !readOnly && GAR.selSlot) {
        const it = GAR.draft.items.find((x) => x.slot === GAR.selSlot);
        if (it) {
          it.x = -1;
          it.y = -1;
          GAR.notice = '已暫時拿起 ' + VEH_ITEMS[it.slot].label + '，請點選空位放置';
        }
        garageRender();
        return;
      }
      if (act === 'factory' && !readOnly) {
        GAR.draft = vehFactoryCfg(code, false);
        GAR.selSlot = null;
        GAR.prevLv0 = false;
        GAR.notice = '已還原 ' + cls.short + ' 出廠標準配備';
        garageRender();
        return;
      }
      if (act === 'loadtpl' && !readOnly) {
        GAR.draft = vehGetTemplate(code);
        GAR.selSlot = null;
        GAR.notice = '已載入 ' + cls.short + ' 車種範本至草稿（尚未扣款）';
        garageRender();
        return;
      }
      if (act === 'savetpl' || act === 'unit2tpl') {
        if (vehSetTemplate(code, GAR.draft)) {
          GAR.notice = '已將目前配置儲存為 ' + cls.short + ' 標準範本！';
          msg = '已更新 ' + cls.short + ' 改裝範本';
        }
        garageRender();
        return;
      }
      if (act === 'acceptdon' && GAR.mode === 'donate') {
        const don = garageCurDon();
        if (!don) return;
        const res = econFinalizeDonation(don.id, code, GAR.donSt, GAR.draft);
        if (res.ok) {
          garageClose();
          dirty();
          ui();
        } else {
          GAR.notice = res.err || '無法完成交車';
          garageRender();
        }
        return;
      }
      if (act === 'batch') {
        const ev = vehEval(code, GAR.draft);
        if (!ev || !ev.valid) return;
        const bs = garageBatchStats(code, GAR.draft);
        if (bs.diffN > 0 && S.money >= bs.totCost) {
          S.money -= bs.totCost;
          acctLog('veh', -bs.totCost);
          vehSetTemplate(code, GAR.draft);
          let n = 0,
            later = 0;
          for (const x of garageOwnedUnits(code)) {
            if (!x.cfg) vehInitUnit(x, false, !!x.cafs);
            if (vehSameCfg(x.refitCfg || x.cfg, GAR.draft)) continue;
            if (depotRefitCfg(x, GAR.draft)) n++;
            else later++;
          }
          GAR.notice =
            '已採購批次改裝：' +
            n +
            ' 輛待命 ' +
            cls.short +
            ' 送訓練中心保養廠施工' +
            (later ? '，' + later + ' 輛出勤中、或為了留車應變的，之後分批自動送廠' : '') +
            '（共支出 ' +
            fmtMoney(bs.totCost) +
            '；同時施工 ' +
            depotBays() +
            ' 輛，其餘排隊）';
          msg = GAR.notice;
          dirty();
          ui();
        }
        garageRender();
        return;
      }
      if (act === 'applyunit' && !readOnly && u) {
        const ev = vehEval(code, GAR.draft);
        if (!ev || !ev.valid) return;
        const cost = vehDiffCost(code, u.refitCfg || u.cfg, GAR.draft);
        if (S.money >= cost) {
          S.money -= cost;
          acctLog('veh', -cost);
          const shop = depotRefitCfg(u, GAR.draft);
          GAR.draft = vehCloneCfg(u.refitCfg || u.cfg);
          GAR.notice = shop
            ? u.cs + ' 改裝案已採購（扣除 ' + fmtMoney(cost) + '），車輛送訓練中心保養廠施工，完工後回分隊待命。'
            : u.cs +
              ' 改裝案已採購（扣除 ' +
              fmtMoney(cost) +
              '），車輛目前無法送廠（出勤、報停或廠內已滿），之後自動送訓練中心保養廠施工。';
          msg = u.cs + (shop ? ' 改裝送保養廠施工（-' : ' 改裝已採購，回隊後送廠（-') + fmtMoney(cost) + '）';
          dirty();
          ui();
        }
        garageRender();
        return;
      }
    }
  });
})();
