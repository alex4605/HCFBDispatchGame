// 跟鄰縣的人情帳：借了幾台、哪一種，改天對方來要。沒有期限，拖越久、婉拒越多次，下次來得越慢越少
'use strict';
const MA_CTY = { tn: '府城市', pt: '南屏縣' };
/** 對方來要時的事由：依他們上次借出的車種 */
const MA_ASK = {
  91: '大量傷病患',
  95: '大量傷病患',
  61: '工廠火警',
  51: '工廠火警',
  57: '工廠火警',
  71: '建物倒塌',
  搜: '建物倒塌',
  43: '山林火警',
  艇: '水域救援',
};

/** 某縣市的帳：owe 我們欠的車種與台數、cr 對方欠我們的台數、day 開始欠的那天、no 欠著時婉拒的次數 @param {string} cty @returns {MutualLedger} */
function maLed(cty) {
  // 舊存檔的互助信用平分給兩個鄰縣
  if (!S.maLed) {
    const c = S.maCredit || 0;
    S.maLed = {
      tn: { owe: {}, cr: Math.ceil(c / 2), day: 0, no: 0 },
      pt: { owe: {}, cr: Math.floor(c / 2), day: 0, no: 0 },
    };
    delete S.maCredit;
  }
  return S.maLed[cty];
}
const maOweN = (cty) => Object.values(maLed(cty).owe).reduce((a, n) => a + n, 0);

/** 借了一台：對方欠我們的先抵掉 @param {string} cty @param {string} code */
function maOwe(cty, code) {
  const L = maLed(cty);
  if (L.cr > 0) {
    L.cr--;
    return;
  }
  if (!maOweN(cty)) L.day = S.day;
  L.owe[code] = (L.owe[code] || 0) + 1;
}

/** 還了幾台：先還同車種，其他車種也算數，多的變成對方欠我們 @param {string} cty @param {string[]} codes */
function maPay(cty, codes) {
  const L = maLed(cty);
  const rest = codes.filter((c) => !maPayOne(L, c));
  for (let i = 0; i < rest.length; i++) if (!maPayOne(L, Object.keys(L.owe)[0])) L.cr++;
  L.no = 0;
  L.day = S.day;
}
/** @param {MutualLedger} L @param {string | undefined} c */
function maPayOne(L, c) {
  if (!c || !L.owe[c]) return false;
  if (!--L.owe[c]) delete L.owe[c];
  return true;
}

/** 對方來得多慢：1 為平常；欠越久、婉拒越多次越慢 @param {string} cty */
function maSlow(cty) {
  const L = maLed(cty);
  if (!maOweN(cty)) return L.cr > 0 ? 0.85 : 1;
  return 1 + Math.min(1, (S.day - L.day) * 0.08) + Math.min(1, L.no * 0.4);
}

/** 帳目的說法 @param {string} cty */
function maLedTxt(cty) {
  const L = maLed(cty),
    o = Object.entries(L.owe);
  if (o.length)
    return '欠' + o.map(([c, n]) => CODE[c].n + ' ' + n).join('、') + (L.no ? '・婉拒過 ' + L.no + ' 次' : '');
  return L.cr ? '對方欠我們 ' + L.cr + ' 台' : '互不相欠';
}

/** 欠著人情的鄰縣來要什麼：優先要上次借給我們的車種，最多三台 @param {string} cty */
function maAskNeed(cty) {
  const need = [];
  let left = 3;
  for (const [c, n] of Object.entries(maLed(cty).owe).sort((a, b) => b[1] - a[1])) {
    const k = Math.min(n, left);
    if (k) need.push({ c: c === '搜' ? 'usar' : c, n: k });
    left -= k;
  }
  return need;
}
