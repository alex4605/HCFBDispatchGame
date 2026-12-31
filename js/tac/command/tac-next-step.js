// 結案條件的「下一步」：依現場實際狀況說明現在該做什麼、在哪裡（用詞與指令列的按鈕名稱一致）
// 接續檔：tac-next-scene.js（救人、威脅、精神急症與各場景項目）
'use strict';

/** @typedef {{ how: string, f?: number, c?: number }} TacHow 下一步的說明；有 f、c 時可以點去看位置 */

/** 指令按鈕上的名稱：「」裡寫的要跟按鈕一模一樣，玩家才找得到 @param {any} B @param {string} k */
const tacBN = (B, k) => (tacAltN(B, k) || [(TAC_ORD.find((o) => o[0] === k) || [])[1] || TAC_TASK[k]])[0];

/** 現場有沒有正在做這些事的小組 @param {any} B @param {string[]} ks */
const tacBusyOn = (B, ks) => B.sq.find((/** @type {any} */ q) => !q.down && ks.includes(q.task));

/** 有沒有這幾種車到場或在路上 @param {Incident} inc @param {string[]} codes */
const tacHasCar = (inc, codes) => S.units.some((u) => u.inc === inc.id && codes.includes(u.code) && u.st !== 'back');

/** 最快到的那一台還要多久，例如「，約 2 分鐘到」；沒有在路上的就回傳空字串 @param {Incident} inc @param {(u: any) => boolean} ok */
function tacCarEta(inc, ok) {
  const t = S.units
    .filter((u) => u.inc === inc.id && u.st === 'go' && ok(u))
    .map((/** @type {any} */ u) => Math.max(0, u.turn || 0) + tacEta(u));
  return t.length ? '，約 ' + tacRS(Math.min(...t)) + '到' : '';
}
/** 依車種代碼查還要多久到 @param {Incident} inc @param {string[]} codes */
const tacCodeEta = (inc, codes) => tacCarEta(inc, (u) => codes.includes(u.code));

/** 室內有可燃氣體、又還沒著火：電器開關的火花會引爆，要從外面斷電 @param {any} B */
const tacGasPow = (B) =>
  !!(B.chem && B.chem.lelk && !B.out && !B.blasted) &&
  !B.cells.some((/** @type {any} */ x) => x.h > 0.05) &&
  ((B.leak && B.leak.on) || B.cells.some((/** @type {any} */ x) => (x.cz || 0) > 0.12));

/** 還沒斷電：回傳該做的事，已斷電就回傳空字串 @param {Incident} inc @param {any} B */
function tacHowPower(inc, B) {
  if (!(B.pwOn || (B.rf && B.rf.h > 0 && inc.pow < 2))) return '';
  // 變電箱起火：乾粉、CO₂ 滅火器不導電，斷電前可以先用
  const ext =
    B.T.sc === 'elec' && B.cells.some((/** @type {any} */ x) => x.h >= 0.04) && !tacBusyOn(B, ['extg'])
      ? '，可以先用「滅火器」壓制'
      : '';
  return inc.pow === 1
    ? '等' + powName(inc) + '斷電，約 ' + tacRS(inc.powT) + '；斷電前不要射水、不要碰' + ext
    : '還帶著電：先通知' + powName(inc) + '斷電，斷電前不要射水、不要碰' + ext;
}

/** 待救人數：水下失聯的人只算一次，警方正抬出來的也算 @param {any} B */
function tacLeftN(B) {
  let n = B.roofV + tacMobCivLeft(B);
  for (const x of B.cells) n += x.sub ? Math.max(x.vic, x.hid) : x.vic + x.hid;
  for (const q of B.sq) n += tacSqCarry(q);
  if (B.tri) n += B.tri.walk.length;
  if (B.rtf) for (const p of B.rtf.pol) n += p.carry > 0 ? p.carry : 0;
  return n;
}

/** 高樓的水帶從車上拉不到：先把送水口打開，再叫入室攻擊才派得動；不需要就回傳空字串 @param {any} B @param {any} x @param {any[]} pu */
function tacHowStand(B, x, pu) {
  if (!B.sp || B.sp.on || !(x.f >= 1) || pu.some((q) => tacLineTo(B, q, x.f, x.c))) return '';
  const nm = '「' + tacBN(B, 'stand') + '」';
  const d = B.sq.find((/** @type {any} */ q) => q.task === 'stand' && !q.down);
  if (d) return d.cs + '正在做' + nm + '，好了就能從樓上的出水口接水線';
  if (pu.every((q) => tacIn(q) || tacCan(B, q, 'stand', -1, 0))) return '';
  return tacNm(B, x.f, x.c) + '太高，水帶拉不到：先派屋外的幫浦組做' + nm;
}

