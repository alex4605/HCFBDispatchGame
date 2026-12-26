// 工具：標準 3 階底盤產生器（底盤升級同步強化制動與車體剛性，降低出勤車禍與報廢風險）
export function mkChassis(
  w1: number,
  p1: number,
  w2: number,
  p2: number,
  c2: number,
  w3: number,
  p3: number,
  c3: number,
  labelTag?: string,
) {
  const t = labelTag || '';
  const w0 = Math.round(w1 * 0.92);
  return {
    // 老車：只出現在臨危受命模式的開局車隊，買不到也改不回來
    0: {
      n: '逾齡機械底盤',
      short: 'Lv.0 老車',
      maxW: w0,
      maxP: p1,
      spd: 0.9,
      pSave: 0,
      cost: -Math.round(c2 * 0.6),
      crashMult: 1.12,
      crashSev: 1.1,
      pumpK: 0.85,
      airK: 0.9,
      desc: '超過使用年限的' + t + '底盤（載重 ' + w0 + ' kg｜車速 -10%｜出水與氣瓶容量較低｜車禍風險 +12%）',
    },
    1: {
      n: '傳統機械底盤＋交流發電機',
      short: 'Lv.1 傳統底盤',
      maxW: w1,
      maxP: p1,
      spd: 1.0,
      pSave: 0,
      cost: 0,
      crashMult: 1.0,
      crashSev: 1.0,
      desc: '出廠標準' + t + '機械底盤（載重 ' + w1 + ' kg｜供電 ' + p1.toFixed(1) + ' kW）',
    },
    2: {
      n: '電控高扭力底盤＋發電機組（高功率）',
      short: 'Lv.2 電控底盤',
      maxW: w2,
      maxP: p2,
      spd: 1.08,
      pSave: 0,
      cost: c2,
      crashMult: 0.88,
      crashSev: 0.85,
      desc:
        '電控高扭力' +
        t +
        '底盤＋高功率發電機組（載重 ' +
        w2 +
        ' kg｜供電 ' +
        p2.toFixed(1) +
        ' kW｜車速 +8%｜車禍風險 -12%）',
    },
    3: {
      n: '現代高扭力底盤＋發電機組＋智慧配電盤',
      short: 'Lv.3 智慧底盤',
      maxW: w3,
      maxP: p3,
      spd: 1.15,
      pSave: 0.15,
      cost: c3,
      crashMult: 0.78,
      crashSev: 0.7,
      desc:
        '現代高頂' +
        t +
        '底盤＋智慧配電盤（載重 ' +
        w3 +
        ' kg｜供電 ' +
        p3.toFixed(1) +
        ' kW｜全車省電 15%｜車速 +15%｜車禍風險 -22%）',
    },
  };
}
