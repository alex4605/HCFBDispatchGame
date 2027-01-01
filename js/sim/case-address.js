// 報案地址：台灣 119 常見的報法——里程碑、地標前／附近、電箱／電桿編號、路燈編號、門牌
'use strict';
/** 災點的正式地址 @param {string} k 案類 @param {number[]} c 災點 @param {string} z 地區 @param {boolean} hidL 沒納管的農地工廠：沒有正式名稱，報案人只說得出在哪片田裡 @returns {string} */
function siteAddr(k, c, z, hidL) {
  // 衝出跑道、迫降的飛機停在跑道旁的草地（air-landing.js）
  if (LDG_T[k] && AP && z === 'airport' && c[1] === AP.y0 + AL.runways[0] - 1) return '港都國際機場 跑道旁';
  return hidL
    ? ruralAddr(c[0], c[1])
    : LMK_NEXT
      ? lmkName(LMK_NEXT)
      : z === 'airport'
        ? '港都國際機場 ' +
          ({ 10: '航廈大廳', 11: '滑行道／停機坪', 12: '塔台周邊', 19: '貨運站', 20: '修護保養廠', 21: '油庫' }[
            CROP[K(c[0], c[1])]
          ] ||
            (KIND_SET.airTerminal.has(k)
              ? '航廈大廳'
              : KIND_SET.airHangar.has(k)
                ? '修護保養廠'
                : KIND_SET.airApron.has(k)
                  ? '滑行道／停機坪'
                  : pick(['航廈大廳', '滑行道／停機坪', '修護保養廠'])))
        : z === 'forest'
          ? '山區產業道路 ' + (1 + Math.floor(rng() * 30)) + 'K'
          : !inCity(c[0], c[1])
            ? ruralAddr(c[0], c[1])
            : industryAddr(c[0], c[1]) ||
              pick(RDN) + (rng() < 0.5 ? '路' : '街') + (1 + Math.floor(rng() * 500)) + '號';
}
/** 定位系統給的大概位置 */
function addrHintOf(onHw, z) {
  return onHw
    ? '國道沿線'
    : z === 'airport'
      ? '小澳機場周邊'
      : z === 'port'
        ? '港區周邊'
        : z === 'forest'
          ? '山區'
          : z === 'rural'
            ? '鄉間／郊區'
            : '市區基地台';
}
/** 最近的地標與距離 @returns {{ m: any, d: number } | null} */
function nearLmkOf(c) {
  if (LMK_NEXT) return null;
  let b = null,
    bd = 7;
  for (const m of LMK) {
    if (m.hid) continue;
    const mx = m.x0 + m.w / 2,
      my = m.y0 + m.h / 2,
      dd = Math.abs(c[0] - mx) + Math.abs(c[1] - my);
    if (dd < bd) {
      bd = dd;
      b = { m, d: dd };
    }
  }
  return b;
}
/** 電箱或電桿編號 */
function poleCue() {
  return rng() < 0.45
    ? '電力公司電箱 ' +
        pick(['A', 'B', 'C', 'G', 'K']) +
        (10 + Math.floor(rng() * 89)) +
        '-' +
        String(100 + Math.floor(rng() * 899))
    : '電桿 ' +
        pick(['G', 'H', 'K']) +
        (1000 + Math.floor(rng() * 8999)) +
        ' ' +
        pick(['FA', 'FB', 'DC', 'EB']) +
        (10 + Math.floor(rng() * 89));
}
/** 產業道路或省道的里程 */
function roadMileCue(z) {
  return (
    (z === 'forest' ? '山區產業道路 ' : '台 ' + pick([20, 21, 27, 28, 29]) + ' 線 ') +
    (1 + Math.floor(rng() * 45)) +
    '.' +
    Math.floor(rng() * 10) +
    'K'
  );
}
/** 路燈編號 */
function lampCue() {
  return (
    '路燈編號 港市' +
    pick(['三榮', '左屯', '苓和', '前津', '鼓嶺', '鳳岡', '小澳', '楠林', '旗洲']) +
    ' ' +
    String(10000 + Math.floor(rng() * 89999))
  );
}
/** 案件就在國道、快速道路或匝道上（國道旁的住家不算） @param {any} inc */
function incOnHw(inc) {
  const d = KIND[inc.k];
  return inc.z === 'hiway' && (!!d.road || KIND_SET.hiwayFire.has(inc.k) || (!d.fire && KIND_SET.outdoor.has(inc.k)));
}
/** 決定報案人怎麼報位置：addr 完整地址、addrKind 報法、addrCue 報案人說出口的那一段 @param {number[]} c 災點 @param {number[]} a 門口的路 */
function incAddress(inc, d, c, a) {
  const { k, z } = inc,
    hidL = LMK_NEXT && LMK_NEXT.hid,
    baseAddr = siteAddr(k, c, z, hidL);
  // 只有發生在路上或戶外的案件才用國道里程；國道旁住家裡的案件（家暴、急產等）照一般地址
  const onHw = incOnHw(inc);
  inc.addrHint = addrHintOf(onHw, z);
  const tn = k === 'tunnel' && tunMouthAt(c[0], c[1]);
  if (tn) {
    inc.addr = inc.addrCue = tn.T.rt + tn.T.n + tn.m.n;
    inc.addrKind = 'lmk_near';
    return;
  }
  const nearL = nearLmkOf(c);
  /** 說出口的線索加上正式地址 @param {string} kind @param {string} cue */
  const by = (kind, cue) => say(kind, cue, cue + '（' + baseAddr + '）');
  const say = (/** @type {string} */ kind, /** @type {string} */ cue, addr = cue) => {
    inc.addr = addr;
    inc.addrKind = kind;
    inc.addrCue = cue;
  };
  const r0 = rng();
  // 戶外／路上的案件（車禍、山區、水域、電線、路樹等）報案人才常看電桿、路燈編號報位置；
  // 在家或建物內的案件報案人通常知道門牌，只有路過的目擊者偶爾報電桿／路燈
  const outdoor = !!d.road || !!d.wild || KIND_SET.outdoor.has(k);
  // 診所報案一定說得出門牌
  const door = KIND_SET.staffCall.has(k) && z !== 'airport';
  const poleP = outdoor ? 0.42 : z === 'forest' || z === 'rural' ? 0.1 : 0.04;
  const lampP = outdoor ? 0.25 : 0.03;
  const wn = d.z === 'water' && k !== 'flood' && !LMK_NEXT ? nearWater(c[0], c[1], 3) : null;
  // 水域案件：報案人說得出是哪條河、哪片海岸
  if (wn && wn.nm !== '魚塭') return by('lmk_near', wn.nm === '海岸' ? '海岸邊' : wn.nm + '岸邊');
  if (hidL) return by('lmk_near', '田中間一間鐵皮工廠');
  if (door && !LMK_NEXT) return say('street', pick(RDN) + '路' + (1 + Math.floor(rng() * 500)) + '號');
  if (LMK_NEXT || z === 'airport') return say('lmk', baseAddr);
  if (onHw) {
    const hn = hwName(c[0], c[1]),
      hm = hwMile(hn, c[0], c[1]);
    return say('mile', hn + pick(hm.dir) + ' ' + hm.km);
  }
  if (nearL && nearL.d <= 2.6) return by('lmk_front', nearL.m.n + '前');
  if (nearL && nearL.d <= 6 && r0 < 0.45) return by('lmk_near', nearL.m.n + '附近');
  if ((['forest', 'rural', 'industry', 'port'].includes(z) || k === 'elec' || k === 'powerline') && r0 < poleP)
    return by('pole', poleCue());
  if ((z === 'forest' || (z === 'rural' && RG[K(a[0], a[1])] === RGK.PROV)) && r0 < 0.78)
    return say('mile', roadMileCue(z));
  if ((z === 'city' || z === 'water' || z === 'port') && r0 < lampP) return by('lamp', lampCue());
  say('street', baseAddr);
}