/** 另一間也燒大了還沒有水線，現場也有休息夠的幫浦組閒著：說出再派誰去哪裡 @param {Incident} inc @param {any} B @returns {TacHow | null} */
function tacHowFire2(inc, B) {
  if (B.out || B.sq.filter((/** @type {any} */ s) => s.line).length >= tacCapAll(inc, B)) return null;
  let x = null;
  for (const y of B.cells)
    if (y.h > 0.4 && !y.wet && (!x || y.h > x.h) && !B.sq.some((/** @type {any} */ s) => s.tf === y.f && s.tc === y.c))
      x = y;
  const p =
    x &&
    B.sq.find(
      (/** @type {any} */ s) => s.ty === 'pump' && s.task === 'idle' && tacRested(s) && tacCanGo(B, s, 'attack', x),
    );
  return p
    ? {
        how: tacNm(B, x.f, x.c) + '也在燒：再派' + p.cs + '去那裡「' + tacBN(B, 'attack') + '」',
        f: x.f,
        c: x.c,
      }
    : null;
}

/** 火還沒滅 @param {Incident} inc @param {any} B @returns {TacHow} */
function tacHowFire(inc, B) {
  let x = null;
  // 室內的先算，室內都滅了才輪到屋頂分區
  for (const y of B.cells) if (y.h >= 0.04 && (!x || y.h > x.h)) x = y;
  if (!x) for (const y of B.rfCells || []) if (y.h >= 0.04 && (!x || y.h > x.h)) x = y;
  const at = x ? { f: x.f, c: x.c } : {},
    nm = x ? tacNm(B, x.f, x.c) : '';
  const pw = tacHowPower(inc, B);
  if (pw) return { how: pw, ...at };
  const kt =
    tacKtvHow(B) ||
    tacHotelHow(B) ||
    tacRidgeHow(B) ||
    tacGasxHow(B) ||
    tacDuctHow(B) ||
    tacRollHow(B) ||
    tacHoistHow(B) ||
    tacMrowHow(B) ||
    tacSandHow(B) ||
    tacBarnHow(B) ||
    tacCineHow(B, true) ||
    tacAirHow(inc, B) ||
    tacShipHow(B) ||
    tacPopHow(B);
  if (kt) return kt;
  const bh = tacBusHow(B);
  if (bh) return bh;
  const gb = tacGarbHow(B);
  if (gb && !(x && x.c !== B.garb.c && x.h > 0.3)) return gb;
  if (B.gasL && B.gasL.t > 0)
    return {
      how:
        '瓦斯公司約 ' +
        tacRS(B.gasL.t) +
        '後關閥，在那之前別滅管線的火：用水線保護周圍' +
        (tacLeftN(B) ? '、先救人' : '，等他們關好再收尾'),
      ...at,
    };
  if (B.chem && B.chemK && tacCP(B.chem).wr)
    return { how: B.chem.n + '遇水會反應，不能射水：派化災組用「中和／覆蓋」蓋乾砂', ...at };
  if (!x) {
    if (B.ext && B.ext.h > 0)
      return { how: '火在' + tacNm(B, B.ext.f, B.ext.c) + '窗外：派雲梯射水或入室從窗口射水', f: B.ext.f, c: B.ext.c };
    if (tacBusyOn(B, ['master', 'sky'])) return { how: '火在屋頂：雲梯正在射水，等它壓下來' };
    return {
      how: B.sq.some((/** @type {any} */ s) => s.ty === 'ladder' && !s.down)
        ? '火在屋頂：派雲梯組「雲梯射水」'
        : tacHasCar(inc, ['21', '31'])
          ? '火在屋頂：雲梯車在路上' + tacCodeEta(inc, ['21', '31']) + '，到了就「雲梯射水」'
          : '火在屋頂，要從高處射水：按「現場車輛」叫雲梯車',
    };
  }
  const def = tacHowDefend(B, x);
  if (def) return { how: def, ...at };
  // 沒有人代管水源時，水快用完要先接水，不然再派人也滅不掉
  if (tacWaterOn(inc, B) && (inc.dry || !B.sop)) {
    const w = tacWaterState(inc)[0];
    if (/^(沒水了|只剩水箱|水不夠用)/.test(w)) {
      const k = wspSrc(inc).kind;
      return {
        how:
          w +
          '：' +
          (k === 'shuttle'
            ? '附近沒有消防栓，水庫車也進不來，只能靠幫浦車輪流運水：按「現場車輛」多叫幾輛幫浦車'
            : k === 'fill' && !tacHasCar(inc, ['61'])
              ? '附近沒有消防栓：按「現場車輛」叫水庫車送水'
              : '按「💧 水源」接水或加一條供水線，不然火滅不掉'),
        ...at,
      };
    }
  }
  // 油火：有泡沫的小組優先，沒有就先叫泡沫車
  const fuel = !!(B.chem && B.chem.fuel),
    fm = fuel ? B.sq.find((/** @type {any} */ s) => !s.down && tacCanFoam(s)) : null,
    oil = !fuel
      ? ''
      : fm
        ? '（油火要用泡沫，' + fm.cs + '有泡沫）'
        : tacHasCar(inc, ['57', '機'])
          ? '（油火要用泡沫，泡沫車在路上' + tacCodeEta(inc, ['57', '機']) + '）'
          : '（油火要用泡沫，直接射水會擴大：按「現場車輛」叫泡沫車）';
  // 停著警戒、沒有在射水的不算；有入室攻擊的先講
  const q =
    B.sq.find((/** @type {any} */ s) => !s.down && s.task === 'attack') ||
    B.sq.find(
      (/** @type {any} */ s) => !s.down && s.line && !s.tHold && ['trans', 'sky', 'master', 'hsearch'].includes(s.task),
    );
  if (q) {
    const mo = tacHowFire2(inc, B);
    if (mo) return { ...mo, how: q.cs + '已經去滅火，' + mo.how + oil };
    const t = q.task === 'attack' && q.tf >= 0 && q.tc >= 0 ? { f: q.tf, c: q.tc } : at,
      on = q.f === q.tf && q.c === q.tc;
    return {
      how:
        q.cs +
        (!q.line ? '正要去滅' : on || q.task !== 'attack' ? '正在滅' : '正拉水線去滅') +
        (t.f === undefined ? '' : tacNm(B, t.f, t.c)) +
        '的火；火變大就再派一組「' +
        tacBN(B, 'attack') +
        '」' +
        oil,
      ...t,
    };
  }
  if (!B.sq.some((/** @type {any} */ s) => s.ty === 'pump' && !s.down))
    return { how: '還沒有能拉水線的幫浦車：按「現場車輛」看多久到，或再叫一輛', ...at };
  const pu = B.sq.filter((/** @type {any} */ s) => s.ty === 'pump' && !s.down && s.task !== 'rit');
  if (pu.length && pu.every((/** @type {any} */ s) => s.cont))
    return {
      how: B.st.decon
        ? '拉水線的小組都沾到化學品，正在除污；趕時間就按「現場車輛」再叫幫浦車'
        : '拉水線的小組都沾到化學品，不能再進去：按「⚡ 下指令」開設除污站',
      ...at,
    };
  // 能拉水線的都累了：再派也撐不久，先叫生力軍
  if (pu.length && pu.every((/** @type {any} */ s) => s.task === 'idle' && !tacRested(s))) {
    const f = pu.reduce((/** @type {any} */ a, /** @type {any} */ b) => (b.fat < a.fat ? b : a));
    return { how: '拉水線的小組都在恢復體力（' + f.cs + '最快）：按「現場車輛」再叫幫浦車來輪替', ...at };
  }
  // 剛止完漏的幫浦組還穿著化學防護衣：不耐火，要先換回來
  const st = pu.filter((/** @type {any} */ q) => !TAC_PPE[q.ppe || 'F'].fire);
  if (st.length && st.length === pu.length) {
    const d = st.find((/** @type {any} */ q) => q.task === 'dress' && q.ppeT === 'F');
    return {
      how: d
        ? d.cs + '正在換回消防衣，換好再派他滅火'
        : st[0].cs + '穿的化學防護衣不耐火：先按「消防衣」換回來，再派他滅火',
      ...at,
    };
  }
  const sp = tacHowStand(B, x, pu);
  if (sp) return { how: sp, ...at };
  return tacHowOr(
    B,
    'attack',
    x,
    { how: '派' + (fm ? fm.cs : '幫浦組') + '去' + nm + '「' + tacBN(B, 'attack') + '」' + oil, ...at },
    /^pump$/,
  );
}

