// 說話看時間：案類、報案內容、對話泡泡、新聞與貼文只出現在說得通的時段與天氣
'use strict';
const { createAppSandbox, check } = require('./harness.js');

const when = createAppSandbox({ seed: 21 }).run(`(() => {
  const o = {}, T0 = S.t;
  const at = (h) => { S.t = (((h - 6 + 24) % 24) / 24) * DAY_LEN + 0.05; };
  const HRS = [...Array(48)].map((_, i) => i / 2);
  // 案類全天平均的權重不變；半夜沒有診所轉診、營養午餐與消防栓查察，白天沒有夜市氣爆
  o.mean = Object.keys(KIND).filter((k) => KIND[k].hour).every((k) => { let s = 0; for (let h = 0; h < 240; h++) s += kindHourX(k, h / 10); return Math.abs(s / 240 - 1) < 0.02; });
  o.kinds = Object.values(KIND).filter((d) => d.hour).length > 80;
  at(3); const night = new Set(); for (let i = 0; i < 1500; i++) night.add(pickKindW(['ems', 'clinic', 'schoolfood', 'insp_ws', 'heat', 'drunk', 'cook'], 'city'));
  o.night = !night.has('clinic') && !night.has('schoolfood') && !night.has('insp_ws') && !night.has('heat') && night.has('ems') && night.has('drunk') && night.has('cook');
  at(10); const day = new Set(); for (let i = 0; i < 1500; i++) day.add(pickKindW(['nightmkt', 'clinic', 'crowd'], 'city'));
  o.day = day.has('clinic') && !day.has('nightmkt') && !day.has('crowd');
  // 每個案類在自己的時段內，至少有一段說得通的報案；各種說法不重複、代號都對得到原本的第一句
  const miss = [];
  for (const k in KIND) { const d = KIND[k], L = d.dlgm || d.dlg; if (!L) continue;
    for (const h of HRS) { if (!kindHourX(k, h) || (d.z === 'any' && 0)) continue; at(h); if (!L.some((x) => (Array.isArray(x) ? callWays(x[0], x[1] || '') : callWays(x, '')).length)) { miss.push(k + '@' + h); break; } } }
  o.some = !miss.length || miss.join();
  const first = new Set([...Object.values(KIND).flatMap((d) => (d.dlgm || d.dlg || []).map((x) => (Array.isArray(x) ? x[0] : x))), ...MED.map((M) => M.a)]);
  const lost = Object.keys(CALL_VARIANTS).filter((k) => !first.has(k));
  o.keys = !lost.length || lost.join();
  const vs = Object.values(CALL_VARIANTS).flat();
  o.uniq = new Set(vs.map((x) => x[0])).size === vs.length && vs.every((x) => x.length === 2 && x[0] && x[1]);
  // 換說法只換第一句與回答，不用模擬亂數；晴天不會說下雨路滑，也不會說颱風吹斷電線
  at(3); const r0 = RNG_ST, k0 = Object.keys(CALL_VARIANTS)[2];
  const said = new Set(); for (let id = 1; id < 60; id++) said.add(callSay(k0, '', id)[0]);
  o.say = RNG_ST === r0 && said.size > 1 && ![...said].some((s) => /下雨/.test(s));
  o.dry = !callPool(KIND.powerline.dlg).some((x) => /颱風/.test(x[0])) && !callPool(KIND.flood.dlg).some((x) => /雨太大/.test(x[0]));
  // 閒聊：半夜不會講「下午還有常訓」；全天都說不通的句子不存在
  o.talk = !talkPool([['飯多盛一點，下午還有常訓。', '再來一碗！']]).length;
  at(12); o.talk2 = talkPool([['飯多盛一點，下午還有常訓。', '再來一碗！']]).length === 1;
  const all = [], flat = (x) => { if (Array.isArray(x) && typeof x[0] === 'string') all.push(x); else if (x && typeof x === 'object') Object.values(x).forEach(flat); };
  [STN_LINES, STN_LINES_WHEN, STN_TOPICS, STN_LINES_EXTRA, HQ_TALK, HQ_OFF_TALK, CC_LINES, HOSP_ED_LINES, HOSP_WARD_LINES, HOSP_BED_LINES, HOSP_LIGHT_LINES, HOSP_TOPICS, HOSP_OWN_LINES].forEach(flat);
  const mute = all.filter((l) => !HRS.some((h) => sayFits(SAY_TALK, l, { h, rain: false, wind: false }) || sayFits(SAY_TALK, l, { h, rain: true, wind: true })));
  o.never = !mute.length || JSON.stringify(mute.slice(0, 4));
  // 看幾點的台詞：早、午、晚、深夜都有話說，而且和規則不衝突
  for (const [n, T] of [['stn', STN_LINES_HOUR], ['hosp', HOSP_HOUR_LINES], ['cc', CC_HOUR_LINES]]) {
    o[n] = [7.5, 12.2, 18, 23, 3].every((h) => talkHours(T, h).length >= 2);
    const bad = []; for (const h of HRS) for (const l of talkHours(T, h)) if (!sayFits(SAY_TALK, l, { h, rain: false, wind: false })) bad.push(h + l[0]);
    o[n + 'ok'] = !bad.length || bad.slice(0, 5).join();
  }
  // 日常新聞與貼文：每則都有說得通的時候，抽出來的此刻都說得通
  const R = { morning: [5, 10], day: [10, 16], evening: [16, 20], night: [20, 29], all: [5, 29] };
  const dead = [...OP_CIVIC_NEWS, ...OP_CIVIC_COMMENTS].filter((x) => { for (let h = R[x.tod][0]; h < R[x.tod][1]; h += 0.5) if (sayFits(SAY_TALK, x.text, { h: h % 24, rain: false, wind: false })) return false; return true; });
  o.civic = !dead.length || dead.map((x) => x.text).slice(0, 3).join();
S.inc = []; const off = []; for (const h of HRS) for (let d = 0; d < 6; d++) { at(h); S.t += d * DAY_LEN; for (const x of [...opinionHeadlines(), ...opinionComments()]) if (x.civic && !sayFits(SAY_TALK, x.text, { h, rain: false, wind: false })) off.push(h + x.text); }
  const hrs = new Set(); let hrOk = true; for (const h of [3.5, 7.5, 12.5, 17.5, 23.5]) for (let d = 0; d < 60; d++) { at(h); S.t += d * DAY_LEN; for (const x of [...opinionHeadlines(), ...opinionComments()]) { if (/凌晨四點開始揉|批發市場凌晨/.test(x.text)) { hrs.add(1); hrOk = hrOk && h < 6; } if (/垃圾車音樂響起，整條巷子的住戶/.test(x.text)) hrOk = hrOk && h > 17 && h < 19; if (/午間大排長龍|午餐漲價五元/.test(x.text)) { hrs.add(2); hrOk = hrOk && h > 11 && h < 13; } } }
  o.hourNews = hrs.size === 2 && hrOk;
  o.feed = !off.length || off.slice(0, 3).join();
  S.t = T0;
  return o;
})()`);
check(
  '157. 說話看時間：案類只在合理時段出現而全天比例不變；報案、閒聊、新聞與貼文都說得通',
  Object.values(when).every((v) => v === true),
  when,
);
