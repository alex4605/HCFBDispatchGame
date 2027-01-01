// 調車與借車：一張清單列出所有能來的車，每一種來源都有後果——
// 空（那一區或那個現場變薄）、累（召回休假的人，之後幾天排班變薄）、欠（鄰縣改天來要）
'use strict';
/** 鄰縣有哪些車、在哪個分隊；同一種借不只一台就從下一個分隊調 @type {Record<string, Record<string, string[]>>} */
const MA_CAR = {
  tn: {
    11: ['歸德', '關嶺', '仁安', '龍岫'],
    21: ['仁安'],
    31: ['永寧'],
    41: ['歸德', '永寧'],
    51: ['永寧'],
    57: ['龍岫'],
    61: ['龍岫', '關嶺'],
    71: ['仁安', '永寧'],
    75: ['仁安'],
    91: ['歸德', '仁安', '永寧'],
    搜: ['府城'],
    艇: ['龍岫'],
    指: ['府城'],
  },
  pt: {
    11: ['新園', '萬豐', '里溪', '高椰'],
    31: ['南屏'],
    41: ['南屏'],
    51: ['新園'],
    61: ['九安', '新園'],
    71: ['里溪', '萬豐'],
    75: ['南屏'],
    91: ['新園', '萬豐', '南屏'],
    搜: ['南屏'],
    艇: ['新園'],
  },
};
/** 鄰縣單台：集結時間（秒），同時借出越多越要往遠處調 */
const MA_CAR_PREP = 180,
  MA_CAR_MORE = 60;
/** 召回休假人員到隊要多久（秒）、之後幾天排班變薄 */
const HR_CALL_IN = 90,
  HR_CALL_DAYS = 3;
/** 義消車與民間重機械到場前的整備時間（秒） */
const VOL_PREP = 260,
  HVY_PREP = 420;
/** 有瓦礫的案件：民間怪手與吊車能把瓦礫搜索加快多少 */
const HVY_RATE = 1.35;

/** @typedef {{ src: 'own'|'case'|'rest'|'vol'|'hvy'|'ma', id: string, n: string, eta: number, sub: string, u?: Unit }} BorrowRow */

/** 路上要多久；過不去回傳 null。u 可以是還沒建立的車 @param {Incident} inc @param {{code:string,x:number,y:number}} u */
const borrowEta = (inc, u) => etaTo(/** @type {Unit} */ (u), inc);

/** 分隊同一種車還剩幾台待命 */
const borrowLeft = (u) =>
  S.units.filter((v) => v !== u && v.si === u.si && v.code === u.code && v.st === 'idle').length;

/** 別的案件上的車能不能抽；不能時回傳原因 @param {Unit} u */
function borrowHeld(u) {
  const src = u.inc != null ? findInc(u.inc) : null;
  if (u.hTo != null || (u.load || 0) > 0) return '載著傷患';
  if (!src) return '';
  if (src.train) return '訓練中';
  if (u.st !== 'work') return '';
  if (isAmb(u)) return '正在處置傷患';
  for (const B of tacHistBoards(src)) {
    if (B.st && B.st.icp && B.st.icp.u === u.id) return '擔任指揮站';
    const q = B.sq.find((x) => x.u === u.id);
    if (q && (tacIn(q) || q.down || q.carry || (q.bCarry && q.bCarry.length))) return '人員還在裡面';
  }
  return '';
}