/** 餘燼 @param {any} B @returns {TacHow} */
function tacHowEmber(B) {
  const x = B.cells.find((/** @type {any} */ y) => y.emb);
  if (!x) return { how: '派一組上屋頂做「殘火處理」' };
  return {
    how:
      (tacBusyOn(B, ['overhaul']) ? '小組正在做殘火處理，下一處是' : '派一組去') +
      tacNm(B, x.f, x.c) +
      (tacBusyOn(B, ['overhaul']) ? '' : '做「殘火處理」'),
    f: x.f,
    c: x.c,
  };
}

/**
 * 化學現場：要進去的小組防護衣夠不夠；夠了回傳空字串，不夠就說先做什麼
 * @param {any} B @param {(q: any) => boolean} who 能做這件事的小組 @param {string} then 換好以後要做的事
 */
function tacHowSuit(B, who, then) {
  const need = tacSuitNeed(B),
    p = (/** @type {string} */ k) => (k === 'F' ? 0 : TAC_PPE[k].p),
    L = B.sq
      .filter((/** @type {any} */ q) => !q.down && q.task !== 'rit' && who(q))
      .sort((/** @type {any} */ a, /** @type {any} */ b) => +(b.ty === 'hazmat') - +(a.ty === 'hazmat'));
  if (!L.length || L.some((/** @type {any} */ q) => (!q.cont || tacIn(q)) && p(q.ppe || 'F') >= p(need))) return '';
  const d = B.sq.find((/** @type {any} */ q) => q.task === 'dress' && !q.down && p(q.ppeT) >= p(need));
  if (d) return d.cs + '正在換防護衣，換好' + then;
  const c = L.find((/** @type {any} */ q) => !q.cont && !tacIn(q));
  if (c) return '先選' + c.cs + '按「' + TAC_PPE[need].n + '」換防護衣，' + then;
  return B.st.decon
    ? L[0].cs + '沾到化學品，正在除污；洗完換上「' + TAC_PPE[need].n + '」' + then
    : L[0].cs + '沾到化學品：先按「⚡ 下指令」開設除污站';
}

