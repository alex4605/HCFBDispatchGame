// 結案條件的「下一步」：依現場實際狀況說明現在該做什麼、在哪裡（用詞與指令列的按鈕名稱一致）
'use strict';

/** @typedef {{ how: string, f?: number, c?: number }} TacHow 下一步的說明；有 f、c 時可以點去看位置 */

/** 現場有沒有正在做這些事的小組 @param {any} B @param {string[]} ks */
const tacBusyOn = (B, ks) => B.sq.find((/** @type {any} */ q) => !q.down && ks.includes(q.task));

/** 有沒有這幾種車到場或在路上 @param {Incident} inc @param {string[]} codes */
const tacHasCar = (inc, codes) => S.units.some((u) => u.inc === inc.id && codes.includes(u.code) && u.st !== 'back');

/** 還沒斷電：回傳該做的事，已斷電就回傳空字串 @param {Incident} inc @param {any} B */
function tacHowPower(inc, B) {
  if (!(B.pwOn || (B.rf && B.rf.h > 0 && inc.pow < 2))) return '';
  return inc.pow === 1
    ? '等電力公司斷電，約 ' + tacRS(inc.powT) + '；斷電前不要射水、不要碰'
    : '先按下面的「通知斷電」，斷電前不要射水、不要碰';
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

/** 火還沒滅 @param {Incident} inc @param {any} B @returns {TacHow} */
function tacHowFire(inc, B) {
  let x = null;
  for (const y of B.cells) if (y.h >= 0.04 && (!x || y.h > x.h)) x = y;
  const at = x ? { f: x.f, c: x.c } : {},
    nm = x ? tacNm(B, x.f, x.c) : '';
  const pw = tacHowPower(inc, B);
  if (pw) return { how: pw, ...at };
  if (B.gasL && B.gasL.t > 0) return { how: '瓦斯還沒關閥，先別滅管線的火：用水線保護周圍、救瓦礫下的人', ...at };
  if (B.chem && B.chemK && tacCP(B.chem).wr)
    return { how: B.chem.n + '遇水會反應，不能射水：派化災組用「中和／覆蓋」蓋乾砂', ...at };
  if (!x) {
    if (B.ext && B.ext.h > 0)
      return { how: '火在' + tacNm(B, B.ext.f, B.ext.c) + '窗外：派雲梯射水或入室從窗口射水', f: B.ext.f, c: B.ext.c };
    if (tacBusyOn(B, ['master', 'sky'])) return { how: '火在屋頂：雲梯正在射水，等它壓下來' };
    return { how: '火在屋頂：派雲梯組「雲梯射水」，或派水線上屋頂' };
  }
  const oil = B.chem && B.chem.fuel ? '（油火要用泡沫，直接射水會擴大）' : '';
  const q = B.sq.find(
    (/** @type {any} */ s) =>
      !s.down && (s.task === 'attack' || (s.line && ['trans', 'sky', 'master', 'hsearch'].includes(s.task))),
  );
  if (q) {
    const t = q.task === 'attack' && q.tf >= 0 && q.tc >= 0 ? { f: q.tf, c: q.tc } : at,
      on = q.f === q.tf && q.c === q.tc;
    return {
      how:
        q.cs +
        (!q.line ? '正要去滅' : on || q.task !== 'attack' ? '正在滅' : '正拉水線去滅') +
        (t.f === undefined ? '' : tacNm(B, t.f, t.c)) +
        '的火；火變大就再派一組「' +
        tacTN(B, 'attack') +
        '」' +
        oil,
      ...t,
    };
  }
  if (!B.sq.some((/** @type {any} */ s) => s.ty === 'pump' && !s.down))
    return { how: '還沒有能拉水線的幫浦車：按「現場車輛」看多久到，或再叫一輛', ...at };
  return { how: '派幫浦組去' + nm + '「' + tacTN(B, 'attack') + '」' + oil, ...at };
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

/** 洩漏還沒停 @param {Incident} inc @param {any} B @returns {TacHow} */
function tacHowLeak(inc, B) {
  const at = { f: B.leak.f, c: B.leak.c },
    nm = tacNm(B, B.leak.f, B.leak.c);
  if (B.lift)
    return {
      how: (tacBusyOn(B, ['plug']) ? '小組正在' : '派一組去') + nm + '切斷電梯電源、鎖住煞車，斷電前不要開車廂門',
      ...at,
    };
  const p = tacBusyOn(B, ['plug']);
  if (p) return { how: p.cs + '正在' + nm + '止漏，其他人先待在上風處', ...at };
  if (B.chem && !B.chem.fuel && !B.chemK) {
    if (tacBusyOn(B, ['ident'])) return { how: '正在確認是什麼化學品，知道以前先不要進去', ...at };
    return {
      how: B.sq.some((/** @type {any} */ q) => q.ty === 'hazmat' && !q.down)
        ? '還不知道是什麼化學品：派化災組「化物辨識」'
        : tacHasCar(inc, ['51', '機'])
          ? '還不知道是什麼化學品：等化災車到了再「化物辨識」，先不要靠近'
          : '還不知道是什麼化學品，也沒有化災車：按「現場車輛」叫化災車',
      ...at,
    };
  }
  if (B.chem && !B.chem.fuel && B.chem.lv >= 3 && tacPPECap(inc).A < 2 && !B.sq.some((/** @type {any} */ q) => q.epa))
    return { how: '止漏要穿 A 級防護衣，現場沒有：按「現場車輛」叫化災車', ...at };
  return {
    how:
      '派' +
      (B.chem && B.chem.fuel ? '救助組或幫浦組' : '穿好防護衣的小組') +
      '去' +
      nm +
      '「止漏」' +
      (B.chem && B.chem.fuel ? '，附近不能有火源' : ''),
    ...at,
  };
}

/** 毒氣還沒散 @param {any} B */
const tacHowVap = (B) =>
  tacBusyOn(B, ['ppv', 'npv', 'vent', 'hydro', 'vvent'])
    ? '正在通風，等濃度降下來'
    : B.out
      ? '用「水霧排煙」把氣體壓下來，人待在上風處'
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
 * 有人等救、還沒有人過去：派得出人就說按鈕在哪，派不出來就說在等什麼
 * @param {Incident} inc @param {any} B @param {any} o 待救者 @returns {TacHow}
 */
function tacHowGo(inc, B, o) {
  const nm = tacNm(B, o.f, o.c),
    at = { f: o.f, c: o.c },
    who = o.p === 0 ? '有人在' + nm + '窗邊呼救：' : '';
  if (tacFocusPick(B, o.f, o.c).q)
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
            ? '救生艇在路上'
            : '按「現場車輛」叫救生艇'),
      ...at,
    };
  }
  const nw = who || nm + '還沒有人去：';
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
  if (q) return { how: q.cs + '正在用「' + tacTN(B, q.task) + '」接' + nm + '外牆的人', ...at };
  return {
    how:
      nm +
      '外牆有人懸著：派雲梯組「雲梯救援」，或派救助組上去「' +
      tacTN(B, 'rope') +
      '」' +
      (B.cush || x.f - B.bf > 7 ? '' : '，同時在下面鋪救生氣墊'),
    ...at,
  };
}

