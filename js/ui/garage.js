// 局本部全車系客製化改裝中心 UI：6 大類別分頁、20 車系範本＋單車獨立改裝、2D 器材櫃網格與開關流程
'use strict';
let garageOn = false;
const GAR = {
  mode: 'unit', // 'tpl' 車種範本 | 'unit' 單車獨立改裝 | 'donate' 民間捐贈規劃交車
  cat: 'fire', // 當前分類頁籤：VEH_CATS[*].id
  cls: '11', // 範本編輯中之車種代碼
  /** @type {number | null} */
  unitId: null, // 單車改裝中之車輛 ID
  donId: null, // 捐贈模式中之捐贈案 ID
  donCode: '91', // 捐贈模式中目前選取車種
  donSt: 0, // 捐贈模式中目前選取配屬分隊索引
  filter: 'all', // 單車清單於當前分類內的車種篩選：'all' | code
  /** @type {{ body: any, items: any[] } | null} */
  draft: null, // 當前編輯草稿（VehicleConfig）
  /** @type {string | null} */
  selSlot: null, // 目前在器材櫃中選取的裝備槽位鍵值（可點格移動或旋轉）
  /** @type {{ x: number, y: number } | null} */
  hover: null, // {x,y} 網格預覽座標
  prevLv0: false, // 預覽區是否切換檢視 Lv.0（訓練中心舊塗裝）對照
  notice: '', // 操作回饋訊息
  leaveArm: '', // 有未套用變更時，第一次按要去的地方
  downArm: 0, // 批次套用會換掉較好的配備，等第二次確認
};

function garageCatOf(code) {
  const c = VEH_CLASSES[code];
  return c && c.cat ? c.cat : 'fire';
}

function garageCatCodes(cat) {
  return VEH_CLASS_CODES.filter((c) => VEH_CLASSES[c].cat === cat);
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

/** 編輯中的草稿；還沒有就先載入 @returns {{ body: any, items: any[] }} */
function garageDraft() {
  if (!GAR.draft) garageLoadDraft();
  return GAR.draft || { body: {}, items: [] };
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
      GAR.draft = vehCloneCfg(garageBase(u));
      return;
    }
  }
  GAR.cat = garageCatOf(GAR.cls);
  GAR.draft = vehGetTemplate(GAR.cls);
}

function garageOpen(opt) {
  const o = opt || {};
  GAR.leaveArm = '';
  GAR.downArm = 0;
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
  return !!(u && u.st === 'idle' && u.cfg && !vehSameCfg(garageBase(u), GAR.draft));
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
