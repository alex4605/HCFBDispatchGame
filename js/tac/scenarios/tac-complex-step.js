// 擴充成熟機制場景：配置後的補充與每步更新
'use strict';

// ===== 後處理（bessfire / scaffold / stuck / subchem） =====
function tacComplexPost(inc, B, T, seed) {
  const k = inc.k,
    R = rng,
    N = B.L.N,
    rooms = N.filter((n) => n.ty === 'room' && !n.court);
  const cel = (f, c) => tacCel(B, f, c),
    pk = (a) => a[Math.floor(R() * a.length)];
  let d = 0;
  if (k === 'bessfire') {
    B.bess = { reign: 0 };
    B.pwScn = 1;
    const conts = rooms.filter((n) => n.kind === 'cont');
    for (const n of conts) {
      n.kind = 'bess';
      const x = cel(0, n.c);
      x.k = 'bess';
      x.li = 1;
      x.fu = 1.8;
      x.deep = 1;
    }
    const o = conts.find((n) => n.c === B.oc) || conts[0];
    if (o) {
      const x = cel(0, o.c);
      x.h = 0.65;
      x.s = 0.88;
      x.li = 1;
      x.o2 = 13;
    }
    B.dg = null;
    B.sc.brief =
      '儲能貨櫃／大型鋰電池倉儲火警：' +
      tacNm(B, 0, B.oc) +
      '發生鋰電池熱失控起火，產生大量高溫氟化氫毒煙並極易復燃及延燒相鄰電池櫃！請通知電力公司切斷儲能站高壓電（在「概況」），以消防機器人（履）、車頂砲塔與大水量多線持續冷卻降溫，嚴防火勢竄入鄰櫃與爆燃。';
    B.sc.done = '儲能貨櫃熱失控已徹底冷卻控制，殘火監測無復燃';
    return d;
  }
  if (k === 'scaffold') {
    // 雙威脅：高樓外牆懸空工人（同 ledge 情境）＋ 1F 崩塌鷹架瓦礫壓傷（需支撐＋破壞救援）
    const r1 = rooms.filter((n) => n.wins && n.wins.length);
    const g0 = pk(r1.length ? r1 : rooms);
    const gx = cel(B.bf, g0.c);
    gx.rub = 1;
    gx.sl = 0;
    gx.srch = 0;
    const addN = tacRint(1, 2);
    gx.vic = (gx.vic || 0) + addN;
    gx.pin = (gx.pin || 0) + addN;
    gx.vh = 0.58 + R() * 0.15;
    gx.rep = 1;
    d += addN;
    B.sc.brief =
      '高樓鷹架崩塌：外牆施工鷹架局部崩塌，' +
      tacNm(B, B.bf, g0.c) +
      '瓦礫下壓住 ' +
      addN +
      ' 名工人（須「架設支撐」後「破壞救援」），同時 ' +
      tacFlr(B, B.of) +
      ' ' +
      tacNm(B, B.of, B.oc) +
      '外牆尚有 1 名工人懸空搖搖欲墜（須立即架設「救生氣墊」，並以雲梯或「繩索救援」搶救）！';
    B.sc.done = '懸空與受困瓦礫下之施工人員皆已安全救出送醫';
    return d;
  }
  if (k === 'stuck') {
    B.mach = 1;
    B.pwScn = 1;
    for (const n of rooms)
      if (n.kind === 'debris') {
        n.kind = 'mach';
        const x = cel(0, n.c);
        x.rub = 0;
        x.k = '';
        x.stab = 1;
        if (!(x.vic > 0)) {
          x.vic = 1;
          x.vh = 0.66;
          x.rep = 1;
          d += 1;
        }
        x.pin = 1;
        x.vic = Math.min(x.vic, 1);
        B.oc = n.c;
      }
    for (const n of rooms)
      if (n.kind !== 'mach') {
        const x = cel(0, n.c);
        x.rub = 0;
        if (x.vic) {
          d -= x.vic;
          x.vic = 0;
          x.pin = 0;
          x.rep = 0;
        }
      }
    B.sc.brief =
      '肢體／機具受困：民眾肢體卡入' +
      tacNm(B, 0, B.oc) +
      '大型機具齒輪縫隙動彈不得。請先通知斷電上鎖（LOTO，在「概況」）防止機具誤動，同步給予「醫療處置」止血止痛，確認斷電後由救助組以破壞器材細部拆解脫困。';
    B.sc.done = '機具已安全拆解，受困民眾脫困並交救護送醫';
    return d;
  }
  if (k === 'subchem') {
    // 地下捷運毒化／縱火複合：軌道第三軌帶電＋列車傷患＋刺激性／毒性化學品釋放＋車廂局部起火
    const rcars = rooms.filter((n) => n.kind === 'rcar');
    const src = pk(rcars.length ? rcars : rooms);
    const cnm = pk(['氯氣', '氨氣', '鹽酸']);
    B.chem = Object.assign({}, TAC_CHEM.find((c) => c.n === cnm) || { n: cnm, lv: 2 }, { vap: 1 });
    B.chemK = 0;
    B.leak = { f: 0, c: src.c, on: 1 };
    const sx = cel(0, src.c);
    if (R() < 0.7) {
      sx.h = 0.42;
      sx.s = 0.65;
    }
    for (const n of rooms)
      if (n.kind === 'rcar' || n.kind === 'loco') {
        const x = cel(0, n.c);
        if (x.vic > 4) {
          const cut = x.vic - 4;
          x.vic = 4;
          d -= cut;
        }
        // 月台上看得到車廂裡有人倒下，站務員一定會說
        if (x.vic > 0) x.rep = 1;
      }
    if (typeof seed === 'function') seed(55);
    B.sc.brief =
      '地下捷運毒化／縱火複合事件：捷運列車於月台旁遭釋放不明有毒氣體' +
      (sx.h > 0.1 ? '並引燃車廂火勢' : '') +
      '，多名乘客昏迷嗆傷且部分受困車廂！請先通知捷運第三軌斷電（在「概況」）、上風處開設除污站，派化災組（51）或毒化災應變隊「化物辨識」與「止漏」，同步壓制火勢、搜救除污後送。';
    B.sc.done = '地下捷運火勢與毒化洩漏已排除，所有乘客除污檢傷後送完畢';
    return d;
  }
  return d;
}

