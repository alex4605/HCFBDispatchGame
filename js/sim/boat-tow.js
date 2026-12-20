// 救生艇與消防機器人的載運（見 docs/lore.md「水域救援與機器人」）
// 艇：自己不會上路，出勤一定要同分隊一台在隊的警備車、越野警備車（43）或小型消防車（16，放車頂）拖著走，
//     兩車一起出發、一起到場；拖車返隊時艇也跟著回去。到場要先下水：現場有救助器材車（71，車尾有吊臂）吊放快很多
// 履：消防機器人由 45 車（消防三噸半，警備車的一種）載運，到場要從尾板卸下才能作業
// 外縣市支援的艇與機器人自帶載運車，不受此限
'use strict';

/** 可以拖艇的車種（依優先順序） */
const BOAT_TOW_CODES = ['警', '43', '16'];
const BOAT_LAUNCH_S = 16; // 人力推艇下水
const BOAT_LAUNCH_CRANE_S = 5; // 71 吊臂吊放
const ROBOT_UNLOAD_S = 8; // 45 車尾板卸下機器人

/** 這台艇需要拖車嗎（自己的艇才要；外縣市支援自帶） */
function boatNeedsTow(u) {
  return !!u && u.code === '艇' && !u.ma;
}

/** 同分隊可以拖這台艇的車（在隊、車況可出勤） */
function boatTowOf(u) {
  if (!boatNeedsTow(u)) return null;
  for (const c of BOAT_TOW_CODES) {
    const v = S.units.find(
      (x) =>
        x.si === u.si &&
        x.code === c &&
        !x.gone &&
        x.st === 'idle' &&
        (typeof fleetCanRun !== 'function' || fleetCanRun(x)) &&
        (typeof hrCheck !== 'function' || hrCheck(x, false).ok),
    );
    if (v) return v;
  }
  return null;
}

/** 艇出勤時帶上拖車：拖車跟著派到同一案件，艇照拖車的路線走 */
function boatHitch(inc, u, tow) {
  if (!tow || !send(inc, tow)) return false;
  u.towBy = tow.id;
  u.towId = tow.id;
  u.path = tow.path.map((p) => p.slice());
  u.turn = Math.max(u.turn, tow.turn);
  radio(inc, tow.cs, '拖曳救生艇 ' + u.cs + ' 一同出勤。');
  return true;
}

/**
 * 被拖著走的艇：位置跟著拖車（在拖車後方一點）。出勤時一起到場，返隊時若拖車也在返隊就再掛上一起回去
 * u.towBy 掛著的拖車；u.towId 這趟出勤的拖車（返隊時找它）
 * @returns {boolean} 這一步已處理完（不必再自己移動）
 */
function boatTowStep(u) {
  const tow = S.units.find((x) => x.id === (u.towBy || u.towId));
  if (!tow || u.st === 'idle' || u.st === 'oos') {
    u.towBy = 0;
    u.towId = 0;
    return false;
  }
  const same = tow.st === u.st && (u.st === 'back' || (u.st === 'go' && tow.inc === u.inc));
  if (same) {
    const hd = tow.hd || 0;
    u.towBy = tow.id;
    u.x = tow.x - Math.cos(hd) * 0.35;
    u.y = tow.y - Math.sin(hd) * 0.35;
    u.hd = hd;
    u.turn = tow.turn;
    return true;
  }
  if (!u.towBy) return false;
  u.towBy = 0;
  // 拖車到場（開始作業）或回到分隊：艇就在拖車旁，跟著到達
  if ((u.st === 'go' && tow.inc === u.inc) || (u.st === 'back' && tow.st === 'idle')) {
    u.x = tow.x;
    u.y = tow.y;
    u.path = [];
    u.turn = 0;
  } else if (u.st === 'go') {
    // 拖車被改派走了：艇自己想辦法到場
    const inc = S.inc.find((i) => i.id === u.inc);
    const p = inc && pathTo(u, inc);
    if (p) u.path = p;
  }
  return false;
}

/**
 * 到場準備：艇要下水、機器人要卸下，準備好之前還不算投入作業
 * @returns {boolean} 已經用無線電報過到場
 */
function boatArrive(u, inc) {
  if (u.code === '艇') {
    const crane = onScene(inc).some((v) => v.code === '71' && v.st === 'work');
    u.lnT = S.t + (crane ? BOAT_LAUNCH_CRANE_S : BOAT_LAUNCH_S);
    radio(inc, u.cs, crane ? '到場，由救助器材車吊臂吊放下水。' : '到場，人力推艇下水中。');
    return true;
  } else if (u.code === '履') {
    u.lnT = S.t + ROBOT_UNLOAD_S;
    radio(inc, u.cs, '45 車到場，尾板卸下消防機器人。');
    return true;
  } else if (u.code === '71') {
    // 71 晚到：還在推艇下水的改用吊臂
    for (const v of onScene(inc))
      if (v.code === '艇' && v.lnT > S.t + BOAT_LAUNCH_CRANE_S) {
        v.lnT = S.t + BOAT_LAUNCH_CRANE_S;
        radio(inc, u.cs, '到場，以吊臂協助 ' + v.cs + ' 下水。');
      }
  }
  return false;
}
