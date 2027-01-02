// 回歸測試共用：計數、開頁、戰術案類清單與模擬劇本
'use strict';
const path = require('path');
const URL = 'file://' + path.resolve(__dirname, '..', '..', 'index.html');
let fail = 0;
const ok = (name, cond, info) => {
  console.log((cond ? 'PASS ' : 'FAIL ') + name + (info ? '  ' + JSON.stringify(info) : ''));
  if (!cond) fail++;
};
const addFail = () => fail++;
const failN = () => fail;
const SEED = Number(process.env.SEED || 1);
// ?pause=1：載入後暫停即時迴圈，模擬只由測試推進，結果才可重現
async function page(b, seed = SEED) {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => {
    if (m.type() === 'error') errs.push(m.text());
  });
  await p.goto(URL + '?seed=' + seed + '&pause=1');
  await p.waitForTimeout(300);
  // 測試用：spawn 抽到不可達的位置會回傳 undefined，指定案類時重抽到成功為止
  await p.evaluate(() => {
    window.spawnK = (o, n = 40) => {
      for (let i = 0; i < n; i++) {
        const x = spawn(o);
        if (x) return x;
      }
      throw new Error('spawnK：' + JSON.stringify(o) + ' 連續 ' + n + ' 次產生失敗');
    };
  });
  return { p, errs };
}
// 戰術案類：涵蓋火警、救助、化災、軌道、水域、RTF、CIT 與複合大傷代表場景（去重後 69 種）
const TAC_KINDS = [
  'mfire',
  'hifire',
  'fact',
  'tinfire',
  'nursing',
  'skyscraper',
  'wastefire',
  'garbtruck',
  'rooffire',
  'ktvfire',
  'hotelfire',
  'shopfire',
  'cramfire',
  'jossshop',
  'cinemafire',
  'hotbrake',
  'fuelspill',
  'cabinsmoke',
  'termfire',
  'aprhit',
  'hijack',
  'carsea',
  'fieldcar',
  'pondcar',
  'holdgas',
  'dgbox',
  'cranehit',
  'ferryhit',
  'barnfire',
  'coldstore',
  'arcadefire',
  'garagefire',
  'templefire',
  'landfill',
  'carfire',
  'truckfire',
  'tanker',
  'gas',
  'co',
  'sewer',
  'confined',
  'tunnel',
  'ship',
  'cargo',
  'collapse',
  'forced',
  'odor',
  'lift',
  'chem',
  'schoollab',
  'pileup',
  'hiway',
  'buscrash',
  'crane',
  'drainfall',
  'train',
  'transit',
  'sinkhole',
  'slide',
  'height',
  'balcony',
  'airlanding',
  'elec',
  'crowd',
  'rtc',
  'kidcar',
  'machine',
  'fall',
  'powerline',
  'foodpois',
  'tentfire',
  'lonewolf',
  'tactical',
  'derail',
  'flood',
  'drown',
  'swift',
  'hazmat',
  'brawl',
  'polinj',
  'tree',
  'smokerep',
  'armedfight',
  'mrescue',
  'search',
  'hypothermia',
  'stuck',
  'bessfire',
  'evfire',
  'solarfire',
  'forest',
  'majorind',
  'scaffold',
  'nightmkt',
  'subchem',
  'nh3leak',
  'dustexp',
  'psych',
  'crisis',
  'terror',
];
// 已知戰術 AI 還無法自行結案的案類（場景本身可玩，缺的是 AI 指揮邏輯）：只警告不算失敗；修好後從清單移除
const TAC_KNOWN_OPEN = {};
// 戰術模擬上限：一般 2400 秒（大型火場撲滅後的殘火處理與撤收可能超過 1000 秒）；已知未結案的案類 1200 秒即可，省測試時間
const tacCap = (k) => (TAC_KNOWN_OPEN[k] ? 24000 : 48000);
// 指定案類的建物火災，派二級火警編組並由戰術 AI 指揮到結案；cap 為戰術模擬步數上限（每步 0.05 秒）
const TAC_RUN = `([k,cap])=>{S.spawn=999;for(const z in POOL)for(const lv in POOL[z])POOL[z][lv]=[k];for(const z in POOLB)for(const lv in POOLB[z])POOLB[z][lv]=[k];
 for(let i=0;i<9&&!S.inc.length;i++)spawn();const inc=S.inc[0];if(!inc)return{k,none:1};sendLv(inc,2);reindex();auto(inc);
 let n=0;while(!inc.rev&&n<20000&&S.inc.includes(inc)){step(.05);n++}
 if(!S.inc.includes(inc))return{k,early:1};
 tacInit(inc);let t=0;for(;t<cap&&S.inc.includes(inc);t++){step(.05);if(inc.req&&t%20===0)answer(inc,true,false)}
 return{k,closed:!S.inc.includes(inc),t:Math.round(t*.05)}}`;
// det 劇本：一般勤務（指揮中心自動派遣）＋三場同時進行的戰術火場（戰術 AI 指揮）＋跨日結算（火災預防科兩難、財務）
// 浮點數取 9 位有效數字再雜湊，避免不同 Chromium 版本最後一位差異造成誤報
const DET_RUN = `()=>{const R=v=>typeof v==='number'?+v.toPrecision(9):v;
 for(let i=0;i<4000;i++)step(.05);
 for(const k of ['mfire','hifire','fact']){let inc;for(let t=0;t<40&&!(inc&&inc.k===k);t++){if(inc)S.inc=S.inc.filter(x=>x!==inc);spawn({k});inc=S.inc[S.inc.length-1]}inc.rev=1;sendLv(inc,2);reindex();tacInit(inc)}
 const snap=[];for(let i=0;i<6000;i++){step(.05);if(i===1500)snap.push(S.inc.map(i=>i.tac&&i.tac.cells.map(c=>[c.h,c.s,c.gh,c.o2,c.vh,c.fu])))}
 return JSON.stringify([S.t,S.day,S.rep,S.score,S.money,snap,S.inc.map(i=>[i.k,i.x,i.y,i.work,i.ph]),S.units.map(u=>[u.id,u.x,u.y,u.st,u.inc]),S.hz,S.fi],(k,v)=>R(v))}`;

module.exports = { URL, SEED, ok, addFail, failN, page, TAC_KINDS, TAC_KNOWN_OPEN, tacCap, TAC_RUN, DET_RUN };