/** 等後送的傷患比救護車多：在路上的夠不夠、還要再叫幾台 @param {Incident} inc @param {any} B */
function tacHowAmb(inc, B) {
  const lack = B.pts.length - tacAmbFree(inc, B),
    way = S.units.filter((u) => u.inc === inc.id && isAmb(u) && u.st === 'go').length;
  if (way >= lack) return '救護車在路上（' + way + ' 台），先在檢傷站把傷患照顧好';
  return '救護車不夠：按「現場車輛」再叫 ' + (lack - way) + ' 台' + (way ? '（另有 ' + way + ' 台在路上）' : '');
}

/** 還有人待救 @param {Incident} inc @param {any} B @param {number} left @returns {TacHow} */
function tacHowSave(inc, B, left) {
  const pol = B.rtf
    ? B.rtf.pol.reduce((/** @type {number} */ n, /** @type {any} */ p) => n + (p.carry > 0 ? p.carry : 0), 0)
    : 0;
  const led = B.cells.find((/** @type {any} */ x) => x.ledge && x.vic > 0);
  if (led) return tacHowLedge(B, led);
  const pin = B.cells.filter((/** @type {any} */ x) => x.pin > 0 && x.vic > 0);
  const pwAll = B.water || B.wire !== undefined ? tacHowPower(inc, B) : '';
  if (pwAll) return { how: pwAll };
  const jam = B.cells.find((/** @type {any} */ x) => x.vic > 0 && (x.crowd || 0) > 0.5);
  if (jam) return tacHowCrowd(B, jam, '人太擠進不去：');
  const sub = B.cells.find((/** @type {any} */ x) => x.sub);
  if (sub)
    return {
      how: tacBusyOn(B, ['bsrch'])
        ? '人沉在水裡：救生艇正在搜，救護組在岸邊準備急救'
        : B.sq.some((/** @type {any} */ q) => q.ty === 'boat')
          ? '人沉在水裡：救生艇從最後看到的位置開始「水面搜救」'
          : tacHasCar(inc, ['艇'])
            ? '人沉在水裡，要靠救生艇：救生艇在路上，先請目擊民眾指出位置'
            : '人沉在水裡，要靠救生艇：按「現場車輛」叫救生艇',
      f: sub.f,
      c: sub.c,
    };
  const L = tacFocusList(B);
  if (L.length) {
    const un = L.filter((l) => !tacFocusBy(B, l.f, l.c)),
      o = un.find((l) => tacFocusPick(B, l.f, l.c).q) || un[0];
    if (!o) return { how: '看得到的人都有小組過去了，等他們帶出來', f: L[0].f, c: L[0].c };
    return tacHowGo(inc, B, o);
  }
  if (pin.length) {
    const pw = tacHowPower(inc, B);
    if (pw) return { how: pw, f: pin[0].f, c: pin[0].c };
    const x = pin.find((/** @type {any} */ y) => !(y.exP > 0)) || pin[0],
      nm = tacNm(B, x.f, x.c),
      at = { f: x.f, c: x.c };
    if (x.exP > 0)
      return { how: '正在破壞' + nm + '把人救出來（' + Math.round(x.exP * 100) + '%），救護組先在旁邊處置', ...at };
    const w = B.sq.find(
      (/** @type {any} */ q) => !q.down && q.tf === x.f && q.tc === x.c && ['stab', 'shore', 'extr'].includes(q.task),
    );
    if (w)
      return {
        how:
          w.cs +
          (w.task === 'extr'
            ? '準備破壞' + nm + '救人'
            : '正在做' + nm + '的「' + tacTN(B, w.task) + '」，穩住就能破壞') +
          '，救護組先在旁邊處置',
        ...at,
      };
    const go = (tacBusyOn(B, ['stab', 'shore', 'extr']) ? '還有一處：再' : '') + '派救助組到';
    if (x.rub ? !x.shore : !x.stab)
      return { how: go + nm + '「' + (x.rub ? '支撐' : '車輛穩固') + '」，再「破壞救援」', ...at };
    return { how: go + nm + '「破壞救援」', ...at };
  }
  if (pol && pol >= left) return { how: '警方正在把傷患帶出來，救護組在外面準備接手' };
  if (B.sq.reduce((/** @type {number} */ n, /** @type {any} */ q) => n + tacSqCarry(q), 0) + pol >= left)
    return { how: '小組正在把人帶出來' };
  if (B.water && tacBusyOn(B, ['throw', 'bsrch', 'trv'])) return { how: '小組正在救水裡的人，救護組在岸邊準備接手' };
  if (B.water) return { how: '岸邊的小組可以「拋繩救援」，離岸太遠就靠救生艇「水面搜救」' };
  const un = B.cells.some((/** @type {any} */ x) => x.ty === 'room' && x.sl < 1);
  if (!un) return { how: '初步搜過了還少人：派小組「次級搜索」，找浴室、儲藏室、床底這些會躲人的地方' };
  const sr = B.sq.filter((/** @type {any} */ q) => !q.down && /^(search|search2|locate)$/.test(q.task)).length;
  if (sr) return { how: sr + ' 組正在逐' + (B.out ? '區' : '間') + '搜索，還沒找到人；去問現場民眾可以縮小範圍' };
  return { how: '還不知道人在哪：派小組逐' + (B.out ? '區' : '間') + '「初期搜索」，或去問現場民眾' };
}

