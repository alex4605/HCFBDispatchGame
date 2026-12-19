// ===== 歷史性案件分階段開設 =====
// 真實現場沒有人出門時就知道要「創造歷史」：先以一般多分區事故處置，評估災情後才宣告提升為歷史性案件。
// 周邊空間要先派員勘查、洽詢管理單位同意借用；站點進駐後也需要時間搭設，搭設完成才發揮效果。

// 宣告前即可開設的站點（一般多分區事故本來就會設）
const TAC_HIST_PRE = ['icp', 'stage', 'treat', 'rehab'];
// 各站點搭設所需秒數
const TAC_HIST_SETUP_T = {
  icp: 25,
  stage: 15,
  treat: 60,
  treat2: 60,
  rehab: 35,
  air: 40,
  media: 30,
  morgue: 40,
  family: 35,
  lz: 50,
};
// 同時外出勘查的人力組數
const TAC_HIST_SV_MAX = 2;
// 管理單位婉拒借用的理由（依空間類型）
const TAC_HIST_SV_NO = {
  clinic: '診所仍在看診，無法清空',
  hall: '活動中心已出借他用',
  school: '校方尚有學生未疏散',
  shop: '商場業者擔心營業損失',
  stationhall: '車站須維持旅運，僅能提供部分空間',
  terminal: '轉運站須維持發車',
  stadium: '場館管理單位聯繫不上',
};

// 事故層級：0 = 多分區事故評估中；1 = 已宣告歷史性案件（舊存檔沒有此欄位，視為已宣告）
function tacHistLv(H) {
  return !H || H.lv === undefined ? 1 : H.lv;
}

function tacHistLocked(H, k) {
  return tacHistLv(H) < 1 && !TAC_HIST_PRE.includes(k);
}

// 空間勘查狀態：0 未勘查、1 勘查中、2 可用、3 婉拒（舊存檔沒有此欄位，視為可用）
function tacHistSvOf(sp) {
  return !sp || sp.sv === undefined ? 2 : sp.sv;
}

// 站點搭設進度 0..1（沒有紀錄的站點視為已完成）
function tacHistRdy(sp, k) {
  if (!sp || !sp.rdy || sp.rdy[k] === undefined) return 1;
  return sp.rdy[k];
}

// 已進駐且搭設完成的站點空間（效果判定用；動線規劃仍用 tacHistSpaceOf）
function tacHistLiveOf(inc, k) {
  const sp = tacHistSpaceOf(inc, k);
  return sp && tacHistRdy(sp, k) >= 1 ? sp : null;
}

function tacHistSvDur(sp) {
  return (sp.indoor ? 38 : 22) + (sp.special ? 8 : 0);
}

function tacHistSetupDur(sp, k) {
  const base = TAC_HIST_SETUP_T[k] || 30;
  // 診所類空間開醫療站、停車場開集結區有現成設施，搭設較快
  const fit =
    ((k === 'treat' || k === 'treat2') && (sp.ty === 'clinic' || sp.ty === 'stationhall')) ||
    (k === 'stage' && sp.ty === 'parking');
  return base * (fit ? 0.7 : 1);
}

// 洽借結果：依案件與空間雜湊決定，室內／有管理單位的空間可能婉拒（同一案重玩結果一致）
function tacHistSvFail(inc, sp) {
  if (!sp.indoor && !sp.special) return false;
  if (sp.stations.length) return false;
  let h = 7;
  const s = String(inc.id) + ':' + sp.id + ':' + sp.ty;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 9973;
  return h % 100 < (sp.indoor ? 28 : 18);
}

function tacHistSvActive(H) {
  return H && H.map ? H.map.spaces.filter((s) => s.sv === 1).length : 0;
}

