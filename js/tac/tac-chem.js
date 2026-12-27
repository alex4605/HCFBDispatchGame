// 戰術指揮：化學災害——防護裝備（消防衣／A／B／C 級）、化學品洩漏與濃度擴散、化物辨識、止漏、除污、環保署化災應變隊
'use strict';
// 防護等級：消防衣帽鞋（預設，耐火）、C 級（濾毒罐、防濺，不耐火、不能進濃煙缺氧）、B 級（空氣呼吸器＋防濺）、A 級（氣密全身）
const TAC_PPE = {
  F: { n: '消防衣', p: 1, fire: 1 },
  C: { n: 'C級', p: 1 },
  B: { n: 'B級', p: 2 },
  A: { n: 'A級', p: 3 },
};
// 化學品：lv 需要的防護等級（1 C、2 B、3 A）；fl 可燃（偵測器量得到 LEL）；h2s 為硫化氫
/** 化學品：n 名稱、lv 危害等級、fl 可燃、h2s、tox 毒性倍率、lelk 等欄位依品項而定 @type {{n:string,lv:number,[k:string]:any}[]} */
const TAC_CHEM = [
  { n: '氨氣', lv: 3 },
  { n: '氯氣', lv: 3 },
  { n: '鹽酸', lv: 2 },
  { n: '甲苯', lv: 2, fl: 1 },
  { n: '硫化氫', lv: 3, h2s: 1 },
  { n: '丙酮', lv: 2, fl: 1 },
];
const TAC_WASTE = [
  { n: '廢溶劑（甲苯、丙酮混合）', lv: 2, fl: 1 },
  { n: '強酸廢液', lv: 2 },
];
const TAC_FUEL = { n: '汽油', lv: 1, fl: 1, fuel: 1 };
// 化災車（化學災害車、機場／特殊化學消防車）每輛攜帶的 A、B 級防護衣套數
const TAC_PPEK = { 51: { A: 2, B: 2 }, 機: { A: 2, B: 2 } };
function tacPPECap(inc) {
  const c = { A: 0, B: 0 };
  for (const u of onScene(inc)) {
    const k = TAC_PPEK[u.code];
    if (k && u.st === 'work') {
      c.A += k.A;
      c.B += k.B;
    }
  }
  return c;
}
function tacPPEUsed(B, lv, ex) {
  return B.sq.filter((q) => q !== ex && !q.epa && q.ppe === lv).reduce((a, q) => a + q.n, 0);
}
// 換裝：人員須在屋外；A、B 級受化災車套數限制（化災應變隊自備，不受限）；套數不足 3 人時以 2 人編組進入
function tacPPE(inc, B, q, lv, quiet) {
  const say = (s) => {
    if (!quiet) msg = q.cs + '：' + s;
    return false;
  };
  if (q.ty === 'ladder' || q.ty === 'robot') return say('此組不需換裝');
  if (tacIn(q)) return say('人員在室內，需先撤出才能換裝');
  if (q.down) return say('該組已倒地');
  if (q.cont) return say('人員受化學污染，須先至除污站除污再換裝');
  if (q.task === 'station') return say('駐守站點中，請先撤除站點');
  if ((q.ppe || 'F') === lv && q.task !== 'dress') return say('已是' + TAC_PPE[lv].n);
  if (q.n0) q.n = q.n0;
  if ((lv === 'A' || lv === 'B') && !q.epa) {
    const cap = tacPPECap(inc)[lv],
      av = cap - tacPPEUsed(B, lv, q);
    if (!cap) return say('現場沒有化災車，沒有' + TAC_PPE[lv].n + '防護衣');
    if (av < 2) return say(TAC_PPE[lv].n + '防護衣已用完（共 ' + cap + ' 套）');
    if (av < q.n) {
      q.n0 = q.n;
      q.n = av;
      if (!quiet)
        radio(inc, q.cs, TAC_PPE[lv].n + '防護衣只剩 ' + av + ' 套，以 ' + av + ' 人編組，其餘人員車邊待命。');
    }
  }
  q.prev = null;
  q.task = 'dress';
  q.wk = 0;
  q.ppeT = lv;
  q.tf = -1;
  q.tc = 0;
  if (!quiet)
    radio(
      inc,
      q.cs,
      '收到，換穿' + TAC_PPE[lv].n + (lv === 'F' ? '帽鞋' : '防護') + '，約 ' + tacRS(tacDressT(q, lv)) + '。',
    );
  return true;
}
// 換裝時間（模擬秒，×10＝現場時間）：A 級含著裝協助與著裝前檢查，B 級含空氣呼吸器，C 級為防護衣加濾毒罐面罩，F 為換回消防衣
// 化災組（化災車 51、機場／特殊化學消防車 機）約 A 7.5／B 4／C 2.5 分鐘；其他組約 A 10／B 6／C 3.3 分鐘；環保署化災應變隊約 A 6／B、C 2 分鐘
const tacHzQ = (q) => q.ty === 'hazmat' || q.code === '51' || q.code === '機';
const tacDressT = (q, lv) =>
  (lv === 'F'
    ? 10
    : q.epa
      ? lv === 'A'
        ? 35
        : 12
      : tacHzQ(q)
        ? lv === 'A'
          ? 45
          : lv === 'B'
            ? 25
            : 15
        : lv === 'A'
          ? 60
          : lv === 'B'
            ? 35
            : 20) / (lv === 'F' ? 1 : q.vcfg && q.vcfg.hazSpd ? q.vcfg.hazSpd : 1);
