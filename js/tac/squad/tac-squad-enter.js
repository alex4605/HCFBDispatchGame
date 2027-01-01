// 小組走進下一個空間：由入口入室、通過室內門、無門開口的掉落物、記錄水線軌跡
'use strict';

/** 走完這一步，進入下一個空間 @param {any} inc @param {any} B @param {any} q @param {MoveDoor} M */
function tacMoveEnter(inc, B, q, M) {
  const { ns, farCel } = M;
  q.mt = 0;
  const pc = q.c,
    pf = q.f,
    dpDoneK = q.dpDone;
  q.dpDone = null;
  q.cSwpDone = null;
  if (q.f >= 0 && ns[0] > q.f && rng() < 0.3) {
    const curC = tacCel(B, q.f, q.c);
    const stSmk = !tacNoFire(B) && ((curC && curC.s > 0.12) || (farCel && farCel.s > 0.12));
    tacSay(q, stSmk ? 'stairSmoke' : 'stair', B);
  }
  if (pf === B.F - 1 && ns[0] === B.F && !B.roof) {
    B.roof = 1;
    radio(inc, q.cs, '開啟頂樓屋頂出入口，登上屋頂分區。');
  }
  if (q.f < 0 && ns[0] >= 0 && q.ent) tacEnterBuilding(inc, B, q, M, dpDoneK);
  const dk = q.f >= 0 && q.f < B.F && ns[0] === q.f ? tacDK(B, q.f, pc, ns[1]) : null;
  if (dk !== null) {
    const fdd = B.fd.get(dk);
    if (fdd) tacFDPass(inc, B, q, dk, fdd);
    else if (!tacOpn(B, pc, ns[1], q.f)) tacEnterDoor(inc, B, q, M, dk, dpDoneK);
    if (!tacHasDoor(B, pf, pc, ns[1])) tacEnterDebris(inc, B, q, M);
  }
  q.f = ns[0];
  q.c = ns[1];
  if (q.f >= 0 && q.f < B.F && !B.out) tacEnterHall(inc, B, q);
  // 記錄帶水線推進軌跡供「沿水帶撤退」使用
  if (q.f >= 0 && q.line) {
    const tr = q.hoseTrail || (q.hoseTrail = []),
      ix = tr.findIndex((p) => p[0] === q.f && p[1] === q.c);
    if (ix >= 0) tr.length = ix + 1;
    else tr.push([q.f, q.c]);
  }
  if (q.f < 0) {
    q.side = q.xe && q.xe.c === pc ? q.xe.side : tacExitSide(B, q, pc, pf);
    q.xe = null;
    B.eo[q.side] = S.t;
    q.ent = null;
    q.inEnt = null;
    tacOutside(inc, B, q);
  }
}
/** 走道上有人倒著：經過的小組一定會碰到，不用另外下令搜索走道 @param {any} inc @param {any} B @param {any} q */
function tacEnterHall(inc, B, q) {
  const x = tacCel(B, q.f, q.c);
  if (x.ty !== 'hall' || !(x.vic > 0) || x.srch >= 1) return;
  x.srch = 1;
  radio(inc, q.cs, '在' + tacNm(B, q.f, q.c) + '發現 ' + x.vic + ' 名民眾，需要帶出去。');
}
/** 由屋外入口（或架梯窗口）入室，並檢查 RIT 與人員管制 */
function tacEnterBuilding(inc, B, q, M, dpDoneK) {
  const { farCel, hotHandle } = M;
  if (!q.ent.open && !q.ent.isLad) {
    q.ent.open = 1;
    if (!B.out && !q.ent.free && !q.ent.gate)
      tacDoorIn(inc, B, q, farCel, hotHandle || dpDoneK === 'E' + q.ent.side ? 'dctrl' : tacEntryMode(B, q));
  }
  B.eo[q.ent.side] = S.t;
  q.inEnt = q.ent;
  q.inT = S.t;
  tacOnce(
    inc,
    B,
    'entry',
    (B.out ? '首組進場：' : '首組入室：') +
      q.cs +
      '（' +
      TAC_SDN[q.ent.side] +
      '側' +
      (q.ent.isLad ? '架梯窗口' : q.ent.gate ? q.ent.gateNm || '閘門' : q.ent.free ? '開放邊界' : '入口') +
      '）',
  );
  // 已知有受困者時入室救人屬「2 進 2 出」的救人例外，不記缺失
  // 不必背空氣呼吸器、也沒有瓦礫的現場（精神急症、開門等），以及戶外的車輛、草地火警沒有「入室」，不需要 RIT
  if (
    ((tacNeedSCBA(B) && (!B.out || !!B.chem || !!(B.sc && B.sc.k === 'pit'))) || B.cells.some((x) => x.rub)) &&
    !B.sq.some((y) => y.task === 'rit' || y.task === 'ritgo') &&
    !B.viol.noRit &&
    !tacRitDone(B) &&
    !B.cells.some((x) => x.vic > 0 && (x.rep || x.rub || x.srch >= 1))
  ) {
    B.viol.noRit = 1;
    tacEvt(inc, B, 'warn', '未編成 RIT 即入室（' + q.cs + '）');
  }
  // 初期搶救時間緊迫：指揮車未到、或到場後 2 分鐘內、或安全官正在設置管制板時入室，不記缺失
  if (
    B.played &&
    !tacAcc(B) &&
    !B.viol.noAcc &&
    !B.role.safety &&
    S.t - B.t0 > 120 &&
    onScene(inc).some((u) => (u.code === '41' || u.code === '指') && u.st === 'work')
  ) {
    B.viol.noAcc = 1;
    tacEvt(inc, B, 'warn', '未設人員管制板即入室（' + q.cs + '）');
  }
}
/** 開門通過，依 ROE 隨手關門 */
function tacEnterDoor(inc, B, q, M, dk, dpDoneK) {
  const { ns, roe, farCel, hotHandle } = M;
  const wasShut = B.cd.has(dk);
  if (wasShut) {
    B.cd.delete(dk);
    tacSfx(B, 'doorOpen');
    if (q.task !== 'exit') tacDoorIn(inc, B, q, farCel, hotHandle || dpDoneK === dk ? 'dctrl' : tacEntryMode(B, q));
  }
  if (!B.out && roe.doorPass === 'close' && !tacDGone(B, dk) && !(B.dm && B.dm.get(dk) && B.dm.get(dk).panel)) {
    if (!q.line) {
      B.cd.add(dk);
      if (B.hoseDoor) B.hoseDoor.delete(dk);
      // 同一組同一處只報一次，收尾之後不報
      if (wasShut && q.task !== 'exit' && !B.done && tacSayGap(B, 'dc' + q.u + tacNm(B, q.f, ns[1]), 1e9)) {
        radio(
          inc,
          q.cs,
          '進入' + tacNm(B, q.f, ns[1]) + (tacNoFire(B) ? '並隨手關門。' : '並隨手關門，維持火煙侷限。'),
        );
      }
    } else {
      (B.hoseDoor || (B.hoseDoor = new Set())).add(dk);
      if (wasShut && q.task !== 'exit' && !B.done && tacSayGap(B, 'hd' + q.u + tacNm(B, q.f, ns[1]), 1e9))
        radio(inc, q.cs, '帶水線進入' + tacNm(B, q.f, ns[1]) + '（水線卡門，門扇無法完全閉合）。');
    }
  } else if (wasShut && q.task !== 'exit')
    radio(inc, q.cs, '打開' + tacNm(B, q.f, ns[1]) + '的門通過並保持開啟，侷限解除。');
}
/** 無門開口且未先掃射天花板：燒損、高溫空間上方掉落物可能砸傷入室人員 */
function tacEnterDebris(inc, B, q, M) {
  const { farCel } = M;
  if (!B.out && farCel && !farCel.cSwp && !tacOpenAir(B, farCel) && q.ty !== 'robot' && q.task !== 'exit') {
    const risk = (farCel.char || 0) >= 0.2 || farCel.h >= 0.35 || (B.dmg || 0) >= 0.4 || !!farCel.rub;
    if (risk && rng() < 0.28) {
      farCel.cSwp = 1;
      farCel.cSwpT = S.t;
      q.hp = Math.max(0.2, q.hp - 0.12 * tacHelmetDmgMult(q));
      radio(
        inc,
        q.cs,
        '注意！' + tacNm(B, farCel.f, farCel.c) + '上方燒損天花板掉落物砸中人員（未先水線掃射天花板）！',
      );
      if (q.hp < 0.3) tacDown(inc, B, q, '遭天花板掉落物砸傷');
    }
  }
}