/** 威脅還沒排除：暖區有傷患還沒人去就先派人 @param {any} B @returns {TacHow} */
function tacHowThreat(B) {
  const o = tacFocusList(B).find((l) => tacRtfZone(B, l.f, l.c) === 'warm' && !tacFocusBy(B, l.f, l.c));
  return o
    ? {
        how:
          '警方壓制中；' +
          tacNm(B, o.f, o.c) +
          '在黃色暖區，' +
          (tacBusyOn(B, ['rtf']) ? '再派' : '派') +
          '一組「編成 RTF」跟著警方進去救人',
        f: o.f,
        c: o.c,
      }
    : { how: '警方壓制中；紅色熱區不能進，等警方清出黃色暖區再進去救人' };
}

/** 情緒與精神急症 @param {Incident} inc @param {any} B @returns {TacHow} */
function tacHowPsych(inc, B) {
  const P = B.psych,
    at = P.pat ? { f: P.pat.f, c: P.pat.c } : {};
  const go = (/** @type {string} */ how) => ({ how, ...at });
  if (P.phase === 'rtf') return go(P.polArrived ? '警方正在控制現場，先不要靠近' : '先退到屋外，等警方到場');
  if (P.handedOver) return go('救護組正在送他上救護車');
  if (P.phase === 'handover') return go('警方已經控制住：派救護組「強制約束」，再送上救護車');
  if (P.phase === 'injured') return go('他受傷流血了：派救護組「身體評估」止血，再送上救護車');
  const g = tacBusyOn(B, ['guide', 'restrain']);
  if (P.assessed && g) return go(g.cs + '正在帶他上救護車');
  const d = tacBusyOn(B, ['deesc']),
    fo = tacBusyOn(B, ['force']);
  if (P.doorLocked && fo) return go(fo.cs + '正在破壞進入，門開了再接近他');
  if (P.doorLocked && d && !P.triedTalkUnresp)
    return go(d.cs + '正在隔著門跟他說話；他一直不開門，就派救助或幫浦組「破壞進入」');
  if (P.doorLocked)
    return go(
      P.triedTalkUnresp
        ? '門鎖著、裡面沒有回應：' +
            (B.sq.some((/** @type {any} */ q) => !q.down && (q.ty === 'pump' || q.ty === 'resc'))
              ? '派救助或幫浦組「破壞進入」'
              : tacHasCar(inc, ['11', '12', '15', '16', '71'])
                ? '等救助或幫浦車到場破門'
                : '救護組開不了鎖，按「現場車輛」叫幫浦車或救助車來破門')
        : '門鎖著：派一組隔著門「言語降階」請他開門；來不及就派救助或幫浦組「破壞進入」',
    );
  const as = tacBusyOn(B, ['assess']);
  if (!P.assessed)
    return go(
      P.emo > 58
        ? d
          ? d.cs + '正在安撫他，情緒 ' + Math.round(P.emo) + '，降到 58 以下就能評估'
          : '派一組「言語降階」，情緒從 ' + Math.round(P.emo) + ' 降到 58 以下才能評估'
        : as
          ? as.cs + '正在做身體評估，做完就知道要不要送醫'
          : '情緒穩定了：派救護組「身體評估」',
    );
  if (P.canDeclineNow && P.emo <= 50) return go('不用強制就醫：按下面的「' + P.prof.declineLbl + '」就能結案');
  if (P.cog >= 45 && !P.legalMet)
    return go(
      P.emo <= 45
        ? '他願意就醫：在下面按「引導」，再點屋外，陪他上救護車'
        : d
          ? d.cs + '正在安撫他，情緒降到 45 以下就能陪他上救護車'
          : '再「言語降階」一次，情緒降到 45 以下就能陪他上救護車',
    );
  return go('符合強制就醫：派救護組「強制約束」，再送上救護車');
}

