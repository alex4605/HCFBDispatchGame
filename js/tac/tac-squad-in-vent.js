// 戰術小組室內作業：各種排煙（負壓、水霧、垂直、開窗）與屋頂出入口
'use strict';

/** 排煙前先開窗，約 3 秒；固定窗或受熱卡死改破窗 */
function tacInOpenWin(inc, B, q, cl, dt, tail) {
  q.wk += dt;
  if (q.wk < 3) return;
  q.wk = 0;
  const needB = tacWinBreakNeed(B, cl, 0);
  tacOpenWin(inc, B, cl, q.cs, needB ? 'break' : 'open');
  radio(inc, q.cs, tacNm(B, q.f, q.c) + (needB ? '破窗' : '開窗') + tail);
}

/** 負壓排煙：在窗口架排風機把煙抽出（不像正壓會把空氣灌進火場） */
function tacInNpv(inc, B, q, cl, dt) {
  if (!cl.v) tacInOpenWin(inc, B, q, cl, dt, '架設排風機，負壓排煙開始。');
}

/** 水霧排煙：先開窗，再用水霧把煙從窗口帶出去 */
function tacInHydro(inc, B, q, cl, dt, eff) {
  if (!cl.v) {
    tacInOpenWin(inc, B, q, cl, dt, '完成，水霧排煙。');
    return;
  }
  if (q.line && eff > 0 && q.pf > 0) {
    cl.s = Math.max(0, cl.s - dt * 0.45 * q.pf);
    cl.wet = 1;
    for (const o of tacNb(B, q.f, q.c))
      if (!tacShut(B, q.f, q.c, o)) {
        const y = tacCel(B, q.f, o);
        y.s = Math.max(0, y.s - dt * 0.12 * q.pf);
      }
  }
  if (cl.s < 0.05 && tacNb(B, q.f, q.c).every((o) => tacShut(B, q.f, q.c, o) || tacCel(B, q.f, o).s < 0.15)) {
    q.task = 'hold';
    radio(inc, q.cs, tacNm(B, q.f, q.c) + '一帶濃煙已排除。');
  }
}

/** 垂直排煙：從頂樓樓梯上屋頂，在目標房間正上方開孔 */
function tacInVvent(inc, B, q, _cl, dt) {
  q.wk += dt;
  if (q.wk >= 12 / (q.vcfg ? q.vcfg.sawMult : 1)) {
    q.wk = 0;
    tacCel(B, B.F - 1, q.vc).vv = 1;
    tacEarlyVent(inc, B, tacCel(B, B.F - 1, q.vc));
    q.task = 'idle';
    radio(inc, q.cs, '屋頂開孔完成，' + tacNm(B, B.F - 1, q.vc) + '垂直排煙建立。');
  }
}

/** 開窗或破窗，建立排煙開口 */
function tacInVent(inc, B, q, cl, dt) {
  const needB = tacWinBreakNeed(B, cl, 0);
  const need = needB ? (q.ty === 'vent' ? 2.5 : 4.5) / (q.vcfg ? q.vcfg.breakMult : 1) : q.ty === 'vent' ? 1.4 : 2.5;
  q.wk += dt;
  if (q.wk >= need) {
    q.wk = 0;
    tacOpenWin(inc, B, cl, q.cs, needB ? 'break' : 'open');
    q.task = 'idle';
    tacSay(q, needB ? 'vent' : tacNoFire(B) || cl.s < 0.08 ? 'ventClean' : 'ventOpen', B);
    radio(
      inc,
      q.cs,
      tacNm(B, q.f, q.c) +
        (needB
          ? cl.wFix
            ? '為固定窗無法開啟，改採破窗完成，排煙開口建立。'
            : '窗框受高熱變形卡死，改採破窗完成，排煙開口建立。'
          : tacNoFire(B) || cl.s < 0.08
            ? '已推開窗戶，自然通風開口建立。'
            : '已推開窗戶，經窗排煙開口建立。'),
    );
  }
}

/** 開關頂樓屋頂出入口 */
function tacInRoof(inc, B, q, _cl, dt) {
  q.wk += dt;
  if (q.wk >= 4) {
    q.wk = 0;
    const op = q.roofOp !== 'close';
    B.roof = op ? 1 : 0;
    q.task = 'idle';
    radio(inc, q.cs, '頂樓屋頂出入口已' + (op ? (tacNoFire(B) ? '開啟。' : '開啟，樓梯間的煙往上排出。') : '關閉。'));
  }
}