// 派員勘查／洽借某空間（人力不足時排入佇列）
function tacHistSurvey(inc, spId, silent) {
  const H = tacHistEnsure(inc);
  if (!H || !H.map) return false;
  const sp = H.map.spaces.find((s) => s.id === spId);
  if (!sp) return false;
  const sv = tacHistSvOf(sp);
  if (sv === 2) return true;
  if (sv === 3) {
    if (!silent) msg = sp.name + '：' + (TAC_HIST_SV_NO[sp.ty] || '管理單位婉拒借用') + '，請改選其他空間';
    return false;
  }
  if (!H.svQ) H.svQ = [];
  if (sv === 1 || H.svQ.includes(spId)) return true;
  if (tacHistSvActive(H) < TAC_HIST_SV_MAX) tacHistSvBegin(inc, sp, silent);
  else {
    H.svQ.push(spId);
    if (!silent) msg = '勘查人員都已外出，「' + sp.name + '」排入勘查佇列';
  }
  tSideH = tBotH = '';
  return true;
}

function tacHistSvBegin(inc, sp, silent) {
  sp.sv = 1;
  sp.svT = 0;
  sp.svD = tacHistSvDur(sp);
  if (!silent) {
    const how = sp.indoor || sp.special ? '並洽詢管理單位借用' : '確認場地與出入動線';
    msg = '已派員前往「' + sp.name + '」勘查（約 ' + Math.round(sp.svD) + ' 秒）';
    radio(inc, '總指揮', '派員前往「' + sp.name + '」勘查，' + how + '。');
  }
}

function tacHistSvDone(inc, sp, loud) {
  const H = inc.hist;
  const fail = tacHistSvFail(inc, sp);
  sp.sv = fail ? 3 : 2;
  sp.svT = sp.svD;
  if (loud) {
    radio(
      inc,
      '勘查組',
      fail
        ? '「' + sp.name + '」' + (TAC_HIST_SV_NO[sp.ty] || '管理單位婉拒借用') + '，無法使用，請改選其他空間。'
        : '「' +
            sp.name +
            '」勘查完成' +
            (sp.indoor || sp.special ? '，管理單位同意借用' : '') +
            '，可容納 ' +
            sp.size +
            ' 處站點。',
    );
  }
  const W = H.want || {};
  let reAuto = 0;
  for (const k of Object.keys(W)) {
    const w = W[k];
    if (w.sp !== sp.id) continue;
    delete W[k];
    if (w.auto) reAuto = 1;
    else if (!fail) tacHistPlaceStation(inc, k, sp.id, !loud);
    else if (loud) {
      const meta = tacHistStnMeta(k);
      msg = '「' + (meta ? meta.n : k) + '」預定地「' + sp.name + '」無法借用，請改選其他空間';
    }
  }
  if (reAuto && typeof tacHistAutoPlanMap === 'function') tacHistAutoPlanMap(inc, true);
  tTopH = tSideH = tBotH = '';
}

// 預定站點（空間勘查完成後自動進駐）
function tacHistWant(inc, k, spId, auto) {
  const H = inc.hist;
  if (!H.want) H.want = {};
  H.want[k] = { sp: spId, auto: auto ? 1 : 0 };
  return tacHistSurvey(inc, spId, !!auto);
}

// 災情指標與是否建議宣告
function tacHistEscInfo(inc) {
  const H = inc.hist;
  const Bs = tacHistBoards(inc);
  const vic = Bs.reduce((a, B) => a + (B.vtot || 0), 0);
  const staged = typeof tacHistStageUnits === 'function' ? tacHistStageUnits(inc).length : 0;
  const big = inc.k === 'terror' || !!inc.mci || Bs.length >= 3;
  const t = (H && H.lvT) || 0;
  const rec = big || vic >= 6 || staged >= 3 || t >= 90;
  return { secs: Bs.length, vic, staged, rec };
}

// 宣告提升為歷史性案件
function tacHistDeclare(inc, silent) {
  const H = tacHistEnsure(inc);
  if (!H || tacHistLv(H) >= 1) return false;
  H.lv = 1;
  H.lvAt = S.t;
  // 市府應變中心開設，警察局加派一組管制警力
  const P = typeof tacHistPolSupEnsure === 'function' ? tacHistPolSupEnsure(inc) : null;
  if (P) P.baseBonus = (P.baseBonus || 0) + 1;
  radio(
    inc,
    '總指揮',
    '宣告提升為歷史性案件：請求市府災害應變中心開設，警察局、衛生局及志工團體進駐；周邊空間由總指揮統一徵用。',
  );
  if (!silent) msg = '📣 已宣告歷史性案件：可開設氣瓶區、聯訪處、家屬區、遺體暫置處、降落場並申請保安大隊';
  tTopH = tSideH = tBotH = '';
  return true;
}