/** 各場景自己的完成條件（爆裂物、積水、尚未確認的房間）；已經另外列出的不重複 @param {Incident} inc @param {any} B */
function tacSceneItems(inc, B) {
  /** @type {any[]} */
  const out = [];
  if (B.eod) {
    const E = B.eod,
      jam = B.cells.find((/** @type {any} */ x) => (x.crowd || 0) > 0.3),
      at = { f: 0, c: B.oc };
    out.push({
      ok: !!E.disarmed,
      tx: E.disarmed ? '爆裂物已排除' : '爆裂物未排除',
      ...(!B.zone
        ? {
            how: tacBusyOn(B, ['zone'])
              ? '小組正在劃設管制區，其他人不要靠近包裹'
              : '任何人都不要靠近包裹：先派一組「劃設管制區」',
            ...at,
          }
        : jam
          ? tacHowCrowd(B, jam, '圍觀的人太近：')
          : !E.found
            ? {
                how: tacBusyOn(B, ['ident'])
                  ? '正在遠距檢查包裹，其他人不要靠近'
                  : B.sq.some((/** @type {any} */ q) => q.ty === 'robot' || q.ty === 'hazmat')
                    ? '派機器人或化災組對包裹「化物辨識」，其他人不要靠近'
                    : tacHasCar(inc, ['51', '機'])
                      ? '要用機器人或化災組遠距檢查包裹：化災車在路上，其他人不要靠近'
                      : '要用機器人或化災組遠距檢查包裹：按「現場車輛」叫化災車',
                ...at,
              }
            : !(E.pol >= POL_ST.here)
              ? { how: '確認是爆裂物：等刑事局防爆小組到場拆解', ...at }
              : { how: '防爆小組拆解中（' + Math.round(E.disarm * 100) + '%），維持封鎖', ...at }),
    });
  }
  if (B.water && B.water.mode === 'flood') {
    const lv = B.water.floodLv || 0;
    out.push({
      ok: lv <= 0.25,
      tx: lv <= 0.25 ? '積水已退' : '積水 ' + Math.round(lv * 100) + '%',
      how:
        tacHowPower(inc, B) ||
        (tacBusyOn(B, ['drain']) ? '抽水中，降到 25% 以下人就能走進去救人' : '水太深走不進去：派幫浦組「抽水排水」'),
    });
  }
  if (B.chk) {
    const x = tacCel(B, B.chk.f, B.chk.c),
      nm = tacNm(B, B.chk.f, B.chk.c);
    out.push({
      ok: x.sl >= 1 && !!B.chk.pol,
      tx: x.sl < 1 ? '待確認' + nm : B.chk.pol ? '已交給警方' : '待警方接手',
      f: B.chk.f,
      c: B.chk.c,
      how:
        x.sl >= 1
          ? '已確認住戶狀況：保持現場，等警方接手'
          : B.sq.some((/** @type {any} */ q) => !q.down && (q.ty === 'pump' || q.ty === 'resc'))
            ? tacBusyOn(B, ['force', 'search', 'search2'])
              ? '小組正在破門進' + nm + '確認'
              : '派救助或幫浦組「破壞進入」' + nm + '，再搜索確認'
            : '救護組開不了鎖：按「現場車輛」叫幫浦車或救助車來破門',
    });
  }
  return out;
}

