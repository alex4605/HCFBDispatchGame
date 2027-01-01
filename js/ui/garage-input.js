// 改裝中心的點擊、拖曳與快捷鍵
'use strict';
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
    // 換車、換分類、換模式前，還沒套用的變更要再按一次才放棄
    const go = D.gcat || D.gmode || D.gcls || D.gunit;
    if (go) {
      if (D.gunit && GAR.mode === 'unit' && +D.gunit === GAR.unitId) return;
      if (garageHold(go)) return;
    } else GAR.leaveArm = '';
    if (D.gact !== 'batch') GAR.downArm = 0;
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
        const cur = garageCurUnit();
        if (!cur || garageCatOf(cur.code) !== GAR.cat) {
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
      const draft = garageDraft();
      const [fld, val] = D.gbody.split(':');
      draft.body[fld] = fld === 'chassis' ? +val : val;
      const td = VEH_BODY[fld] && VEH_BODY[fld].tiers[val];
      if (td && td.reqPump && cls.bodyKeys.includes('pump') && draft.body.pump !== td.reqPump) {
        GAR.notice = '提示：' + td.n + ' 須搭配「電腦穩壓幫浦」，請同步切換幫浦規格方可套用';
      } else if (td && td.reqFoam && cls.bodyKeys.includes('foam') && draft.body.foam === 'none') {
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
        const it = garageDraft().items.find((x) => x.slot === GAR.selSlot);
        if (it) {
          it.x = -1;
          it.y = -1;
          GAR.notice = '已暫時拿起 ' + VEH_ITEMS[it.slot].label + '，請點選空位放置';
        }
        garageRender();
        return;
      }
      if (act === 'revert' && !readOnly) {
        garageRevert();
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
        if (bs.downN > 0 && !GAR.downArm) {
          GAR.downArm = 1;
          GAR.notice =
            '有 ' +
            bs.downN +
            ' 輛車上的配備比範本好（' +
            bs.downTxt +
            '），套用後會拆掉，也不退錢。確定要換，再按一次「批次套用」';
          garageRender();
          return;
        }
        GAR.downArm = 0;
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
        if (!garageChanges(code, garageBase(u), GAR.draft).length) {
          garageRepack(u);
          garageRender();
          return;
        }
        const cost = vehDiffCost(code, garageBase(u), GAR.draft);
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