/** 洩漏還沒停 @param {Incident} inc @param {any} B @returns {TacHow} */
function tacHowLeak(inc, B) {
  const at = { f: B.leak.f, c: B.leak.c },
    nm = tacNm(B, B.leak.f, B.leak.c);
  if (!inc.pow && tacGasPow(B))
    return { how: '室內有可燃氣體，開關電器就可能爆炸：先按「通報斷電」（在「現場車輛」），請電力公司從外面切', ...at };
  if (B.lift)
    return {
      how: (tacBusyOn(B, ['plug']) ? '小組正在' : '派一組去') + nm + '做「電梯斷電」，斷電前不要開車廂門',
      ...at,
    };
  const p = tacBusyOn(B, ['plug']);
  if (p) return { how: p.cs + '正在' + nm + '止漏，其他人先待在上風處', ...at };
  if (B.chem && !B.chem.fuel && !B.chemK) {
    if (tacBusyOn(B, ['ident'])) return { how: '正在確認是什麼化學品，知道以前先不要進去', ...at };
    const hz = (/** @type {any} */ q) => q.ty === 'hazmat' || q.epa,
      su = tacHowSuit(B, hz, '再派他「化物辨識」');
    if (su) return { how: su, ...at };
    return {
      how: B.sq.some((/** @type {any} */ q) => hz(q) && !q.down)
        ? '還不知道是什麼化學品：派化災組「化物辨識」'
        : tacHasCar(inc, ['51', '機'])
          ? '還不知道是什麼化學品：等化災車到了再「化物辨識」，先不要靠近' + tacCodeEta(inc, ['51', '機'])
          : '還不知道是什麼化學品，也沒有化災車：按「現場車輛」叫化災車',
      ...at,
    };
  }
  if (B.chem && !B.chem.fuel && B.chem.lv >= 3 && tacPPECap(inc).A < 2 && !B.sq.some((/** @type {any} */ q) => q.epa))
    return {
      how: tacHasCar(inc, ['51', '機'])
        ? '止漏要穿 A 級防護衣：等化災車到，其他人先待在上風處' + tacCodeEta(inc, ['51', '機'])
        : '止漏要穿 A 級防護衣，現場沒有：按「現場車輛」叫化災車',
      ...at,
    };
  const su =
    B.chem && !B.chem.fuel
      ? tacHowSuit(B, (q) => !tacCan(B, { ...q, cont: 0 }, 'plug', B.leak.f, B.leak.c), '再派他去' + nm + '「止漏」')
      : '';
  if (su) return { how: su, ...at };
  // 直接說派哪一組，免得派到沒換裝的
  const suited = B.sq.find(
    (/** @type {any} */ q) =>
      !q.down && q.task === 'idle' && tacSuitOK(B, q, { hz: 3 }) && !tacCan(B, q, 'plug', B.leak.f, B.leak.c),
  );
  const busy =
    !suited && tacCbOn(B) && B.sq.find((/** @type {any} */ q) => tacIn(q) && !q.down && tacSuitOK(B, q, { hz: 3 }));
  if (busy) return { how: busy.cs + '還在裡面「' + tacQN(B, busy) + '」，做完再派去' + nm + '「止漏」', ...at };
  if (suited && suited.rst)
    return { how: suited.cs + '剛出來正在恢復體力，休息好就會再去' + nm + '「止漏」；急的話可以直接派他', ...at };
  return {
    how:
      '派' +
      (B.chem && B.chem.fuel ? '救助組或幫浦組' : suited ? suited.cs : '穿好防護衣的小組') +
      '去' +
      nm +
      '「止漏」' +
      (B.chem && B.chem.fuel ? '，附近不能有火源' : ''),
    ...at,
  };
}

