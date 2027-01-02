// 戰術小組的人員：移動平滑、消防機器人、救生艇、隊員站位與動作、搜救犬（由 tac-draw-squads.js 呼叫）
'use strict';

/** 顯示位置用走的追隨目標位置（換位時不瞬移、不穿過建物），朝向依實際移動方向平滑轉動 */
function tacSquadGlide(G, q, p0, fdt) {
  const t = G.t;
  let v = TAC.vis[q.u];
  if (!v || v.vf !== TAC.vf || (v.drv && !q.tmv))
    // 剛開車換到另一側：人在車上，直接出現在新位置
    v = TAC.vis[q.u] = { x: p0[0], y: p0[1], a: -Math.PI / 2, sp: 0, vf: TAC.vf };
  v.drv = q.tmv > 0 ? 1 : 0;
  const kk = 1 - Math.exp(-fdt * (TAC.spd >= 1 ? 14 : 9)),
    way = tacPerim(G, [v.x, v.y], p0),
    left = way.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - way[i - 1][0], p[1] - way[i - 1][1]) : 0), 0),
    [nx, ny] = left > 0.01 ? tacPolyAt(way, Math.min(kk, (tacWalkPx(t, left) * fdt) / left)) : p0,
    sp = fdt > 0 ? Math.hypot(nx - v.x, ny - v.y) / fdt : 0;
  if (sp > 6) {
    const ta = Math.atan2(ny - v.y, nx - v.x);
    let da = ta - v.a;
    while (da > Math.PI) da -= TAU;
    while (da < -Math.PI) da += TAU;
    v.a += da * Math.min(1, fdt * 10);
  }
  v.x = nx;
  v.y = ny;
  v.sp = v.sp + (sp - v.sp) * Math.min(1, fdt * 8);
  return v;
}
/** 消防機器人 */
function tacSquadRobot(X, Q) {
  const { g, fr } = X;
  const { p, a } = Q;

  g.save();
  g.translate(p[0], p[1]);
  g.rotate(a);
  g.fillStyle = '#6b7f96';
  scRR(g, -fr * 1.6, -fr * 1.1, fr * 3.2, fr * 2.2, 2);
  g.fill();
  g.fillStyle = '#222';
  g.fillRect(-fr * 1.6, -fr * 1.4, fr * 3.2, fr * 0.4);
  g.fillRect(-fr * 1.6, fr * 1, fr * 3.2, fr * 0.4);
  g.fillStyle = '#c9d3e0';
  g.fillRect(fr * 0.8, -fr * 0.25, fr * 1.4, fr * 0.5);
  g.restore();
}
/** 救生艇在模擬上是不是已經下水：人在水域或下水坡道；船舶與岸邊火警整裝完就在外海側 @param {any} B @param {any} q */
function tacBoatWet(B, q) {
  if (q.ty !== 'boat' || tacGearing(B, q)) return false;
  if (q.f < 0) return !!tacSea(B);
  const n = B.water && q.f === 0 && B.L.N[q.c];
  return !!n && !n.lane && tacWCanBoat(B, q.c);
}
/**
 * 每幀更新這一組是不是畫在艇上（v.afl）：水域案件看畫面上走到哪裡，在岸上走過去的途中還是步行，到水邊才上艇
 * @param {any} B @param {any} G @param {any} q @param {any} v
 */
