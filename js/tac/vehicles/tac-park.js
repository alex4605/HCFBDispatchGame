// 車輛停放模型、停車整裝時間與隨車器材（由 tac-surroundings.js 拆出）
'use strict';
// ===== 車輛停放模型（模擬端，以公尺計；畫面依此繪製） =====
// 每側可停長度＝建物面寬＋兩側各 8 公尺（鄰棟門前）；一般道路兩排、窄路一排；車距 2 公尺
// 停放順序依車種優先度由正面中央往兩側排；作業中的雲梯車固定在目標窗戶正對處；停不下的停在畫面外，步行與水帶都要多算
const TAC_VLEN = {
  11: 8.5,
  16: 6.5,
  21: 11,
  31: 10.5,
  41: 5.5,
  指: 10.5,
  51: 9,
  57: 8.5,
  61: 9.5,
  71: 8.5,
  75: 7.5,
  91: 6,
  95: 11.5,
  搜: 9,
  99: 6,
  警: 5.5,
  43: 5.3,
  機: 12.5,
  履: 4,
  艇: 7,
};
const TAC_VPRI = {
  21: 0,
  31: 0,
  11: 1,
  16: 1,
  57: 1,
  71: 2,
  搜: 2,
  51: 2,
  75: 3,
  履: 3,
  61: 4,
  41: 5,
  91: 6,
  95: 6,
  99: 6,
  警: 7,
  43: 6,
  機: 1,
  艇: 8,
};
const TAC_VGAP = 2;
// 車寬（公尺）：繪製用，消防車約 2.5 公尺
const TAC_VWID = { 91: 2.1, 95: 2.5, 99: 2.1, 41: 2, 警: 1.9, 43: 1.9, 履: 1.6, 16: 2.3, 機: 3, 艇: 2.2 };
function tacMPU(inc, B) {
  const d = KIND[inc.k];
  return d.fac || KIND_SET.hugeSite.has(inc.k)
    ? 10
    : B.F >= 7 || KIND_SET.largeSite.has(inc.k)
      ? 8
      : KIND_SET.jetSite.has(inc.k)
        ? 6.5
        : 4.5;
}
function tacParkModel(inc, B) {
  const L = B.L,
    mpu = tacMPU(inc, B),
    out = { front: {}, slots: {}, mpu };
  for (const s of TAC_SIDES) out.front[s] = (s === 'n' || s === 's' ? L.GW : L.GH) * mpu + 16;
  const want = { n: [], s: [], w: [], e: [] },
    fixed = { n: [], s: [], w: [], e: [] };
  for (const u of onScene(inc)) {
    if (u.st !== 'work' || tacWaveOut(B, u)) continue; // 還沒報到的停在外圍
    const q = B.sq.find((x) => x.u === u.id);
    let s = q ? (q.tmv > 0 ? q.tgt : q.tside) : B.arr;
    if (!s || !B.sd[s] || !B.sd[s].road) s = B.arr;
    const it = {
      u,
      len: (u.vstats && u.vstats.ladLen) || TAC_VLEN[u.code] || 8,
      pri: TAC_VPRI[u.code] ?? 5,
      s,
      ghost: !!(q && q.tmv > 0),
    };
    if (q && q.ty === 'ladder' && q.lside && q.task !== 'idle' && q.tside === q.lside && q.lf !== undefined && !q.tmv) {
      const hz = q.lside === 'n' || q.lside === 's';
      let o = 0;
      if (!(q.lf >= B.F || q.task === 'roof' || q.task === 'vvent')) {
        const n = L.N[q.lc];
        o = hz ? (n.gx + n.gw / 2 - L.GW / 2) * mpu : (n.gy + n.gh / 2 - L.GH / 2) * mpu;
      }
      it.s = q.lside;
      it.at = o;
      fixed[it.s].push(it);
      continue;
    }
    want[s].push(it);
  }
  for (const s of TAC_SIDES) {
    const F = out.front[s],
      A = -F / 2,
      Z = F / 2,
      rows = B.sd[s].road && B.sd[s].big ? 2 : 1,
      occ = /** @type {number[][][]} */ ([[], []]);
    let over = 0;
    const free = (r, a, b) => a >= A && b <= Z && occ[r].every(([x, y]) => b + TAC_VGAP <= x || a >= y + TAC_VGAP);
    const put = (it, r, a) => {
      occ[r].push([a, a + it.len]);
      out.slots[it.u.id] = { s, row: r, o: a + it.len / 2, len: it.len, ghost: it.ghost, off: 0, d: 0 };
    };
    for (const it of fixed[s]) put(it, 0, Math.max(A, Math.min(Z - it.len, it.at - it.len / 2)));
    want[s].sort((a, b) => a.pri - b.pri || a.u.id - b.u.id);
    for (const it of want[s]) {
      let done = false;
      const shut = tacIllOut(B, s, it.u.code), // 巷口被違停堵住：停在巷口外
        rowN = shut ? 0 : rows;
      for (let r = 0; r < rowN && !done; r++)
        for (let d = 0; d <= F && !done; d += 0.5)
          for (const sg of [1, -1]) {
            const a = -it.len / 2 + sg * d;
            if (free(r, a, a + it.len) && (r || !tacIllHit(B, s, it.u.id, a, a + it.len))) {
              put(it, r, a);
              done = true;
              break;
            }
          }
      if (!done) {
        over += it.len + TAC_VGAP;
        out.slots[it.u.id] = { s, off: 1, d: over + (shut ? 16 : 0), len: it.len, ghost: it.ghost };
      }
    }
  }
  return out;
}
// 停車整裝時間（模擬秒，×10＝現場時間）
// 火災、濃煙、化學品、侷限空間：要背空氣呼吸器、取器材、交 passkey——救助、化災組約 100 秒，幫浦、排煙組與特搜約 90 秒，雲梯組約 80 秒
// （幫浦組拉水線另有佈線準備約 16 秒，見 tacKitSteps）；救護組約 40 秒
// 沒有煙火的救助案件（車禍、倒塌、墜落、高空受困…）：戴頭盔手套、取出破壞與支撐器材即可——特搜約 40 秒、救助組約 50 秒、
// 特搜醫療組約 30 秒、其他約 1 分鐘；有待命集結區時已整裝報到，空氣呼吸器案件約 30 秒、其他約 20 秒
function tacDressScba(B) {
  return (
    !(B.T && B.T.nofire) ||
    (B.chem && !B.chem.fuel) ||
    B.peak > 0 ||
    !!(B.sc && /^(pit|lab|pool|gas|co|chem|ship|tunnel)$/.test(B.sc.k))
  );
}
function tacDressN(B, q) {
  // 救護組出勤時已穿救護背心、不背空氣呼吸器：到場取急救包、氧氣、AED／監視器與創傷裝備約 40 秒
  if (q.ty === 'ems') return B.st.stage ? 2 : 4;
  const scba = tacDressScba(B);
  if (B.st.stage) return scba ? 3 : 2;
  if (scba) return q.ty === 'ladder' ? 8 : q.usar || q.ty === 'pump' || q.ty === 'vent' ? 9 : 10;
  return q.ty === 'boat' ? 3 : q.usar ? 4 : q.ty === 'resc' ? 5 : q.ty === 'med' ? 3 : 6;
}
// 小組所屬車輛的裝載器材（車輛裝備表，含改裝後的型號）
const TAC_KIT_C = new WeakMap();
function tacKitList(q) {
  let a = TAC_KIT_C.get(q);
  if (!a) {
    const u = findUnit(q.u);
    a = u ? carries(u) : [];
    TAC_KIT_C.set(q, a);
  }
  return a;
}
/** 依序找車上第一個符合的器材名稱；都沒有時回傳 fb @param {RegExp[]} res @param {string} fb */
function tacKit(q, res, fb) {
  const a = tacKitList(q);
  for (const re of res) {
    const it = a.find((x) => re.test(x));
    if (it) return it;
  }
  return fb;
}
/** SCBA 顯示名稱（車輛裝備表的型號，去掉括號規格） */
function tacKitScba(q) {
  const n = tacKit(q, [/SCBA/], '');
  return !n || /背架/.test(n) ? 'SCBA' : n.replace(/（[^）]*）/g, '').trim();
}
/** @typedef {[string, string, number, string]} TacStep 詳細說明、短標籤、相對時間、動畫鍵 */
/** @returns {TacStep} */
const tacStp = (l, sh, w, k) => [l, sh, w, k];
/** 同一步驟換時間 @param {TacStep} x @returns {TacStep} */
const tacStpW = (x, w) => [x[0], x[1], w, x[3]];
// 停車整裝的具體作為：依組別與案件類型而不同，總時間由 tacDressN 決定
// （下車清點、開側門、背氣瓶、交 passkey…；沒有煙火的救助案件只戴頭盔手套、取出破壞器材；救護組出勤時已穿救護背心，到場只取器材）
/** @returns {Array<TacStep | null>} */
function tacDressSteps(B, q) {
  const scba = tacDressScba(B),
    usar = !!q.usar,
    sc = tacKitScba(q),
    muster = tacStp('下車，小隊長清點人員', '下車清點', 1, 'muster'),
    open = tacStp('開側門、拉開器材箱捲門', '開側門', 1.5, 'open'),
    back = tacStp('背上氣瓶（' + sc + '）', '背氣瓶', 3.5, 'back'),
    mask = tacStp('戴上頭套、面罩與手套', '戴面罩手套', 2.5, 'mask'),
    pass = tacStp('向入口管制交 passkey', '交 passkey', 1.5, 'pass'),
    helm = tacStp('戴上頭盔與手套', '戴頭盔手套', 1, 'helm');
  /** @param {string} n @param {string} sh @param {number} w @param {string} [k] */
  const take = (n, sh, w, k) => tacStp('取出' + n, sh, w, k || 'tool');
  if (q.ty === 'ems') {
    const als = !!(q.als || q.volEms);
    return [
      tacStp('下車，打開側門與後艙門', '下車開艙門', 0.6, 'muster'),
      take(tacKit(q, [/外傷急救包/, /急救/], '急救包'), '取急救包', 1, 'bag'),
      take(tacKit(q, [/氧氣/], '氧氣包'), '取氧氣包', 1, 'o2'),
      take(
        als ? tacKit(q, [/電擊器|TCP/, /監視器/], 'AED 與生理監視器') : 'AED 與生理監視器',
        als ? '取監視器' : '取AED監視器',
        1,
        'aed',
      ),
      take(tacKit(q, [/長背板/], '長背板') + '、頸圈等創傷裝備', '取創傷裝備', 1.2, 'board'),
    ];
  }
  if (q.ty === 'robot')
    return [
      tacStp('卸下' + tacKit(q, [/機器人/], '遙控機器人'), '卸下機器人', 2, 'tool'),
      tacStp('連線遙控器、自我檢測', '連線遙控器', 1, 'check'),
    ];
  if (q.ty === 'boat')
    return [
      tacStp('卸下' + tacKit(q, [/救生艇/], '救生艇'), '卸下救生艇', 2, 'tool'),
      tacStp('穿上救生衣、取拋繩袋', '穿救生衣', 1, 'helm'),
    ];
  if (B.st.stage)
    return scba
      ? [
          tacStp('在集結區報到', '集結區報到', 1, 'muster'),
          tacStp('檢查氣瓶與面罩（' + sc + '）', '檢查氣瓶', 1, 'mask'),
          tacStpW(pass, 1),
        ]
      : [tacStp('在集結區報到', '集結區報到', 1, 'muster'), tacStp('檢查器材', '檢查器材', 1, 'check')];
  // 各組專屬器材
  const tool =
    q.ty === 'resc'
      ? usar
        ? take(tacKit(q, [/生命探測/, /熱顯像/], '搜救器材'), '取搜救器材', 2.5)
        : take(tacKit(q, [/破壞剪|油壓剪/, /破壞器材組/], '破壞器材'), '取破壞器材', scba ? 3 : 2.5)
      : q.ty === 'ladder'
        ? take(tacKit(q, [/雲梯瞄子/, /高空破壞/], '高空器材'), '取高空器材', 1.5)
        : q.ty === 'hazmat'
          ? take(tacKit(q, [/偵測器|PID/, /檢知管/], '偵檢器材'), '取偵檢器材', 3, 'detect')
          : q.ty === 'vent'
            ? tacStp('卸下' + tacKit(q, [/排煙機|排煙砲/], '排煙機'), '卸下排煙機', 3, 'tool')
            : q.ty === 'med'
              ? take(tacKit(q, [/外傷急救包/, /RIT/], '急救器材'), '取急救器材', 2.5, 'bag')
              : null;
  if (scba) {
    if (q.ty === 'ladder')
      return [muster, tacStp('放下外伸支撐腳、架穩車體', '架支撐腳', 2.5, 'outrig'), tacStpW(back, 2.5), tool, pass];
    if (q.ty === 'pump' || !tool) return [muster, open, back, mask, pass];
    return [muster, open, usar ? tacStpW(back, 3) : back, tool, pass];
  }
  // 沒有煙火的救助案件
  if (q.ty === 'med') return [muster, tool, take('長背板、頸圈等創傷裝備', '取創傷裝備', 1, 'board')];
  if (q.ty === 'pump')
    return [
      muster,
      open,
      tacStpW(helm, 1.5),
      take(tacKit(q, [/破壞器材組/, /油壓剪|破壞剪/, /三用敲棒/], '手提器材'), '取破壞器材', 3),
    ];
  return [muster, tacStpW(open, 1), helm, tool || take('器材', '取器材', 3)];
}
// 整裝時間裡留給「車輛駛入＋全員下車」的長度（遊戲秒）
const tacAlightLen = (dur) => Math.min(3, dur * 0.55);
// 停車整裝目前的步驟：{ l 詳細, s 短標籤, k 動畫鍵, sp 本步進度, i 第幾步, n 共幾步 }（畫面外的車先步行到場）
function tacDressStep(B, q, el, dur) {
  const st = /** @type {TacStep[]} */ (tacDressSteps(B, q).filter(Boolean));
  // 打開畫面時就在場的已經走到了，時間都算在整裝上
  const walk = q.off && !tacHere(q.u) ? Math.min(8, (q.offD || 18) / (B.st.stage ? 18 : 12)) : 0;
  // 第一步包含車輛駛入停妥與全員下車：拉長到看得完，其餘步驟按比例縮短，總時間不變
  if (st.length > 1 && st[0][3] === 'muster' && !q.off && !q.vol) {
    const rest = st.reduce((a, x) => a + x[2], 0) - st[0][2],
      len = tacAlightLen(dur);
    st[0] = tacStpW(st[0], Math.max(st[0][2], (len * rest) / Math.max(0.01, dur - len)));
  }
  if (walk > 0.05) st.unshift(tacStp('從畫面外的停車位置步行到場', '步行到場', 0, 'walk'));
  return tacStepAt(st, el, dur, walk);
}
// 依經過時間找目前步驟（相對時間依比例換算成實際秒數；walk 步驟用實際步行秒數）
function tacStepAt(st, el, dur, walk) {
  const base = Math.max(0.01, dur - (walk || 0)),
    W = st.reduce((a, x) => a + x[2], 0) || 1;
  let acc = 0;
  for (let i = 0; i < st.length; i++) {
    const len = st[i][3] === 'walk' ? walk : (st[i][2] / W) * base;
    if (el < acc + len || i === st.length - 1)
      return {
        l: st[i][0],
        s: st[i][1],
        k: st[i][3],
        sp: Math.max(0, Math.min(1, len > 0 ? (el - acc) / len : 1)),
        i: i + 1,
        n: st.length,
      };
    acc += len;
  }
  return null;
}
// 指派水線任務後的佈線準備（幫浦組第一次拉線）：拿取水帶及瞄子 → 拿取 TIC → 接上水線，之後邊走邊延伸水線
const TAC_HAND = { attack: 1, confine: 1, guard: 1, dcool: 1, hold: 1, cover: 1, hydro: 1 };
// 在屋外要回車拿水帶（見 tacHoseGet）
const tacKitNeed = (q) => !!(q.hf && q.hf.k === 'veh' && !q.hl && !q.down && q.f < 0);
/** @returns {TacStep[]} */
function tacKitSteps(B, q) {
  const big = q.task === 'cover' || KIND_SET.bigHose.has(B.k || '');
  const noz = big
    ? tacKit(q, [/2\.5 吋瞄子/, /1\.5 吋瞄子/, /瞄/], '瞄子')
    : tacKit(q, [/1\.5 吋瞄子/, /2\.5 吋瞄子/, /瞄/], '瞄子');
  const bag = !big && tacKitList(q).includes('攻擊包');
  const st = [tacStp((bag ? '拿取攻擊包（水帶）及 ' : '拿取水帶及 ') + noz, '拿取水帶瞄子', 0.8, 'hose')];
  const tic = q.task !== 'cover' && tacDressScba(B) ? tacKit(q, [/熱顯像/], '') : '';
  if (tic) st.push(tacStp('拿取' + tic, '拿取 TIC', 0.3, 'tic'));
  st.push(
    q.src === 'sp'
      ? tacStp('水帶包上肩，準備接連結送水管', '接上水線', 0.5, 'conn')
      : q.wyP
        ? tacStp('水帶接上分水器', '接上水線', 0.5, 'conn')
        : tacStp('水帶接上車輛出水口', '接上水線', 0.5, 'conn'),
  );
  return st;
}
const tacKitDur = (B, q) => tacKitSteps(B, q).reduce((a, x) => a + x[2], 0);
// 佈線準備進度：{ p, l, s, k, sp, i, n }
function tacKitProg(B, q) {
  const st = tacKitSteps(B, q),
    T = st.reduce((a, x) => a + x[2], 0) || 1,
    r = tacStepAt(st, q.kitT || 0, T, 0);
  return r && Object.assign(r, { p: Math.max(0, Math.min(1, (q.kitT || 0) / T)) });
}
// 每秒更新停放模型；新到小組依停車位置設定整裝完成時間（畫面外每 12 公尺再加 1 秒＝現場約 10 秒步行，上限 8 秒）
function tacParkStep(inc, B, dt) {
  const needInit = B.sq.some((q) => q.rdy === undefined);
  B.parkT = (B.parkT || 0) - dt;
  if (B.parkT > 0 && B.park && !needInit) return;
  B.parkT = 1;
  B.park = tacParkModel(inc, B);
  for (const q of B.sq) {
    const sl = B.park.slots[q.u];
    // 道路現場的車都停在同一張畫布上，沒有停在畫面外這回事
    q.off = sl && sl.off && !tacRsOn(B) ? 1 : 0;
    q.offD = q.off && Number.isFinite(sl.d) ? sl.d : 0;
    q.xh = q.off ? Math.ceil(q.offD / 20) : 0;
    const walkPen = q.off ? Math.min(8, q.offD / (B.st.stage ? 18 : 12)) : 0;
    const curDur = q.epa ? 0 : Math.max(1, tacDressN(B, q) + walkPen);
    // 有集結區：在集結區整裝報到即可派用；沒有集結區：要自行整裝、找入口交 passkey，較慢
    if (q.rdy === undefined || !Number.isFinite(q.rdy)) {
      q.rdyDur = curDur;
      q.rdy = S.t + curDur;
    } else if (S.t < q.rdy) {
      // 若途中開設集結區或車輛進場使所需整裝時間變短，平滑縮短剩餘時間，避免進度條倒退或卡在 0%
      const rem = q.rdy - S.t;
      if (!Number.isFinite(q.rdyDur) || q.rdyDur < rem) q.rdyDur = Math.max(1, rem, curDur);
      if (rem > curDur + 0.5) {
        const el = Math.max(0, q.rdyDur - rem);
        q.rdy = S.t + curDur;
        q.rdyDur = Math.max(1, el + curDur);
      }
    }
  }
}
const tacReady = (q) => q.rdy === undefined || !Number.isFinite(q.rdy) || S.t >= q.rdy;