// ===== 每幀更新 =====
function tacComplexStep(inc, B, dt) {
  // 1) 爆裂物／可疑包裹：偵檢完成後由防爆小組自動拆解
  if (B.eod) {
    const E = B.eod;
    if (E.found && !E.disarmed) {
      const crowdLeft = B.cells.some((x) => (x.crowd || 0) > 0.3);
      E.pol = inc.pol;
      // 爆裂物拆解由刑事局防爆小組（隨警方出動）執行：警方未到場前只能偵檢、劃設管制區與疏導
      if (inc.pol < POL_ST.here) {
        if (inc.pol === POL_ST.none) callPol(inc);
        if (!(E.polW > S.t)) {
          E.polW = S.t + 25;
          radio(
            inc,
            '指揮官',
            '已確認爆裂物特徵，拆解須由刑事局防爆小組執行（隨警方出動' +
              (inc.pol === POL_ST.going ? '，' + tacRS(inc.polT) + '到場' : '') +
              '），消防維持管制區外警戒，任何人不得接近。',
          );
        }
      } else {
        // 警犬隊偵爆犬隨防爆小組到場：先繞行管制區內搜索二次爆裂物（與拆解準備同時進行）
        if (!(E.k9 >= 1)) {
          E.k9 = Math.min(1, (E.k9 || 0) + dt / 16);
          if (!E.k9R) {
            E.k9R = 1;
            radio(inc, '警犬隊', '偵爆犬組到場，沿管制區內環搜索二次爆裂物。');
          }
          if (E.k9 >= 1) {
            radio(inc, '警犬隊', '偵爆犬周邊搜索完畢，未發現其他可疑物。');
            tacEvt(inc, B, 'milestone', '偵爆犬完成二次爆裂物搜索');
          }
        }
        if (B.zone && !crowdLeft) {
          E.disarm = Math.min(1, E.disarm + dt / 24);
          if (E.disarm >= 1) {
            E.disarmed = 1;
            radio(inc, '防爆小組', '刑事局防爆小組已完成水砲破壞與引信拆除，確認無二次爆裂物威脅！');
            tacEvt(inc, B, 'milestone', '爆裂物安全拆解完成');
          }
        } else if (!(E.warnT > S.t)) {
          E.warnT = S.t + 60;
          radio(inc, '防爆小組', '等待現場淨空：請完成「劃設管制區」與「人潮疏導」，防爆小組方可執行拆解作業！');
        }
      }
    }
  }

  // 2) 山區搜救／失蹤協尋／登山失溫
  if (B.sar) {
    const warmLv = onScene(inc).reduce(
      (m, u) => Math.max(m, u.st === 'work' && u.vstats ? u.vstats.warmthLv || 0 : 0),
      0,
    );
    const hasDrone = onScene(inc).some((u) => u.st === 'work' && u.vstats && u.vstats.drone);
    if (hasDrone && !B.sar.droneBonus) {
      B.sar.droneBonus = 1;
      for (const x of B.cells)
        if (x.hid > 0 && !x.rep) {
          x.rep = 1;
          radio(inc, '無人機組', '熱顯像無人機空拍偵得微弱熱源訊號，標記疑似位置於' + tacNm(B, 0, x.c) + '！');
          tacEvt(inc, B, 'milestone', '無人機空拍標記熱源');
        }
    }
    for (const x of B.cells) {
      if (x.hypo && x.vic > 0) {
        const cared = tacCared(x);
        const warmM = warmLv >= 3 ? 0.38 : warmLv >= 2 ? 0.58 : 1;
        if (cared) x.vh = Math.min(0.95, x.vh + dt * (warmLv >= 3 ? 0.0045 : warmLv >= 2 ? 0.003 : 0.0018));
        else x.vh = Math.max(0.05, x.vh - dt * 0.0019 * warmM);
      }
      if (x.ledge && x.vic > 0 && B.sar.mode === 'mrescue') {
        // 斷崖受困：若長時間無人救援體力下降
        const sec = B.sq.some(
          (q) => (tacIn(q) && q.f === x.f && q.c === x.c && !q.down) || (q.task === 'rope' && q.rT && q.rT.c === x.c),
        );
        if (!sec) x.vh = Math.max(0.08, x.vh - dt * 0.0008);
      }
    }
  }

  // 3) 儲能貨櫃（bessfire）：鋰電池熱失控易復燃，未完全冷卻前持續升溫並向鄰櫃熱輻射
  if (B.bess) {
    B.bess.t = (B.bess.t || 0) + dt;
    if (B.bess.t >= 2) {
      B.bess.t = 0;
      for (const x of B.cells) {
        const n = B.L.N[x.c];
        if (!n || n.kind !== 'bess') continue;
        const cooled = B.sq.some(
          (q) =>
            !q.down &&
            q.line &&
            q.pf > 0 &&
            ((q.task === 'attack' && q.c === x.c) || (q.task === 'sky' && q.lc === x.c)),
        );
        if (x.h > 0.02 && x.h < 0.25 && x.fu > 0.2 && !cooled && rng() < 0.12) {
          x.h = Math.min(0.75, x.h + 0.14);
          x.s = Math.min(1, x.s + 0.18);
          if (!B.bess.reign) {
            B.bess.reign = 1;
            radio(inc, '安全官', tacNm(B, 0, x.c) + '儲能鋰電池內部熱失控復燃！須持續大水量冷卻降溫。');
            tacEvt(inc, B, 'warn', '儲能櫃鋰電池復燃');
          }
        }
      }
    }
  }
}