/** 氣體還沒散的房間都已經開窗（沒有窗的不算），再派人通風也沒有事做 @param {any} B */
const tacVapOpen = (B) => {
  const L = B.cells.filter((/** @type {any} */ x) => x.f >= B.bf && (x.cz || 0) > 0.08 && B.L.N[x.c] && B.L.N[x.c].win);
  return L.every((/** @type {any} */ x) => x.v) && B.cells.some((/** @type {any} */ x) => x.v);
};
/** 可以說明「為什麼不能去」的待命組：雲梯組、機器人與自衛消防編組本來就不做室內搜救，拿它們當理由會誤導 @param {any} B */
const tacIdleWho = (B) => {
  const L = B.sq.filter((/** @type {any} */ q) => q.task === 'idle' && !q.down && !q.sdb && !/^(ladder|robot)$/.test(q.ty) && tacReady(q)); // prettier-ignore
  return L.find((/** @type {any} */ q) => q.ty !== 'ems') || L[0];
};

/** 毒氣還沒散，但有人穿著防護衣閒著、還有房間沒看過：不用等，先派他進去找人 @param {any} B @returns {TacHow | null} */
function tacHowSuitIn(B) {
  if (B.out || !tacCbOn(B)) return null;
  for (const q of B.sq) {
    if (q.task !== 'idle' || q.down || q.cont || (q.ppe || 'F') === 'F' || !tacRested(q)) continue;
    const x = tacFirstUn(
      B,
      (y) =>
        !tacGoingTo(B, y) &&
        tacSuitOK(B, q, y) &&
        !tacCan(B, q, 'search', y.f, y.c) &&
        !tacRefuse(B, q, 'search', y.f, y.c),
    );
    if (x)
      return {
        how: q.cs + '穿著防護衣閒著，可以邊通風邊找人：派去' + tacNm(B, x.f, x.c) + '「' + tacBN(B, 'search') + '」',
        f: x.f,
        c: x.c,
      };
  }
  return null;
}

/** 毒氣還沒散 @param {any} B */
const tacHowVap = (B) =>
  tacBusyOn(B, ['ppv', 'npv', 'vent', 'hydro', 'vvent'])
    ? B.ppv && !B.out && !B.roof && !tacBusyOn(B, ['vent']) && !B.cells.some((/** @type {any} */ x) => x.v)
      ? '送風機開了，但毒氣沒有出口：再派一組「經窗排煙」，點有窗的房間開窗'
      : '正在通風，等濃度降下來'
    : B.out
      ? '用「水霧排煙」把氣體壓下來，人待在上風處'
      : tacVapOpen(B)
        ? '有氣體的房間窗戶都開了，等濃度降下來'
        : '派一組「正壓排煙」或「經窗排煙」通風，等濃度降下來';