function tacBoatStep(B, G, q, v) {
  const wet = (/** @type {any} */ n) => {
    const r = G.r(n.c);
    return v.x >= r[0] && v.x <= r[0] + r[2] && v.y >= r[1] && v.y <= r[1] + r[3];
  };
  v.afl = tacSea(B)
    ? tacBoatWet(B, q)
    : !!B.water && !tacGearing(B, q) && B.L.N.some((n) => !n.lane && tacWCanBoat(B, n.c) && wet(n));
}
/** 這台艇現在不在拖車上（已經下水） @param {any} u */
function tacBoatOut(u) {
  if (u.code !== '艇' || u.st !== 'work' || u.inc == null) return false;
  const inc = findInc(u.inc),
    see = !!inc && TAC.open && TAC.id === inc.id,
    B = see ? TAC.B : inc && inc.tac,
    q = B && B.sq && B.sq.find((/** @type {any} */ x) => x.u === u.id),
    v = see && TAC.vis && TAC.vis[u.id];
  return !!q && (v ? !!v.afl : tacBoatWet(B, q));
}
/** 拖這台艇來的車停在畫面上的位置；外縣市支援的艇沒有 @param {any} q */
function tacBoatCar(q) {
  const u = q.ty === 'boat' ? findUnit(q.u) : null;
  return (u && u.towId && TAC.tv && TAC.tv[u.towId]) || null;
}
/** 救生艇（已下水）：艇上的人數、救起的人與航行時的水花 */
function tacSquadBoat(X, Q) {
  const { g, B, fr, T, G } = X;
  const { q, p, a, moving } = Q;
  g.save();
  g.translate(p[0], p[1]);
  g.rotate(tacSea(B) && q.f < 0 && !moving ? tacRibHd(G, B) : a);
  ribBoat(g, fr * 8.4, {
    crew: q.down ? 0 : q.n,
    pt: (q.bCarry && q.bCarry.length) || q.carry ? 1 : 0,
    sp: moving ? 0.8 : 0.08,
    jet: q.vcfg && q.vcfg.boatJet ? 1 : 0,
    T,
  });
  g.restore();
}
/**
 * 屋外待命的隊員並排站著，面向建物；道路現場沿著自己的車排開
 * @param {any} G @param {any} q @param {number} i @param {number} n @param {number[]} p @param {number} fr
 */