/** 沒有除污站時，用幫浦車水線緊急粗除污要幾秒（約現場 4 分鐘） */
const TAC_GROSS_T = 24;
/** 現場沒有除污站：受污染的小組在屋外由幫浦車水線沖洗、脫除裝備後才能再受命 @param {any} inc @param {any} B @param {any} q @param {number} dt */
function tacGrossDecon(inc, B, q, dt) {
  if (!q.cont || B.st.decon || q.down || q.ty === 'robot' || q.task !== 'idle') {
    q.gdT = 0;
    return;
  }
  if (!q.gdT) radio(inc, q.cs, '現場沒有除污站，先用幫浦車水線沖洗、脫掉外層裝備，緊急粗除污。');
  q.gdT = (q.gdT || 0) + dt;
  if (q.gdT < TAC_GROSS_T) return;
  q.gdT = 0;
  q.cont = 0;
  radio(inc, q.cs, '緊急粗除污完成，換上備用裝備，可以再受命。');
}
/** 油料外洩起火後多久會流光（模擬秒，×10＝現場時間） */
const LEAK_BURN = 600;
// 化學品洩漏：濃度 cz（0～1）由洩漏源向相鄰空間擴散，室外順風擴散較快；止漏後慢慢消散
// 危害等級 hz：依濃度與化學品需要的防護等級換算（0 無、1 低、2 中、3 高）
function tacChemStep(inc, B, dt) {
  if (!B.chem) return;
  const lk = B.leak,
    W = B.W;
  if (lk && lk.on) {
    const x = tacCel(B, lk.f, lk.c);
    x.cz = 1;
    if (B.chem.fuel && x.fu < 0.8) x.fu = 0.8; // 油品持續外洩，起火點撲不熄
    if (B.chem.fuel && x.h > 0.05) x.h = Math.max(x.h, x.wet ? 0.18 : 0.35);
    // 油槽不是無限的：一直沒人堵得住、邊漏邊燒約 100 分鐘（現場時間）就流光，山區缺水時才不會永遠滅不掉
    if (B.chem.fuel && x.h > 0.05 && (lk.burn = (lk.burn || 0) + dt) > LEAK_BURN) {
      lk.on = 0;
      radio(inc, '現場', tacNm(B, lk.f, lk.c) + '的油料已經燒光，不再外洩，剩下地面殘火。');
    }
  }
  const isSol = tacCP(B.chem).ph === 's';
  const N = B.cells.length,
    add = (B._cadd && B._cadd.length === N ? B._cadd : (B._cadd = new Float32Array(N))).fill(0);
  for (const x of B.cells) {
    if (!(x.cz > 0)) continue;
    for (const cc of tacNb(B, x.f, x.c)) {
      const y = B.cells[x.f * W + cc];
      if (isSol && (x.cz < 0.35 || (y.cz || 0) >= 0.14)) continue;
      const wf = B.wind ? tacWF(B, x.c, cc) : 1,
        rate = isSol ? 0.002 : B.out ? 0.05 : 0.022,
        m = dt * rate * (x.cz - (y.cz || 0)) * wf * (tacShut(B, x.f, x.c, cc) ? 0.2 : 1) * tacCbBar(B, x);
      if (m > 0) add[x.f * W + cc] += m;
    }
    // 蒸氣比空氣重：往下一層的樓梯間沉降、比空氣輕往上散（見 cbrne.js）
    // 消散：室外較快；止漏後、開窗通風、射水稀釋都會加快
    x.cz = Math.max(
      0,
      x.cz -
        dt * ((B.out ? 0.004 : 0.0015) + (lk && lk.on ? 0 : 0.004) + (x.wet && !isSol ? 0.01 : 0) + (x.v ? 0.014 : 0)),
    );
  }
  for (let i = 0; i < add.length; i++)
    if (add[i] > 0) {
      const y = B.cells[i];
      y.cz = Math.min(isSol && !(lk && lk.f === y.f && lk.c === y.c) ? 0.14 : 1, (y.cz || 0) + add[i]);
    }
  const L = B.chem.fuel ? 0 : B.chem.lv;
  for (const x of B.cells) {
    x.hz = !L || !(x.cz > 0.06) ? 0 : Math.max(1, Math.min(L, x.cz > 0.55 ? L : x.cz > 0.25 ? L - 1 : 1));
    // 受困者暴露在化學品中也會惡化
    // 毒化攻擊：毒劑靠揮發擴散，多數人是吸入低濃度蒸氣，等得到化災車（東京地鐵沙林事件絕大多數人存活）
    // 化學洩漏、實驗室、捷運車廂：受困者會自行遠離、摀住口鼻，惡化較慢；待在有牆的室內（就地避難）再減半
    if (x.vic > 0 && x.hz)
      x.vh -=
        dt *
        0.002 *
        x.hz *
        (B.chem.tox || 1) *
        (B.sc && B.sc.k === 'tchem' ? 0.3 : B.sc && (/chem|lab/.test(B.sc.k) || (B.T && B.T.subchem)) ? 0.55 : 1) *
        (B.out && B.L.N[x.c].walled ? 0.5 : 1);
  }
  tacCbStep(inc, B, dt);
}
// 每幀：換裝、化學暴露、防護衣受熱、C 級的限制、空氣與體力、除污；回傳 true 表示這一幀已用掉
function tacHazStep(inc, B, q, dt) {
  if (q.task === 'dress') {
    q.wk += dt;
    if (q.wk >= tacDressT(q, q.ppeT)) {
      q.wk = 0;
      q.ppe = q.ppeT;
      lgPpeUse(inc, q, q.ppe);
      q.task = 'idle';
      if (q.ppe === 'F' && q.n0) {
        q.n = q.n0;
        q.n0 = 0;
      }
      radio(inc, q.cs, '換裝完成（' + TAC_PPE[q.ppe].n + '）。');
    }
    return true;
  }
  if (q.task === 'decon') {
    if (!B.st.decon) {
      q.task = 'idle';
      q.dcNeed = 0;
      q.dqw = 0;
      if (Array.isArray(B.dqs)) {
        const i = B.dqs.indexOf(q.u);
        if (i >= 0) B.dqs.splice(i, 1);
      }
      if (B.dq === q.u) B.dq = (Array.isArray(B.dqs) && B.dqs[0]) || null;
      return true;
    }
    tacDeconStep(inc, B, q, dt);
    return true;
  }
  if (q.task === 'zone') {
    q.wk += dt;
    if (q.wk >= (q.ty === 'hazmat' || q.epa ? 3 : 6)) {
      q.wk = 0;
      q.task = 'idle';
      tacZoneSet(inc, B, q);
    }
    return true;
  }
  // 野火：露天作業不背空氣呼吸器，但濃煙中會受傷
  if (B.wild && tacIn(q)) {
    q.air = 1;
    const x = tacCel(B, q.f, q.c);
    if (x.s > 0.55) {
      q.hp -= dt * 0.008;
      if (!q.smW) {
        q.smW = 1;
        radio(inc, q.cs, '濃煙中作業，沒有空氣呼吸器，人員嗆傷，往上風處移動！');
      }
    } else q.smW = 0;
  }
  const lv = q.ppe || 'F',
    P = TAC_PPE[lv];
  if (!tacIn(q)) {
    // 受污染的小組：除污站開設後自動前往除污（立即 return true 避免被低壓/體力自動返場覆蓋）
    if (
      q.cont &&
      B.st.decon &&
      !q.down &&
      q.ty !== 'robot' &&
      (q.task === 'idle' ||
        q.task === 'rit' ||
        q.task === 'hold' ||
        (q.task === 'ppv' && !(B.leak && B.leak.on) && !tacVapLeft(B)))
    ) {
      if (q.task === 'ppv') B.ppv = 0;
      q.task = 'decon';
      q.wk = 0;
      q.side = tacDcn(B).side;
      radio(inc, q.cs, '前往' + TAC_SDN[q.side] + '側除污站除污。');
      return true;
    }
    tacGrossDecon(inc, B, q, dt);
    return false;
  }
  if (q.down || q.ty === 'robot') return false;
  const x = tacCel(B, q.f, q.c),
    hz = x.hz || 0;
  if (hz > 0 && (hz >= 2 || lv !== 'F') && !(B.chem && B.chem.util)) q.cont = Math.max(q.cont || 0, Math.min(3, hz)); // 污染程度：依暴露的危害等級（1 輕～3 重）
  if (lv === 'F' && hz >= 2) lgRuinCheck(inc, B, q);
  if (hz > P.p) {
    q.hp -= dt * 0.006 * (hz - P.p) * (lv === 'F' ? 1.2 : 1);
    if (!q.hzW) {
      q.hzW = 1;
      radio(inc, q.cs, '人員遭受化學暴露（' + (B.chemK ? B.chem.n : '不明化學品') + '），防護等級不足！');
      tacEvt(inc, B, 'danger', q.cs + ' 化學暴露（' + tacNm(B, q.f, q.c) + '）', 1);
    }
    if (q.hp < 0.3) tacDown(inc, B, q, '化學暴露');
    // 短時間強攻：暴露到一個程度就先出來，換下一組
    else if (q.hzPush && q.task === 'attack' && q.hp < 0.6) {
      q.hzPush = 0;
      radio(inc, q.cs, '暴露時間到了，撤出除污，請下一組接手。');
      tacOrder(inc, q, 'exit', -1, 0, 1);
    }
  } else q.hzW = 0;
  // 化學防護衣不耐火（禁水固體以乾砂／D 類滅火劑覆蓋時可短時承受較高輻射熱；51 升級防火纖維防護衣可提高耐熱門檻）
  const wrNeut = q.task === 'neut' && B.chem && tacCP(B.chem).wr;
  const hzFire = q.vcfg && q.vcfg.hazFire ? q.vcfg.hazFire : 1;
  if (!P.fire && !wrNeut && x.h > 0.25 * hzFire) {
    q.hp -= (dt * 0.05 * x.h) / hzFire;
    if (!q.htW) {
      q.htW = 1;
      radio(inc, q.cs, TAC_PPE[lv].n + '防護衣不耐火，遇火受熱，立即撤離！');
    }
    if (q.task !== 'exit') {
      q.prev = null;
      q.task = 'exit';
      q.tf = -1;
      q.tc = 0;
    }
    if (q.hp < 0.3) tacDown(inc, B, q, '防護衣受熱損壞');
  } else if (!P.fire && wrNeut && x.h > 0.85) q.hp -= dt * 0.008;
  // C 級沒有空氣呼吸器：不耗氣，但不能進濃煙、缺氧或高濃度區
  if (lv === 'C') {
    q.air = 1;
    if (x.s > 0.3 || x.o2 < 19.5 || hz > 1 || (B.chem && B.chem.noC && hz > 0)) {
      q.hp -= dt * 0.02;
      if (!q.cW) {
        q.cW = 1;
        radio(
          inc,
          q.cs,
          (q.sdb || q.tcert ? '沒有空氣呼吸器，遇到' : 'C 級濾毒罐無法應付') +
            (hz > 1 ? '高濃度化學品' : x.o2 < 19.5 ? '缺氧環境' : '濃煙') +
            '，撤出！',
        );
      }
      if (q.task !== 'exit') {
        q.prev = null;
        q.task = 'exit';
        q.tf = -1;
        q.tc = 0;
      }
    }
  }
  // A、B 級：較耗氣、較易疲勞（輕量化材質可減緩疲勞）
  if (lv === 'A' || lv === 'B') {
    q.air -= (dt / TAC_AIR) * (lv === 'A' ? 0.25 : 0.15);
    q.fat = Math.min(
      1.2,
      q.fat + (dt / 220) * (lv === 'A' ? 0.8 : 0.4) * (q.vcfg && q.vcfg.hazFat ? q.vcfg.hazFat : 1),
    );
  }
  return false;
}
// 化物辨識：化災組（比色檢知管／FTIR 拉曼／遙測光譜儀）或化災應變隊（預設攜帶式 FTIR／拉曼光譜儀）辨識化學品名稱與危害區
function tacIdent(inc, B, q, dt) {
  if (!B.chem) {
    q.task = 'idle';
    radio(inc, q.cs, tacNm(B, q.f, q.c) + '偵檢結果：未檢出化學品。');
    return;
  }
  if (B.chemK) {
    q.task = 'idle';
    return;
  }
  const detM = q.vcfg && q.vcfg.detMult ? q.vcfg.detMult : 1;
  const idM = q.vcfg && q.vcfg.identMult ? q.vcfg.identMult : 1;
  const standoff = !!(q.vcfg && q.vcfg.standoffSpec);
  const effM = q.epa ? detM : detM * idM;
  q.wk += dt;
  if (q.wk < ((q.epa ? 8 : 25) * (tacCP(B.chem).det === 'bio' ? 1.8 : 1)) / effM) return;
  q.wk = 0;
  const x = tacCel(B, q.f, q.c);
  const hit =
    x.cz > (standoff ? 0.01 : 0.03) || (standoff && tacNb(B, q.f, q.c).some((o) => (tacCel(B, q.f, o).cz || 0) > 0.03));
  if (!hit) {
    q.task = 'idle';
    radio(
      inc,
      q.cs,
      tacNm(B, q.f, q.c) + (standoff ? '與相鄰隔間遙測光譜掃描' : '偵檢') + '未檢出，請往洩漏源方向偵檢。',
    );
    return;
  }
  B.chemK = 1;
  q.task = 'idle';
  const tool = q.epa
    ? '（攜帶式 FTIR／拉曼光譜儀）'
    : standoff
      ? '（遙測型光譜儀遠距掃描）'
      : idM > 1.5
        ? '（攜帶式 FTIR／拉曼光譜儀）'
        : '';
  radio(
    inc,
    q.cs,
    '化物辨識完成' +
      tool +
      '：' +
      B.chem.n +
      '，須著' +
      ['', 'C', 'B', 'A'][B.chem.lv] +
      '級以上防護進入熱區' +
      (B.chem.fl ? '，具可燃性' : '') +
      '。危害區已劃設。',
  );
  tacEvt(inc, B, 'milestone', '化物辨識：' + B.chem.n + '（' + q.cs + '）');
}
// 止漏：在洩漏源作業（化災應變隊最快、化災組次之，其他小組很慢）
function tacPlug(inc, B, q, dt) {
  const lk = B.leak;
  if (!lk || !lk.on || lk.f !== q.f || lk.c !== q.c) {
    q.task = 'idle';
    if (lk && !lk.on) radio(inc, q.cs, '洩漏已止住。');
    else radio(inc, q.cs, '此處不是洩漏源。');
    return;
  }
  // 進度記在洩漏源上：換瓶、除污後回來接著做
  const ch = B.chem || {};
  const need = Math.max(
    1,
    ch.veh
      ? q.ty === 'resc'
        ? 10
        : 14
      : ch.util
        ? 10
        : ch.fuel && B.k === 'gasstn'
          ? 12 // 加油站有緊急遮斷鈕，按下去再關管線閥約 2 分鐘；油罐車破口才要慢慢堵
          : tacCP(ch).ph === 's'
            ? 8
            : q.epa
              ? 15
              : q.ty === 'hazmat'
                ? 35
                : 70,
  );
  lk.pw = (Number.isFinite(lk.pw) ? lk.pw : 0) + dt / need;
  if (lk.pw < 1) return;
  lk.pw = 1;
  lk.on = 0;
  q.task = 'idle';
  radio(
    inc,
    q.cs,
    ch.plug
      ? ch.plug
      : ch.veh
        ? '以止漏膠泥、木塞封住油箱破口並拔除電瓶線，油料停止外洩；地面油漬請撒木屑或吸油棉吸附。'
        : ch.fuel
          ? '已關閉緊急遮斷閥並止漏，油料停止外洩。'
          : '止漏完成，' + (B.chemK && ch.n ? ch.n : '化學品') + '停止外洩。',
  );
  tacEvt(inc, B, 'milestone', '止漏完成（' + q.cs + '）');
}
// 毒化災應變隊到場：加入一組（自備 A／B／C 級，不受化災車套數限制）
function tacEpaSync(inc, B) {
  if (inc.epa !== EPA_ST.here || B.sq.some((q) => q.epa)) return;
  B.sq.push({
    u: 'epa',
    epa: 1,
    cs: inc.epaTr ? '實習毒化災應變隊' : '毒化災應變隊',
    sk: inc.epaTr ? 'rookie' : undefined,
    code: '毒',
    ty: 'epa',
    n: 4,
    ...tacSquadBase(B.arr),
    ppe: 'B',
    cyl: 3,
  });
  tacEvt(inc, B, 'milestone', inc.epaTr ? '實習毒化災應變隊在場' : '毒化災應變隊到場');
}
// 指令限制：受污染需先除污；毒化災應變隊、化災組能做的事
function tacHazCan(B, q, k) {
  if (q.cont && !tacIn(q) && k !== 'exit' && k !== 'move' && !/^ppe/.test(k)) return '人員受化學污染，需先到除污站除污';
  if (q.task === 'dress' && !/^ppe/.test(k)) return '換裝中';
  if (
    q.epa &&
    !['ident', 'plug', 'gas', 'move', 'exit', 'search', 'search2', 'zone', 'dike', 'neut', 'snatch', 'vent'].includes(
      k,
    ) &&
    !/^ppe/.test(k)
  )
    return '毒化災應變隊只執行化物辨識、止漏、氣體偵測、通風與搜索';
  if (k === 'ident' && q.ty !== 'hazmat' && !q.epa && !(B.eod && q.ty === 'robot'))
    return '需要化災車的偵檢器材（化災組）或毒化災應變隊';
  if (k === 'plug' && !(B.leak && B.leak.on)) return '目前沒有洩漏需要止漏';
  if (k === 'plug' && B.leak.np) return '管道內持續產生的硫化氫無法止漏，請往人孔送風（正壓排煙）';
  return '';
}
// 幕僚建議
function tacHazHints(inc, B, add) {
  if (B.chem && !B.chemK)
    add(
      1,
      '疑似化學品洩漏：派化災組' +
        (inc.epa === EPA_ST.here ? '或毒化災應變隊' : '') +
        '化物辨識，辨識前進入熱區一律著 A 級。',
    );
  if (B.leak && B.leak.on) {
    const lc = tacCel(B, B.leak.f, B.leak.c),
      P = tacCP(B.chem);
    if (lc.h > 0.25 && !B.chem.fuel)
      add(
        0,
        B.chemK && P.wr
          ? B.chem.n + '洩漏起火（禁水）：嚴禁射水！派著防護衣化災組以「中和／覆蓋」乾砂悶熄兼止漏。'
          : '洩漏源同時起火（防護衣不耐火）：先由消防機器人、屋外砲塔／過渡射水' +
              (B.chem.fl ? '或泡沫' : '') +
              '壓制火勢，降溫後再派化災組著防護衣止漏。',
      );
    else
      add(
        1,
        B.chem.veh
          ? '車輛漏油：派救助組或幫浦組「止漏」（止漏膠泥、木塞、拔電瓶線，約 1～2 分鐘），地面油料以「中和／覆蓋」撒木屑、吸油棉吸附；禁止火源，備妥水線或滅火器。'
          : B.chem.fuel
            ? '油料持續外洩：先關閉緊急遮斷並止漏，泡沫車壓制油火（射水會擴大油火）。'
            : B.leak.np
              ? '管道裡一直冒出毒氣，堵不住：從人孔持續送風，進去的人要背空氣呼吸器。'
              : '洩漏持續：派員著適當防護止漏' + (inc.epa === EPA_ST.here ? '（毒化災應變隊最快）' : '') + '。',
      );
  }
  if (
    B.chem &&
    !B.chem.fuel &&
    !B.st.decon &&
    (B.sq.some((q) => q.cont) || B.cells.some((x) => x.hz >= 2) || B.pts.some((p) => p.cont))
  )
    add(1, '需開設除污站（設在上風處的暖區），受污染人員與傷患除污後才能再派、才能送醫。');
  if (tacCbOn(B)) {
    const P = tacCP(B.chem),
      D = B.dcn;
    if (!B.zone && (B.chemK || B.cells.some((x) => x.hz > 0)))
      add(
        1,
        '劃設管制區：熱區、暖區、冷區，指揮站與集結區設在上風處（' +
          (tacUpSide(B) ? TAC_SDN[tacUpSide(B)] + '側' : '外圍') +
          '）。',
      );
    if (B.chemK && D && B.st.decon && D.mode !== P.dec && !(P.dec === 'dry' && !P.wr))
      add(
        1,
        B.chem.n +
          (P.wr
            ? '遇水反應：除污站只能乾除污！'
            : '是' + (P.cor ? '腐蝕性' : '') + TAC_PHN[P.ph] + '，除污站要改濕除污。'),
      );
    if (D && B.st.decon && tacDownSide(B, D.side))
      add(1, '除污站在下風處，應移到上風處（' + (tacUpSide(B) ? TAC_SDN[tacUpSide(B)] + '側' : '') + '）。');
    if (B.chemK && P.wr && B.sq.some((q) => q.line && q.f >= 0))
      add(0, B.chem.n + '遇水反應：禁止射水，用乾砂覆蓋（中和／覆蓋）。');
    if (B.chemK && P.ph === 'l' && B.leak && !B.cells.some((x) => x.dike))
      add(2, '外洩液體與射水的廢水要先圍堵（沙包、吸附棉），避免流入排水溝。');
    if (B.dwn && B.dwn.r > 0.05 && !B.dwn.mode) add(1, '化學品飄向下風處民眾：疏散或廣播就地避難（關窗、關空調）。');
    if (B.pts.some((p) => p.cont) && !B.st.mdecon && B.pts.filter((p) => p.cont).length >= 3)
      add(2, '受污染傷患多：開設大量除污（兩側消防車噴霧形成沖淋通道）。');
  }
  if (B.chem && !B.chem.fuel && !inc.epa) add(2, '可請求毒化災應變隊支援（約 20～35 分鐘後出發）。');
  if (
    B.wind &&
    B.sq.some(
      (q) =>
        !tacIn(q) && q.ty === 'pump' && TAC_SDV[q.tside][0] * B.wind.d[0] + TAC_SDV[q.tside][1] * B.wind.d[1] > 0.5,
    ) &&
    B.cells.some((x) => x.h > 0.3)
  )
    add(2, '有車輛停在下風側（' + B.wind.nm + '），濃煙與毒性煙流會吹向人車，指揮站與集結區應設在上風處。');
}