/**
 * 人潮太擠：已經有小組在疏導就說在哪一區、到幾成，沒有才請玩家派
 * @param {any} B @param {any} jam 擠到進不去的格子 @param {string} pre @returns {TacHow}
 */
function tacHowCrowd(B, jam, pre) {
  const q = tacBusyOn(B, ['clear']),
    x = q ? B.cells.find((/** @type {any} */ y) => y.f === q.f && y.c === q.c) || jam : jam,
    nm = tacNm(B, x.f, x.c);
  return {
    how: pre + (q ? q.cs + '正在疏導' + nm + '，人多可以再派一組「人潮疏導」' : '派一組到' + nm + '「人潮疏導」'),
    f: x.f,
    c: x.c,
  };
}

/**
 * 侷限空間只有救助組能下去（消防組、濾毒罐都不行）：說救助組在哪、怎麼讓他下去
 * @param {Incident} inc @param {any} B @param {string} nm 待救者位置 @returns {string}
 */
function tacHowPit(inc, B, nm) {
  const R = B.sq.filter((/** @type {any} */ q) => !q.down && (q.ty === 'resc' || q.usar)),
    why = nm + '是侷限空間，只有救助組能下去：';
  if (!R.length)
    return (
      why + (tacHasCar(inc, ['71', '搜']) ? '救助車在路上' + tacCodeEta(inc, ['71', '搜']) : '按「現場車輛」叫救助車')
    );
  if (!B.pitGm) return '下去前要先量氣體：派一組到人孔做「氣體偵測」';
  const rit = R.find((/** @type {any} */ q) => q.task === 'rit');
  if (rit) return why + '把' + rit.cs + '從 RIT 改派「初期搜索」，RIT 換幫浦組來擔任';
  const on = R.find((/** @type {any} */ q) => q.task !== 'idle');
  if (on) return why + on.cs + '忙完上一位就會過去；想快一點就按「現場車輛」再叫一台救助車';
  return why + '選' + R[0].cs + '，按「初期搜索」再點' + nm;
}

/**
 * 有人等救、還沒有人過去：派得出人就說按鈕在哪，派不出來就說在等什麼
 * @param {Incident} inc @param {any} B @param {any} o 待救者 @returns {TacHow}
 */
function tacHowGo(inc, B, o) {
  const nm = tacNm(B, o.f, o.c),
    at = { f: o.f, c: o.c },
    who = o.p === 0 ? '有人在' + nm + '窗邊呼救：' : '';
  const pk = tacFocusPick(B, o.f, o.c);
  if (B.sc && B.sc.k === 'pit' && !pk.q && B.L.N[o.c].pipe) return { how: tacHowPit(inc, B, nm), ...at };
  if (pk.suit) {
    const su = tacHowSuit(B, (q) => !tacCan(B, { ...q, cont: 0 }, pk.k, o.f, o.c), '再派他去' + nm + '救人');
    if (su) return { how: su, ...at };
  }
  if (pk.q)
    return {
      how: who ? who + '先派人過去，按鈕在下面「待救的人」' : '派人去' + nm + '，可以直接按下面「待救的人」的按鈕',
      ...at,
    };
  if (tacBoatOnly(B, o.f, o.c)) {
    const boat = B.sq.find((/** @type {any} */ q) => q.ty === 'boat' && !q.down);
    return {
      how:
        nm +
        '離岸太遠，要靠救生艇：' +
        (boat
          ? boat.task === 'bsrch'
            ? '救生艇救完這一位就過去'
            : '救生艇正準備下水'
          : tacHasCar(inc, ['艇'])
            ? '救生艇在路上' + tacCodeEta(inc, ['艇'])
            : '按「現場車輛」叫救生艇'),
      ...at,
    };
  }
  const nw = who || nm + '還沒有人去：',
    idle = tacIdleWho(B),
    k = tacFocusPick(B, o.f, o.c).k,
    r = idle ? tacCan(B, idle, k, o.f, o.c) || tacRefuse(B, idle, k, o.f, o.c) : '';
  if (r) return { how: nw + idle.cs + '現在不能去，' + tacRStr(r).replace(/^拒絕：/, ''), ...at };
  return {
    how: B.sq.some((/** @type {any} */ q) => !q.down && tacReady(q))
      ? nw + '沒有空的小組可以去，選一組改派，或按「現場車輛」叫支援'
      : nw + '第一批小組還在準備裝備',
    ...at,
  };
}