/** 自家待命、休假中與在外面的車 @param {Incident} inc @param {string[]} codes @returns {BorrowRow[]} */
function borrowOwn(inc, codes) {
  /** @type {BorrowRow[]} */
  const L = [];
  for (const u of S.units) {
    if (codes.indexOf(u.code) < 0 || u.ma || u.vol || u.trainee || u.gone || u.inc === inc.id) continue;
    if (!limOK(u, codes, null, inc) || !fleetCanRun(u)) continue;
    const away = u.st !== 'idle';
    if (away && ((u.st !== 'go' && u.st !== 'work' && u.st !== 'back') || borrowHeld(u))) continue;
    if (!away && boatNeedsTow(u) && !boatTowOf(u)) continue;
    const e = borrowEta(inc, u);
    if (e === null) continue;
    const base = { id: 'u' + u.id, n: u.cs, u };
    if (away) {
      const src = u.inc != null ? findInc(u.inc) : null;
      L.push({
        ...base,
        src: src ? 'case' : 'own',
        eta: e,
        sub: src
          ? '從「' + KIND[src.k].n + '」抽走，那邊' + (wmpChainAt(src, u) < 0 ? '少一車' : '會斷水（正在供水）')
          : '歸隊途中，直接轉過去',
      });
      continue;
    }
    const hc = hrCheck(u, false),
      n = borrowLeft(u);
    if (hc.ok)
      L.push({
        ...base,
        src: 'own',
        eta: e + hc.delay,
        sub: SPOT[u.si].n + (n ? '還剩 ' + n + ' 台' : '就沒有這種車了'),
      });
    else if (hrCallNeed(u))
      L.push({
        ...base,
        src: 'rest',
        eta: e + HR_CALL_IN,
        sub: '召回 ' + hrCallNeed(u) + ' 人，' + SPOT[u.si].n + '之後 ' + HR_CALL_DAYS + ' 天人手變少',
      });
  }
  return L.sort((a, b) => a.eta - b.eta);
}

/** 義消的車與民間重機械：每案各一次 @param {Incident} inc @param {string[]} codes @returns {BorrowRow[]} */
function borrowVol(inc, codes) {
  /** @type {BorrowRow[]} */
  const L = [],
    got = inc.volCar || {};
  const at = volNear(inc);
  if (at && codes.includes('16') && !got.pump) {
    const g = stnGate(at.si),
      e = borrowEta(inc, { code: '16', x: g[0], y: g[1] });
    if (e !== null)
      L.push({ src: 'vol', id: 'vpump', n: at.n + '義消幫浦車', eta: e + VOL_PREP, sub: '要等人從家裡趕來，車小水少' });
  }
  if (codes.includes('71') && borrowRub(inc) && !inc.hvyT)
    L.push({ src: 'hvy', id: 'vhvy', n: '民間怪手與吊車', eta: HVY_PREP, sub: '只能清瓦礫，搜索比較快；不能救人' });
  return L;
}
/** 這個現場有沒有瓦礫要清 @param {Incident} inc */
const borrowRub = (inc) => tacHistBoards(inc).some((B) => B.cells && B.cells.some((x) => x.rub));

/** 鄰縣：每種車每縣一列，借走一台就換下一個分隊 @param {Incident} inc @param {string[]} codes @returns {BorrowRow[]} */
function borrowMa(inc, codes) {
  /** @type {BorrowRow[]} */
  const L = [],
    wait = maMCV(inc) ? 0 : MA_NO_MCV;
  for (const cty of Object.keys(MA_CAR)) {
    const e = maEntry(MA_DEF[cty].from),
      out = S.units.filter((u) => u.ma && !u.gone && MA_DEF[u.ma].cty === cty);
    if (!e) continue;
    for (const c of codes) {
      const st = MA_CAR[cty][c];
      const run = st && borrowEta(inc, { code: c, x: e[0], y: e[1] });
      if (run == null) continue;
      L.push({
        src: 'ma',
        id: 'm' + cty + ':' + c,
        n: maCtyCs(cty, c, st[out.filter((u) => u.code === c).length % st.length]).cs,
        eta: Math.round(MA_CAR_PREP + out.length * MA_CAR_MORE) + wait + run,
        sub: MA_DEF[cty].grp + '・' + maCostTxt(maAskCost(inc, cty, true)),
      });
    }
  }
  return L.sort((a, b) => a.eta - b.eta);
}

/** 所有能來的車 @param {Incident} inc @param {string} k TAC_REQ 的車種鍵 @returns {BorrowRow[]} */
function borrowList(inc, k) {
  const codes = /** @type {string[]} */ ((TAC_REQ.find((r) => r[0] === k) || [])[2] || []);
  return [...borrowOwn(inc, codes), ...borrowVol(inc, codes), ...borrowMa(inc, codes)];
}

/** 從原本的案件或歸隊途中抽出來 @param {Unit} u */
function borrowFree(u) {
  const src = u.inc != null ? findInc(u.inc) : null;
  if (src) {
    wmpTaken(src, wmpChainAt(src, u));
    if (src.hist) tacHistRecallToStage(src, u.id);
    if (src.rev) src.rcHold = S.t + 60;
    radio(src, '受理', u.cs + ' 改派支援其他案件，現場請自行調整。');
  }
  u.inc = null;
  crewDown(u);
  home(u);
}

