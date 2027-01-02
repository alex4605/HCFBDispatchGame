// 小組能不能執行某項任務：依序檢查專門作業、人員身分、現場狀況、屋頂與雲梯，最後是各任務自己的條件
'use strict';

/** 專門作業（檢傷、救護、場景、CBRNE、救助、雲梯、屋外、化災…）的規定；null 表示不歸它們管 */
function tacCanSpecial(B, q, k, f, c) {
  const why = tacTriCan(B, q, k, f, c) || tacEmsCan(B, q, k, f, c);
  if (why) return why;
  for (const fn of [tacScCanOverride, tacCbCan, tacRescCan, tacLadCan]) {
    const r = fn(B, q, k, f, c);
    if (r !== null) return r;
  }
  return (
    tacOutCan(B, q, k, f, c) ||
    tacHazCan(B, q, k) ||
    tacScCan(B, q, k, f, c) ||
    tacSdbCan(q, k) ||
    tacTcertCan(B, q, k, f, c) ||
    null
  );
}
/** 義消、特搜醫療組與救護組的限制 */
function tacCanCrew(B, q, k, f, c) {
  if (tacIsBasicVol(q) && (TAC_VOLNO[k] || (k === 'dctrl' && f >= 0)))
    return (
      '拒絕：' +
      tacSk(q).n +
      '限屋外水線、後勤與乾淨無煙空間初期搜索，不執行入室攻擊或深入火場任務（可改派義消+或正職）'
    );
  if (tacIsBasicVol(q) && (k === 'search' || k === 'move') && f >= 0) {
    const vx = tacCel(B, f, c);
    if (!tacVolClean(vx) || tacRoute(B, q, f, c).some((p) => !tacVolClean(tacCel(B, p[0], p[1]))))
      return (
        '拒絕：' +
        tacSk(q).n +
        '僅能在乾淨無煙的空間' +
        (k === 'search' ? '進行初期搜索' : '移動') +
        '（該處或路線有煙熱／危害，請改派義消+或正職）'
      );
  }
  if (q.vol && k === 'sky') return '義消徒步到場，沒有車頂砲塔';
  if (
    q.vol &&
    (k === 'attack' || k === 'confine' || k === 'trans' || k === 'cover' || k === 'hydro' || k === 'guard') &&
    !tacVolPump(B) &&
    !(
      q.sk === 'volp' &&
      (k === 'attack' || k === 'confine' || k === 'hydro' || k === 'guard') &&
      B.sp &&
      B.sp.on &&
      f !== undefined &&
      f > B.bf
    )
  )
    return '現場無停妥之警消幫浦車可供拉水線';
  if (q.ty === 'med' && k !== 'move' && k !== 'exit') return '特搜醫療組在屋外支援傷患處置，不進入建物';
  if (
    q.ty === 'ems' &&
    k !== 'move' &&
    k !== 'exit' &&
    k !== 'deesc' &&
    k !== 'assess' &&
    k !== 'guide' &&
    k !== 'restrain' &&
    k !== 'rtf' &&
    k !== 'care' &&
    k !== 'emsby' &&
    k !== 'search'
  )
    return '救護組專責救護與精神急症處置，不執行此項消防任務';
  return '';
}
/** 樓層坍塌或結構危險時的限制 */
function tacCanStruct(B, q, k, f, c) {
  if (f !== undefined && c !== undefined && tacGone(B, f, c)) return '這裡的樓板已經塌掉，沒有地方可以站';
  // 人在屋外往裡面射水不受限
  if (k === 'sky' || k === 'trans' || k === 'master') return tacDefCan(B, q, k, f);
  if (B.cz && f !== undefined && B.cz.has(f) && k !== 'exit') return '該樓層已坍塌，禁止進入（可從屋外射水）';
  const def = tacDefCan(B, q, k, f);
  if (def) return def;
  if (
    B.dmg >= 0.8 &&
    !B.sOk &&
    f !== undefined &&
    f >= B.of &&
    q.ty !== 'ladder' &&
    q.ty !== 'robot' &&
    k !== 'exit' &&
    k !== 'rit' &&
    k !== 'truck' &&
    k !== 'stand' &&
    k !== 'ppv' &&
    k !== 'cover'
  )
    return '結構有坍塌危險，起火樓層以上禁止入室（請用雲梯射水等外部防禦）';
  return '';
}
/** 不必指定室內位置的任務（撤出、移車、送水、佔水、編 RIT…）；null 表示不是這類 */
function tacCanGround(B, q, k) {
  const lad = q.ty === 'ladder';
  if (k === 'exit') return lad ? '雲梯組在建物外作業' : '';
  if (k === 'emsby') return tacEmsReadyWhy(B, q);
  if (k === 'relay') return tacRelayCan(B, q);
  if (k === 'truck') return q.ty === 'pump' || lad ? '' : '只有幫浦車與雲梯車需要移車';
  if (k === 'stand')
    return q.ty !== 'pump'
      ? '只有幫浦組能做送水口加壓'
      : !B.sp
        ? '本建物沒有連結送水管（七層以上，或五層以上的大型場所才有）'
        : B.sp.on && B.sp.u !== q.u
          ? '送水口已由其他車接妥'
          : tacIn(q)
            ? '人員在室內'
            : tacCanSide(B, q, B.sp.side);
  if (k === 'ppv')
    return q.ty === 'vent' || (q.ty === 'pump' && (q.code === '11' || (q.vcfg && q.vcfg.hasPortFan)))
      ? ''
      : '需要排煙組或配置正壓排煙機的幫浦車';
  if (k === 'hyd')
    return q.ty !== 'pump'
      ? '只有幫浦車能佔水'
      : !B.hyd
        ? '附近沒有消防栓或可吸水的水域（水庫車循環送水）'
        : tacIn(q)
          ? '人員在室內'
          : q.tside === B.hyd.side && !q.tmv
            ? '已在' + tacHydN(B) + '那一側'
            : tacCanSide(B, q, B.hyd.side);
  if (k === 'rit') return lad || q.ty === 'robot' ? '此組無法編為 RIT' : '';
  if (k === 'cover')
    return q.ty !== 'pump' && !q.vol
      ? '只有幫浦組或義消（自現場幫浦車拉線）能做周界防護'
      : Object.keys(B.exp).length
        ? ''
        : '四周沒有鄰棟';
  return null;
}
/** 屋頂分區 */
function tacCanRoof(B, q, k) {
  const lad = q.ty === 'ladder';
  if (B.out || !B.rfCells) return '室外場景沒有屋頂分區';
  if (q.ty === 'robot') return '拒絕：機器人無法登上屋頂分區';
  if (lad) {
    const lmax = tacLadMax(q);
    if (B.F - B.bf > lmax) return '屋頂超出雲梯可達高度（限 ' + lmax + 'F）';
    if (k === 'roofres' || k === 'roof' || k === 'master')
      return tacLadSide(B, q, null) ? '' : '沒有大型車可停靠的道路，雲梯無法架設';
    return '雲梯在屋頂只能上屋頂救人、開關屋頂出入口或高空射水';
  }
  if (k === 'attack' || k === 'confine' || k === 'guard')
    return q.ty === 'pump' || q.sk === 'volp' ? '' : '此組沒有水線';
  if (k === 'overhaul' || k === 'move' || k === 'gas' || k === 'roofres' || k === 'roof' || k === 'extg') return '';
  return '屋頂分區不適用「' + (TAC_TASK[k] || k) + '」';
}
/** 雲梯組 */
function tacCanLadder(B, q, k, f, c) {
  const lmax = tacLadMax(q);
  if (f < B.bf) return tacBsm(B) + '無法使用雲梯';
  if (k === 'roofres') return B.F - B.bf > lmax ? '屋頂超出雲梯可達高度（限 ' + lmax + 'F）' : '';
  if (f - B.bf >= lmax) return '超出雲梯可達高度（' + lmax + 'F 以下）';
  if (k === 'roof') return tacLadSide(B, q, null) ? '' : '沒有大型車可停靠的道路，雲梯無法架設';
  if (k === 'vvent')
    return f !== B.F - 1 || B.L.N[c].ty !== 'room'
      ? '垂直排煙請點頂樓的房間'
      : B.F - B.bf > lmax
        ? '屋頂超出雲梯可達高度（限 ' + lmax + 'F）'
        : tacLadSide(B, q, null)
          ? ''
          : '沒有大型車可停靠的道路';
  if (k === 'ladder' || k === 'master' || k === 'vent') {
    const n = B.L.N[c];
    if (!n.wins) return '雲梯須靠對外窗作業';
    return tacLadSide(B, q, n.wins)
      ? ''
      : '此室的窗戶面向' + n.wins.map((w) => TAC_SDN[w] + '側' + B.sd[w].nm).join('、') + '，雲梯車無法停靠';
  }
  return '雲梯組只能雲梯救援、雲梯射水、架雲梯通道或經窗排煙';
}
/** 要有水線的任務 */
function tacCanLine(B, q, k) {
  return q.ty === 'pump' || q.ty === 'robot' || q.sk === 'volp' || (q.vol && k === 'guard' && B.out)
    ? ''
    : '此組沒有水線';
}
/** 車頂砲塔 */
function tacCanSky(B, q, f, c) {
  if (q.ty !== 'pump') return '車頂砲塔需要幫浦車';
  if (tacIn(q)) return '人員在室內，請先撤出';
  if (tacSkyOpen(B, c) && f >= B.bf)
    return tacSkySides(B, q, c).length
      ? ''
      : '超出車頂砲塔射程（約 ' + TAC_SKYR * 5 + ' 公尺，從幫浦車可停靠的道路量起）';
  if (f < B.bf || f - B.bf > 2) return '車頂砲塔只能打 1F～3F 的窗口';
  if (!tacSkySides(B, q, c).length)
    return tacAlleyWhy(B, B.L.N[c].wins || [], '從外面射水', '此室的窗戶不面向幫浦車可停靠的道路');
  return '';
}
/** 過渡射水 */
function tacCanTrans(B, q, f, c) {
  if (q.ty !== 'pump' && !q.vol) return '過渡射水需要幫浦組或義消（自現場幫浦車拉線）';
  if (tacIn(q)) return '過渡射水只能由室外經窗口往室內打，人員要先在屋外';
  if (f < B.bf || f - B.bf > 1) return '過渡射水只能從地面打 1F、2F 的窗口';
  const n = B.L.N[c];
  if (!n.wins || !n.wins.some((w) => B.sd[w].road))
    return tacAlleyWhy(B, n.wins || [], '過渡射水', '此室的窗戶不面向可站位的道路');
  return '';
}
/** 搬離瓦斯桶 */
function tacCanGas(B, q, f, c) {
  if (q.ty === 'robot' || q.ty === 'ladder' || q.ty === 'boat' || q.ty === 'med' || q.sk === 'vol' || q.sdb || q.tcert)
    return '此組無法執行搬離瓦斯桶（需正職或義消+）';
  if (B.gas === undefined || !B.gasK || B.gasX || B.gasOut === 2) return '現場無待搬離的瓦斯桶';
  if (B.gasOut === 1) return '已有其他小組正在搬離瓦斯桶';
  if (f !== B.gasF || c !== B.gas) return '請點選瓦斯桶所在的空間（' + tacNm(B, B.gasF, B.gas) + '）';
  const gx = tacCel(B, f, c);
  if (gx.h >= 0.25 || (gx.gh || 0) >= 0.3 || (gx.h >= 0.12 && !gx.wet))
    return (
      '拒絕：' + tacNm(B, f, c) + '溫度過高（約 ' + tacTmp(B, gx) + '°C），直接搬運瓦斯桶極易引爆，請先射水降溫後再搬離'
    );
  return '';
}
/** 破門、門控 */
function tacCanForce(B, q) {
  return q.ty === 'robot'
    ? '機器人無法執行'
    : q.ty === 'ems'
      ? '救護組無破門器材（可於門外「言語降階」隔門勸導開門，或派救助／幫浦組「破壞進入」）'
      : '';
}
const tacCanRoofWalk = (/** @type {any} */ B, /** @type {any} */ q) => (q.ty === 'robot' ? '機器人無法上屋頂' : '');
/** 室內各任務的條件；沒列到的任務沒有額外限制 @type {Record<string, (B: any, q: any, f: number, c: number, k: string) => string>} */
const TAC_CAN = {
  master: () => '需要雲梯車',
  ladder: () => '需要雲梯車',
  sky: tacCanSky,
  guard: (B, q, f, c, k) => (B.out ? tacCanLine(B, q, k) : '周界防護只針對鄰接的建築物，請點選鄰棟那一側'),
  attack: (B, q, f, c, k) => tacCanLine(B, q, k),
  confine: (B, q, f, c, k) => tacCanLine(B, q, k),
  force: tacCanForce,
  dctrl: tacCanForce,
  overhaul: (B, q, f, c) => (q.ty === 'robot' ? '機器人無法翻搜殘火' : B.L.N[c].ty !== 'room' ? '請點選房間' : ''),
  npv: (B, q, f, c) =>
    q.ty !== 'vent'
      ? '負壓排煙需要排煙組的排風機'
      : f < B.bf
        ? tacBsm(B) + '沒有對外窗'
        : !B.L.N[c].wins
          ? '此處沒有對外窗'
          : '',
  vvent: (B, q, f, c) =>
    q.ty === 'robot'
      ? '機器人無法上屋頂'
      : f !== B.F - 1 || B.L.N[c].ty !== 'room'
        ? '垂直排煙請點頂樓的房間（在其正上方屋頂開孔）'
        : '',
  hydro: (B, q, f, c) =>
    q.ty !== 'pump' && q.sk !== 'volp'
      ? '水霧排煙需要幫浦組或義消+的水線'
      : f < B.bf
        ? tacBsm(B) + '沒有對外窗'
        : !B.L.N[c].wins
          ? '此處沒有對外窗'
          : '',
  trans: tacCanTrans,
  search2: (B, q, f, c) => (q.ty === 'robot' ? '機器人無法搜索搬運' : B.L.N[c].ty !== 'room' ? '只有房間需要搜索' : ''),
  search: (B, q, f, c) =>
    q.ty === 'robot'
      ? '機器人無法搜索搬運'
      : B.L.N[c].ty !== 'room' && !(f >= 0 && tacCel(B, f, c).vic)
        ? '只有房間需要搜索'
        : '',
  carrygas: tacCanGas,
  roofres: tacCanRoofWalk,
  roof: tacCanRoofWalk,
  vent: (B, q, f, c) =>
    f < B.bf
      ? tacBsm(B) + '沒有對外窗，只能經樓梯與屋頂出入口排煙'
      : q.ty === 'robot'
        ? '機器人無法操作窗戶'
        : !B.L.N[c].win
          ? tacStair(B, c)
            ? '要從樓梯間往上排煙，請下「上屋頂」'
            : '此處沒有對外窗'
          : '',
};
/** 能力：回傳 '' 表示可以，否則為不可執行的原因 @returns {string} */
function tacCan(B, q, k, f, c) {
  if (q.down) return '該組已倒地，等待 RIT 救援';
  if (k === 'reel') return tacReelCan(B, q);
  if (k === 'fetch') return tacFetchCan(B, q, f, c);
  if (k === 'hsearch')
    return q.ty === 'robot' ? '機器人不做搜索' : tacCan(B, q, 'attack', f, c) || tacCan(B, q, 'search', f, c);
  const sp = tacCanSpecial(B, q, k, f, c);
  if (sp !== null) return sp;
  const cr = tacCanCrew(B, q, k, f, c);
  if (cr) return cr;
  if (k === 'beat' || k === 'brk') return tacWildCan(B, q, k, c);
  if (q.task === 'station') return '駐守' + tacStnNm(q.stn) + '，請先撤除站點';
  const st = tacCanStruct(B, q, k, f, c);
  if (st) return st;
  const gd = tacCanGround(B, q, k);
  if (gd !== null) return gd;
  const lad = q.ty === 'ladder',
    door = k === 'force' || k === 'dctrl';
  if (q.air < 0.3 && !lad && q.ty !== 'robot' && q.ty !== 'ems' && !door) return '空氣瓶不足，需先撤出換瓶';
  if (f === undefined || f < 0) {
    if (!door) return '請點選建物內的位置';
    return q.ty === 'robot' ? '機器人無法執行' : tacIn(q) ? '人員在室內' : '';
  }
  if (f === B.F) return tacCanRoof(B, q, k);
  if (k === 'shore') return tacShoreCan(B, q, f, c);
  if (lad) return tacCanLadder(B, q, k, f, c);
  return TAC_CAN[k] ? TAC_CAN[k](B, q, f, c, k) : '';
}