function tacWaitLine(G, q, i, n, p, fr) {
  const v = G.rs ? [0, 1] : TAC_SDV[q.side] || [0, 1],
    id = tacPId(q, i),
    l = (i - (n - 1) / 2) * 2.05 * fr,
    d = (hsh(id, 31) - 0.5) * fr * 0.9; // 站得有前有後
  return {
    x: p[0] + (v[0] ? d : l),
    y: p[1] + (v[0] ? l : d),
    // 隊長看著現場，其他人偶爾轉頭
    a: (G.rs ? (q.side === 'w' ? 0 : Math.PI) : Math.atan2(-v[1], -v[0])) + (i ? (hsh(id, 32) - 0.5) * 1.1 : 0),
  };
}
/** 每位隊員：停車整裝、行進縱隊、作業動作與頭燈 */
function tacSquadCrew(X, Q) {
  const { g, inc, B, G, vf, T, fr, hiRisk, armKind, gsD } = X;
  const { q, p, a, moving, qun, n } = Q;
  const pr0 = tacTaskProg(inc, B, q),
    gear = tacGearing(B, q),
    isEms = q.ty === 'ems' || q.ty === 'med',
    isTc = !!q.tcert,
    role = isTc ? 'tcert' : q.ty === 'resc' ? 'rescue' : isEms ? 'ems' : 'fire',
    hazLv = isTc || q.sdb ? '' : q.ppe || '',
    kit = tacKitOf(q),
    field = tacFieldWear(B),
    lampBox = q.f >= 0 && !B.out && q.f < B.F && !q.mil ? tacRoomAt(B, G, p) : null,
    lampX = lampBox && tacCel(B, vf, lampBox[4]),
    lampK = lampBox ? skyRoomDark(B, vf, lampX, tacPowerOn(inc), tacRoomLit(inc, B, vf, lampBox[4])) : 0;
  for (let i = 0; i < n; i++) {
    if (i === 1 && q.mate && !B.psych) continue; // 拆開行動的那個人另外畫（tac-ems-mate.js）
    // 救護分工：ALS 組由第一員（高級救護技術員）背心電監視器；鳳凰義消協勤時最後一員是義消，攜鏟式擔架
    const emsR = q.ty !== 'ems' ? '' : q.volEms && i === n - 1 ? 'vol' : (q.als || q.volEms) && i === 0 ? 'als' : '';
    // 停車整裝：消防／救助隊員在車側背氣瓶、戴面罩；救護人員剛下車即穿救護背心取救護包
    const who = isTc && !q.mil ? tcertWho(inc.id, i) : undefined;
    const gm = gear ? tacGearMember(B, q, i, n, fr, T, p) : null;
    if (gm && gm.hide) continue;
    if (gm && gm.step && i === 0) Q.tagP = [gm.x, gm.y]; // 走進來的途中，進度條跟著隊長
    if (gm) {
      if (!isEms && !isTc && gm.cyl) tacScbaProp(g, gm.cyl[0], gm.cyl[1], fr, gm.a, kit.cyl);
      tacMan(g, gm.x, gm.y, fr, '#f3c43b', gm.a, {
        id: tacPId(q, i),
        scba: !isEms && !isTc && !q.sdb && gm.scba,
        role,
        who,
        lead: i === 0 && !isEms && !isTc,
        rookie: !!q.rookie,
        hiRisk,
        armor: armKind,
        stab: !!(gsD && gsD.ems.stabVest),
        kit:
          !isEms || gm.pose === 'hands'
            ? undefined
            : gm.kit !== undefined
              ? gm.kit
              : emsR === 'vol'
                ? 4
                : emsR === 'als'
                  ? 1
                  : i % 4,
        emsR,
        act: gm.act,
        step: gm.step || 0,
        pose: gm.pose,
        t: T + i * 0.37 + qun * 0.11,
        haz: hazLv,
        ...kit,
        field,
      });
      continue;
    }
    // 行進時成縱隊、步伐擺動；靜止時散開成小圈；爬行時手腳交替較慢
    const gait = moving ? Math.sin(T * (Q.low === 2 ? 6.5 : 11) + i * 1.7) : 0,
      sp2 = moving ? 1.9 : 1.5,
      lat = moving ? ((i % 2) - 0.5) * fr * 1.1 : Math.sin(i * 2.1 + qun) * fr * 1.3;
    // 精神急症約束與擔架搬運：成員各有固定站位
    const pc = B.psych
      ? tacPsychCrewAt(G, B, q, i, p, a, fr, gait)
      : q.task === 'emsby' && !moving && q.f < 0
        ? tacEmsReadyCrew(q, i, p, fr)
        : q.f < 0 && !moving && !B.rtf && !q.down && !q.carry && !q.refill && TAC_OUT_WAIT.has(q.task)
          ? tacWaitLine(G, q, i, n, p, fr)
          : null;
    let act =
      q.down || q.carry || q.psychCarry
        ? ''
        : tacSqAct(pr0, i, moving) ||
          (!moving && i === 0 && (q.task === 'idle' || q.task === 'station') ? 'radio' : '');
    // 全組個人型熱顯像儀：每個人都在掃，不必一人看一人回報
    if (act === 'radio' && i % 2 && !q.mil && q.vcfg && q.vcfg.ticLv >= 3 && tacSqAct(pr0, 0, moving) === 'search')
      act = 'search';
    // 煙層低就蹲低或爬行（tac-draw-low.js）；拖救、攙扶與要用力的作業最低只到跪姿。防災士遇煙就撤出，不必壓低
    const low =
        isTc || q.down || pc || !Q.v
          ? 0
          : tacLowEase(Q.v, i, Math.min(Q.low, q.carry || q.carryGas || !TAC_CRAWL_ACT.includes(act) ? 1 : 2), X.fdt),
      [bk, lt] = tacLowSlot(i, i * sp2, lat / fr, low);
    let ox = pc
        ? pc.x - p[0]
        : Math.cos(a) * (-bk * fr) + Math.cos(a + Math.PI / 2) * lt * fr + Math.cos(a) * gait * fr * 0.15,
      oy = pc
        ? pc.y - p[1]
        : Math.sin(a) * (-bk * fr) + Math.sin(a + Math.PI / 2) * lt * fr + Math.sin(a) * gait * fr * 0.15;
    if (!q.down) {
      // 隊伍排得長，每個人各自避開停著的車
      const m = tacOffVeh(G, B, q, [p[0] + ox, p[1] + oy], fr, 1.15),
        d = Math.hypot(m[0] - p[0] - ox, m[1] - p[1] - oy);
      if (q.task === 'emsby' && pc && d > fr * 0.6) {
        // 車停得近：改站到擔架靠牆的那一邊
        ox = -ox;
        oy = -oy;
      } else if (d) {
        // 推多遠就沿車身散開多遠，走過去時才不會擠成一團
        const ux = (m[0] - p[0] - ox) / d,
          uy = (m[1] - p[1] - oy) / d,
          sl =
            (i - (n - 1) / 2) * Math.min(d, fr * 1.9) * (Math.abs(ux) > Math.abs(uy) ? Math.sign(ux) : -Math.sign(uy));
        ox = m[0] - p[0] - uy * sl;
        oy = m[1] - p[1] + ux * sl;
      }
    }
    if (q.mil) {
      g.save();
      g.translate(p[0] + ox, p[1] + oy);
      g.rotate(q.down ? a + Math.PI / 2 : a + gait * 0.18);
      tacRtfOfficer(g, q.milTier || 'infantry', fr, {
        id: tacPId(q, i),
        pk: tacPolKd(i),
        step: gait,
        gun: null,
        low,
        hands: !!(q.carry || q.task === 'search' || q.task === 'clear'),
        lead: i === 0,
        radio: act === 'radio' ? T : 0,
        cbrn: tacMilMask(B, q),
      });
      g.restore();
      continue;
    }
    const ma = q.down ? a + Math.PI / 2 : (pc ? pc.a : a) + gait * (pc || low > 1 ? 0.08 : 0.18),
      scba = !isEms && !field && !isTc && !q.sdb && (q.f >= 0 || q.task === 'rit' || act === 'mask');
    // 防災士只有拿手電筒的人照得亮
    const lamp = lampBox && (!who || who.kit === 'torch');
    if (lamp) skyCrewLamp(g, lampBox, p[0] + ox, p[1] + oy, ma, fr, lampK, (lampX && lampX.s) || 0, !isEms);
    tacMan(g, p[0] + ox, p[1] + oy, fr, '#f3c43b', ma, {
      id: tacPId(q, i),
      scba,
      step: gait,
      role,
      who,
      lead: i === 0 && !isEms && !isTc,
      rookie: !!q.rookie,
      hiRisk,
      armor: armKind,
      stab: !!(gsD && gsD.ems.stabVest),
      kit: !isEms ? undefined : emsR === 'vol' ? 4 : emsR === 'als' ? 1 : i % 4,
      emsR,
      act,
      gl: act ? tacGearLv(B, q, act, pr0) : undefined,
      t: T + i * 0.37 + qun * 0.11,
      pose:
        q.carry || q.psychCarry
          ? 'carry'
          : !moving && (q.task === 'deesc' || q.task === 'assess' || q.task === 'restrain')
            ? q.task
            : '',
      haz: hazLv,
      ...kit,
      field,
      low,
      down: !!q.down,
    });
    if (lamp && !who) skyLampDot(g, p[0] + ox, p[1] + oy, ma, fr, lampK);
    if (scba && q.vcfg && q.vcfg.scbaLed) tacAirLed(g, p[0] + ox, p[1] + oy, ma, fr, q.air, T);
  }
  if (tacK9SarOn(B, q)) tacSquadDog(X, Q, pr0);
}
/** 特搜搜救犬：瓦礫／倒塌／山搜現場隨領犬員，生命探測時鬆繩嗅聞、鎖定氣味趴下吠叫 */
function tacSquadDog(X, Q, pr0) {
  const { g, B, T, fr } = X;
  const { q, p, a, moving, qun, tgt } = Q;
  const srch = q.task === 'locate' || (!!B.sar && q.task === 'search');
  const d = tacK9SarPos(p, a, srch ? tgt : null, fr, T, srch ? (pr0 ? pr0.p || 0 : 0) : null, moving, qun);
  if (!d.off)
    tacK9Leash(
      g,
      p[0] + Math.cos(a - Math.PI / 2) * fr * 0.6,
      p[1] + Math.sin(a - Math.PI / 2) * fr * 0.6,
      d.x,
      d.y,
      fr,
    );
  g.save();
  g.translate(d.x, d.y);
  g.rotate(d.a);
  tacK9Dog(g, fr, { kind: 'sar', pose: d.pose, step: d.step || 0, t: T + qun, bark: d.bark, sd: qun });
  g.restore();
}