/** 叫一台 @param {Incident} inc @param {string} id 清單列的 id @param {string} [mode] */
function borrowGo(inc, id, mode) {
  let cs = '';
  if (id === 'vpump') cs = volPump(inc);
  else if (id === 'vhvy') cs = borrowHvy(inc);
  else if (id[0] === 'm') cs = borrowMaGo(inc, id.slice(1));
  else {
    const u = findUnit(+id.slice(1));
    if (u && borrowUnit(inc, u, mode)) cs = sentAs(inc, u).cs;
  }
  reindex();
  if (cs) msg = '已叫 ' + cs;
  return !!cs;
}
/** 自家的車：待命直接出動、休假先召回、在外面的先抽出來 @param {Incident} inc @param {Unit} u @param {string} [mode] */
function borrowUnit(inc, u, mode) {
  const m = isAmb(u) ? mode || 'BLS' : null;
  relDel(inc, u);
  if (u.st !== 'idle') {
    if (borrowHeld(u)) return false;
    borrowFree(u);
    return send(inc, u, m, true);
  }
  const call = hrCheck(u, m === 'ALS').ok ? 0 : hrCallNeed(u);
  if (call) hrCallIn(u.si, call);
  if (!send(inc, u, m)) return false;
  if (call) {
    u.turn += HR_CALL_IN - HR_DELAY_RECALL;
    radio(inc, u.cs, '召回休假 ' + call + ' 人，到隊後出動。');
  }
  return true;
}
/** 鄰縣單台：用人情或評鑑換，同一案同一縣市只算一次 @param {Incident} inc @param {string} key 縣市:車種 */
function borrowMaGo(inc, key) {
  const [cty, c] = key.split(':'),
    row = borrowMa(inc, [c]).find((r) => r.id === 'm' + key),
    e = maEntry(MA_DEF[cty].from);
  if (!row || !e) return '';
  const cost = maAskCost(inc, cty, true).rep;
  if (cost && S.rep - cost < 5) {
    msg = '評鑑太低，又沒有人情，現在開不了口';
    return '';
  }
  const st = MA_CAR[cty][c].find((s) => maCtyCs(cty, c, s).cs === row.n);
  if (!st) return '';
  const u = maJoin(inc, {
    key: cty,
    code: c,
    ...maCtyCs(cty, c, st),
    e,
    prep: row.eta - (borrowEta(inc, { code: c, x: e[0], y: e[1] }) || 0),
  });
  if (!u) return '';
  maAskPay(inc, cty, true);
  radio(inc, '受理', '向' + MA_DEF[cty].grp + '借 ' + u.cs + '，集結後進入轄區。');
  return u.cs;
}
/** 民間怪手與吊車 @param {Incident} inc */
function borrowHvy(inc) {
  inc.hvyT = S.t + HVY_PREP;
  radio(inc, '受理', '已聯絡民間怪手與吊車，約 ' + Math.round(HVY_PREP / 60) + ' 分鐘到場清瓦礫。');
  return '民間怪手與吊車';
}
/** 怪手到場後瓦礫搜索的加成 @param {Incident} inc */
const hvyRate = (inc) => (inc.hvyT && S.t >= inc.hvyT ? HVY_RATE : 1);

/** 最近的義消分隊 @param {Incident} inc */
function volNear(inc) {
  let si = -1,
    bd = INF;
  for (let i = 0; i < S.nst; i++) {
    const d = Math.abs(SPOT[i].p[0] - inc.x) + Math.abs(SPOT[i].p[1] - inc.y);
    if (d < bd) {
      bd = d;
      si = i;
    }
  }
  return si < 0 ? null : { si, n: SPOT[si].n };
}
/** 義消的幫浦車：任務結束就地解散 @param {Incident} inc */
function volPump(inc) {
  const at = volNear(inc);
  if (!at) return '';
  const u = addU(at.si, '16');
  Object.assign(u, { temp: 1, vol: 1, cs: at.n + '義消16', stn: at.n + '義消分隊' });
  reindex();
  if (!send(inc, u)) {
    u.gone = 1;
    return '';
  }
  u.turn = VOL_PREP;
  inc.volCar = { ...inc.volCar, pump: 1 };
  radio(inc, u.cs, '義消集合中，人到齊就出發。');
  return u.cs;
}