/** 現在該做的事：有人在窗邊等救又沒人過去就先救人，其餘照結案條件的順序 @param {Incident} inc @param {any} B @param {any[]} items @returns {any} */
function tacNextOf(inc, B, items) {
  if (B.done) return null;
  const o = B.psych ? null : tacFocusList(B).find((l) => l.p === 0 && !tacFocusBy(B, l.f, l.c));
  if (o) return tacHowGo(inc, B, o);
  return items.find((x) => !x.ok && x.how);
}

/** 手機的地圖上方：一行「下一步」，點了打開態勢面板看細節 @param {Incident} inc @param {any} B */
function tacNextMob(inc, B) {
  if (!isMob() || TAC.mPane) return '';
  const nx = tacNextOf(inc, B, tacCloseItems(inc, B));
  return nx
    ? '<button class="twn" data-tmpane="side"><b>下一步</b><span>' + esc(nx.how) + '</span><i>詳情 ›</i></button>'
    : '';
}

/** 結案條件的「下一步」一行，知道位置的可以點去看 @param {any} B @param {any} nx */
function tacNextHTML(B, nx) {
  return (
    '<div class="tcnx"><span><b>下一步</b> ' +
    esc(nx.how) +
    '</span>' +
    (nx.f >= 0 && nx.c >= 0
      ? '<button data-tsee="' +
        nx.f +
        ':' +
        nx.c +
        '" title="在平面圖上看' +
        esc(tacNm(B, nx.f, nx.c)) +
        '">📍 看位置</button>'
      : '') +
    '</div>'
  );
}