/** 懸在外牆或陽台外的人 @param {any} B @param {any} x @returns {TacHow} */
function tacHowLedge(B, x) {
  const at = { f: x.f, c: x.c },
    nm = tacNm(B, x.f, x.c),
    q = tacBusyOn(B, ['ladder', 'rope']);
  if (q) return { how: q.cs + '正在用「' + tacBN(B, q.task) + '」接' + nm + '外牆的人', ...at };
  return {
    how:
      nm +
      '外牆有人懸著：派雲梯組「雲梯救援」，或派救助組上去「' +
      tacBN(B, 'rope') +
      '」' +
      (B.cush || x.f - B.bf > 7 ? '' : '，同時在下面鋪救生氣墊'),
    ...at,
  };
}

/** 等後送的傷患比救護車多：在路上的夠不夠、還要再叫幾台 @param {Incident} inc @param {any} B */
function tacHowAmb(inc, B) {
  const lack = B.pts.length - tacAmbFree(inc, B),
    way = S.units.filter((u) => u.inc === inc.id && isAmb(u) && u.st === 'go').length;
  if (way >= lack) return '救護車在路上（' + way + ' 台' + tacCarEta(inc, isAmb) + '），先在檢傷站把傷患照顧好';
  return '救護車不夠：按「現場車輛」再叫 ' + (lack - way) + ' 台' + (way ? '（另有 ' + way + ' 台在路上）' : '');
}

/** 已經有小組要去或正在這一處 @param {any} B @param {any} x */
const tacGoingTo = (B, x) =>
  B.sq.some((/** @type {any} */ q) => !q.down && q.tf === x.f && q.tc === x.c && q.task !== 'idle');
/** 這一組現在能不能去這裡做這件事 @param {any} B @param {any} q @param {string} k @param {any} x */
const tacCanGo = (B, q, k, x) =>
  !q.down && /^(pump|resc|crew)$/.test(q.ty) && !tacCan(B, q, k, x.f, x.c) && !tacRefuse(B, q, k, x.f, x.c);

/** 還沒搜的房間，照搜索順序挑下一間：民眾說有人的樓層、起火層、上一層、下一層，再往外 @param {any} B @param {(x: any) => boolean} [ok] */
function tacFirstUn(B, ok) {
  const pri = (/** @type {any} */ x) =>
    (x.f === B.hint ? -20 : 0) + Math.abs(x.f - B.of) - (x.f > B.of ? 0.5 : 0) + tacGd(B, 0, x.c) * 0.1;
  let b = null;
  for (const x of B.cells)
    if (x.ty === 'room' && x.f >= 0 && x.sl < 1 && (!ok || ok(x)) && (!b || pri(x) < pri(b))) b = x;
  return b;
}

/** 還有房間沒人看、也有人閒著：說出可以再派誰去哪裡搜 @param {any} B @returns {TacHow | null} */
function tacHowMore(B) {
  const x = tacFirstUn(B, (y) => !tacGoingTo(B, y)),
    q = x && B.sq.find((/** @type {any} */ y) => y.task === 'idle' && tacCanGo(B, y, 'search', x));
  return q
    ? { how: q.cs + '閒著，可以再派去' + tacNm(B, x.f, x.c) + '「' + tacBN(B, 'search') + '」', f: x.f, c: x.c }
    : null;
}

/** 派人去做這件事；現場沒有人能去就說為什麼（太累、沒氣、還沒除污） @param {any} B @param {string} k @param {any} x @param {TacHow} h @param {RegExp} [ty] @returns {TacHow} */
function tacHowOr(B, k, x, h, ty) {
  const L = B.sq.filter(
      (/** @type {any} */ q) => !q.down && q.task !== 'rit' && (ty || /^(pump|resc|crew)$/).test(q.ty),
    ),
    why = (/** @type {any} */ q) => tacCan(B, q, k, x.f, x.c) || tacRefuse(B, q, k, x.f, x.c);
  if (!L.length || L.some((/** @type {any} */ q) => !why(q))) return h;
  return {
    ...h,
    how: L[0].cs + '現在不能去：' + tacRStr(why(L[0])).replace(/^拒絕：/, '') + '。人手不夠就按「現場車輛」叫支援',
  };
}