// 每幀推進：自動宣告（背景 AI）、勘查倒數、勘查佇列、站點搭設
function tacHistPhaseStep(inc, dt, activePlayer) {
  const H = inc.hist;
  if (!H || !H.map || dt <= 0) return;
  if (tacHistLv(H) < 1) {
    H.lvT = (H.lvT || 0) + dt;
    if (!activePlayer && H.lvT >= 30) tacHistDeclare(inc, true);
  }
  const loud = !!activePlayer;
  for (const sp of H.map.spaces) {
    if (sp.sv !== 1) continue;
    sp.svT = (sp.svT || 0) + dt;
    if (sp.svT >= (sp.svD || 30)) tacHistSvDone(inc, sp, loud);
  }
  if (H.svQ && H.svQ.length) {
    while (H.svQ.length && tacHistSvActive(H) < TAC_HIST_SV_MAX) {
      const id = H.svQ.shift();
      const sp = H.map.spaces.find((s) => s.id === id);
      if (sp && tacHistSvOf(sp) === 0) tacHistSvBegin(inc, sp, !loud);
    }
  }
  for (const sp of H.map.spaces) {
    if (!sp.rdy) continue;
    for (const k of sp.stations) {
      const r = sp.rdy[k];
      if (r === undefined || r >= 1) continue;
      sp.rdy[k] = Math.min(1, r + dt / tacHistSetupDur(sp, k));
      if (sp.rdy[k] >= 1) {
        const meta = tacHistStnMeta(k);
        if (loud) radio(inc, meta ? meta.n : k, '已於「' + sp.name + '」完成開設，開始運作。');
        tTopH = tSideH = tBotH = '';
      }
    }
  }
}

// 進行中的勘查／搭設清單（給「下一步」卡顯示）
function tacHistPhaseProg(inc) {
  const H = inc.hist;
  const out = [];
  if (!H || !H.map) return out;
  const W = H.want || {};
  for (const sp of H.map.spaces) {
    if (sp.sv === 1) {
      const ks = Object.keys(W).filter((k) => W[k].sp === sp.id);
      out.push(
        '🔍 勘查' +
          sp.name +
          ' ' +
          Math.round(((sp.svT || 0) / (sp.svD || 30)) * 100) +
          '%' +
          (ks.length ? '（預定 ' + ks.map((k) => tacHistStnMeta(k)?.sh || k).join('、') + '）' : ''),
      );
    }
    for (const k of sp.stations) {
      const r = tacHistRdy(sp, k);
      if (r < 1) out.push('🏗 ' + (tacHistStnMeta(k)?.sh || k) + ' 搭設 ' + Math.round(r * 100) + '%');
    }
  }
  const qN = (H.svQ || []).length;
  if (qN) out.push('⏳ 另 ' + qN + ' 處待勘查');
  return out;
}

// 測試／除錯用：立即完成所有勘查與搭設
function tacHistFinishAll(inc) {
  const H = inc && inc.hist;
  if (!H || !H.map) return;
  if (tacHistLv(H) < 1) tacHistDeclare(inc, true);
  for (let i = 0; i < 6; i++) {
    if (H.svQ) {
      for (const id of H.svQ.splice(0)) {
        const sp = H.map.spaces.find((s) => s.id === id);
        if (sp && tacHistSvOf(sp) === 0) tacHistSvBegin(inc, sp, true);
      }
    }
    const act = H.map.spaces.filter((s) => s.sv === 1);
    if (!act.length) break;
    for (const sp of act) tacHistSvDone(inc, sp, false);
  }
  for (const sp of H.map.spaces) {
    if (!sp.rdy) continue;
    for (const k of Object.keys(sp.rdy)) sp.rdy[k] = 1;
  }
  tacHistSyncStations(inc);
}
