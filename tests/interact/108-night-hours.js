// 現場時段：民眾熟睡、睡衣、證人與圍觀人數、高鐵停駛都要跟畫面上的遊戲時鐘一致（一天從 06:00 開始）
'use strict';
const { check, createAppSandbox } = require('./harness');

const r = createAppSandbox({ seed: 4 }).run(`(() => {
  const o = { sleep: {}, wear: {}, train: 0, trainNight: 0 };
  const at = (h) => ((h + 18) % 24) / 24 * DAY_LEN + 0.01;
  for (const h of [1, 7, 13, 22]) {
    S.t = at(h);
    o.sleep[h] = tacVpSleep(tacHour());
    o.wear[h] = tacWhoNight({ t0: S.t });
  }
  o.clock = gameClock();
  for (let t = 0; t < DAY_LEN * 12; t += 0.5) {
    const h = gameMinOfDay(t) / 60;
    if (!thsrTrainAt(0, t)) continue;
    o.train++;
    // 末班車 21 點前進站，約 4 小時內離開
    if (h >= 1.5 && h < 5) o.trainNight++;
  }
  return o;
})()`);
const s = r.sleep,
  w = r.wear;
check(
  '383. 熟睡、睡衣與高鐵停駛依遊戲時鐘的時段判斷，深夜熟睡最多、白天最少',
  r.clock === '22:00' && s[1] === 0.4 && s[7] === s[22] && s[1] > s[22] && s[22] > s[13] && w[1] && w[22] && !w[13] && r.train > 0 && !r.trainNight, // prettier-ignore
  r,
);
