// CBRNE 任務：能不能下令、任務進行與偵測儀器讀值
'use strict';
// ===== 新任務：劃設管制區、圍堵、中和／覆蓋 =====
function tacCbCan(B, q, k, f, c) {
  if (k === 'snatch') {
    if (q.ty === 'robot' || q.ty === 'ladder' || q.ty === 'med') return '此組無法執行';
    if (q.sk === 'vol') return '拒絕：義消（一般）不執行快速救援';
    if ((q.ppe || 'F') === 'C') return 'C 級沒有空氣呼吸器，不能進入危害區快速救援';
    if (f === undefined || f < 0) return '請點選有受困者的位置';
    const x = tacCel(B, f, c);
    if (!(tacPinFree(x) > 0)) return '這裡沒有可以直接帶走的受困者';
    if (!(x.rep || x.srch >= 1 || B.out)) return '只對已知位置的受困者快速救援（不知道人在哪就做搜索）';
    if ((x.hz || 0) > tacPPEx(q, 'snatch'))
      return (
        '危害等級 ' +
        x.hz +
        ' 超過快速救援的上限（' +
        (q.ppe || 'F') +
        ' 只能進入 ' +
        tacPPEx(q, 'snatch') +
        ' 級），需要更高的防護'
      );
    return '';
  }
  if (k === 'zone') {
    if (!tacCbOn(B)) return '沒有化學品危害，不需劃設管制區';
    if (B.zone) return '管制區已劃設';
    if (tacIn(q)) return '人員在室內';
    if (q.ty === 'robot') return '機器人無法執行';
    return '';
  }
  if (k !== 'dike' && k !== 'neut') return null;
  if (!B.chem || B.chem.util) return '沒有化學品外洩';
  if (q.ty === 'robot' || q.ty === 'ladder') return '此組無法執行';
  if (f === undefined || f < 0) return '請點選洩漏處或外洩的區域';
  const x = tacCel(B, f, c),
    P = tacCP(B.chem);
  if (
    !((x.cz || 0) > 0.03) &&
    !(B.leak && B.leak.f === f && B.leak.c === c) &&
    !(B.chem.veh && (x.pool || x.fuel) && x.fu > 0)
  )
    return '這裡沒有外洩的化學品';
  if (k === 'dike') {
    if (P.ph === 'g') return '氣體無法圍堵（改用止漏、通風或水霧稀釋）';
    if (x.dike) return '已圍堵';
    return '';
  }
  if (P.ph === 'g') return '氣體無法中和覆蓋（可溶於水的用水霧稀釋，其餘止漏、通風）';
  if (B.chem.veh) {
    if (q.ty === 'ems') return '救護編組不處理漏油';
    if (x.neu || x.foam || x.cover) return '已處理';
    return '';
  }
  if (
    (P.fl || B.chem.fl) &&
    P.ph === 'l' &&
    !P.cor &&
    !(q.code === '57' || q.code === '機' || q.cafs || (q.vcfg && q.vcfg.foamSys) || q.ty === 'hazmat' || q.epa)
  )
    return '可燃液體要泡沫覆蓋：需要泡沫車、機場化學消防車、CAFS 車或化災組';
  if (x.neu || x.foam || x.cover) return '已處理';
  return '';
}
function tacCbTask(inc, B, q, k, cl, dt) {
  if (k === 'snatch') {
    const n = tacPinFree(cl);
    if (!n) {
      q.task = 'idle';
      radio(inc, q.cs, tacNm(B, q.f, q.c) + '沒有可以帶走的受困者。');
      return true;
    }
    const take = Math.min(n, q.n >= 4 ? 2 : 1);
    q.pk = tacVicTake(cl, take, !tacVicAmbulatory(cl));
    cl.vic -= take;
    q.carry = take;
    q.cvh = cl.vh;
    q.cvc = cl.vcz || cl.hz || 0;
    q.cbed = 0;
    q.snG = 1;
    q.task = 'carry';
    q.tf = -1;
    q.tc = 0;
    q.sayT = 0;
    tacSay(q, 'found', B);
    radio(inc, q.cs, '快速救援：抓到受困者 ' + take + ' 名，立即撤出熱區！');
    tacEvt(inc, B, 'victim', '快速救援 ' + take + ' 名（' + tacNm(B, q.f, q.c) + '）');
    return true;
  }
  const P = tacCP(B.chem);
  const key = tacTeamKey(k, q.f, q.c);
  if (k === 'dike') {
    if (!tacTeamWk(inc, B, q, k, key, dt, q.ty === 'hazmat' || q.epa ? 12 : 20, dt)) return true;
    cl.dike = 1;
    q.task = 'idle';
    radio(inc, q.cs, tacNm(B, q.f, q.c) + '圍堵完成（沙包、吸附棉、導水板），外洩液體與廢水不再往外流。');
    tacEvt(inc, B, 'milestone', '圍堵：' + tacNm(B, q.f, q.c));
    return true;
  }
  if (k === 'neut' && B.chem.veh) {
    if (!tacTeamWk(inc, B, q, k, key, dt, 8, dt)) return true;
    q.task = 'idle';
    cl.cover = 1;
    if (!(B.leak && B.leak.on && B.leak.f === q.f && B.leak.c === q.c)) {
      cl.pool = 0;
      if (cl.h < 0.05) cl.fu = 0;
      cl.cz = Math.min(cl.cz || 0, 0.05);
    }
    radio(
      inc,
      q.cs,
      tacNm(B, q.f, q.c) +
        '撒木屑、鋪吸油棉吸附外洩油料' +
        (B.leak && B.leak.on && B.leak.f === q.f && B.leak.c === q.c
          ? '（油箱還在漏，要先止漏）'
          : '，地面油漬清除，不再有引燃風險') +
        '。',
    );
    tacEvt(inc, B, 'milestone', '木屑吸附：' + tacNm(B, q.f, q.c));
    return true;
  }
  if (k === 'neut') {
    const fcm = !P.wr && !P.cor && q.vcfg ? foamChem(q.vcfg) : 1;
    if (!tacTeamWk(inc, B, q, k, key, dt, (q.ty === 'hazmat' || q.epa ? 12 : 22) / fcm, dt)) return true;
    q.task = 'idle';
    // 固體（粉末、金屬鈉、電石）外洩：覆蓋收集後就不再外洩
    if (P.ph === 's' && B.leak && B.leak.on && B.leak.f === q.f && B.leak.c === q.c) {
      B.leak.on = 0;
      tacEvt(inc, B, 'milestone', '覆蓋收集完成（' + q.cs + '）');
    }
    if (P.wr) {
      cl.cover = 1;
      if (cl.h > 0.05) {
        cl.h = 0;
        cl.fu *= 0.5;
      }
      radio(
        inc,
        q.cs,
        tacNm(B, q.f, q.c) +
          '以乾砂、D 類滅火劑覆蓋' +
          B.chem.n +
          '，隔絕水氣' +
          (cl.h === 0 ? '，火勢悶熄' : '') +
          '。',
      );
    } else if (P.cor) {
      cl.neu = 1;
      radio(inc, q.cs, tacNm(B, q.f, q.c) + '中和處理：' + P.neu + '。');
    } else {
      cl.foam = 1;
      foamSpendB(inc, foamUnit(q), 60);
      const fg = foamGrade(q.vcfg),
        fnm = fg === 'f3' ? 'F3 無氟環保泡沫' : fg === 'arafff' ? 'AR-AFFF 抗醇泡沫' : '泡沫';
      radio(inc, q.cs, tacNm(B, q.f, q.c) + fnm + '覆蓋完成，抑制蒸氣與起火。');
    }
    tacEvt(inc, B, 'milestone', '中和／覆蓋：' + tacNm(B, q.f, q.c));
    return true;
  }
  return false;
}
// ===== 偵測：要用對儀器 =====
// 五用氣體偵測器只測得到可燃氣體、CO、H₂S、HCN、O₂；其他化學品要化災組或化災應變隊的毒性氣體偵測器、PID、酸鹼試紙或生物檢測
function tacCbMeas(B, q, x) {
  if (!B.chem || !(x.cz > 0.02) || B.chem.util) return '';
  const P = tacCP(B.chem),
    pro = q.ty === 'hazmat' || q.epa;
  const ppm = Math.round(x.cz * (P.det === 'pid' ? 800 : P.det === 'tox' ? 300 : 100));
  if (P.det === 'gas') return '';
  if (!pro)
    return (
      '　※五用氣體偵測器測不到這類化學品' +
      (P.det === 'ph' ? '（腐蝕性液體）' : P.det === 'bio' ? '（不明粉末）' : '') +
      '，需化災組偵檢器材。'
    );
  return (
    '　' +
    (P.det === 'pid'
      ? 'PID 揮發性有機物 ' + ppm + ' ppm'
      : P.det === 'tox'
        ? '毒性氣體偵測 ' + ppm + ' ppm'
        : P.det === 'ph'
          ? 'pH 試紙 ' +
            (P.cor && /氫氧化鈉/.test(B.chem.n) ? '13' : '1') +
            '（強' +
            (/氫氧化鈉/.test(B.chem.n) ? '鹼' : '酸') +
            '）'
          : '生物快篩採樣中（需送驗）') +
    '。'
  );
}
