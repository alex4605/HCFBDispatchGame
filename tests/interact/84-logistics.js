// 後勤：專款與撥款、補貨與臨時採購、捐贈剩款、醫院補回耗材、裝備捐贈、穿錯防護報廢、存檔與畫面
'use strict';
const { check, createAppSandbox } = require('./harness');

const a = createAppSandbox({ seed: 4 }).run(`(() => {
  const o = {}, near = (x, y, e) => Math.abs(x - y) <= (e || 1e-6);
  const G = lgEnsure();
  // 新局與舊存檔都從 10 天份開始；專款和局庫分開
  o.start = Object.keys(LG_K).every((k) => near(lgDaysOf(k), 10));
  delete S.lg;
  o.old = lgEnsure() !== G && near(lgDaysOf('med'), 10);
  const g = lgEnsure();
  // 分隊越多撥款越多
  const al = lgAllot(), s0 = S.nst;
  S.nst = s0 - 1; o.allot = lgAllot() < al; S.nst = s0;
  // 局庫撥入：扣局庫、進專款、記到主計室
  S.money = 5000; g.fund = 0; g.xfer = 0; lgSet('xfer:20'); o.set = g.xfer === 20;
  lgSet('xfer:21'); o.badSet = g.xfer === 20;
  for (const k in LG_K) g.st[k] = lgNeed(k) * 40;
  const m0 = S.money;
  lgDaily();
  o.xfer = near(m0 - S.money, 20) && near(g.fund, al + 20, 0.01);
  // 補貨：錢不夠時每種先有三天份
  for (const k in LG_K) g.st[k] = 0;
  g.fund = lgNeedAll() * 3; g.days = 10; lgRestock();
  o.fair = Object.keys(LG_K).every((k) => near(lgDaysOf(k), 3, 0.05));
  // 專款有錢就不動局庫；專款空了才由局庫加價買
  g.fund = 500; g.st.med = 0.1; let m = S.money; lgTake('med', 2); o.fundFirst = S.money === m;
  g.fund = 0; g.st.med = 0; m = S.money; const got = lgTake('med', 2);
  o.emg = near(got, 2) && m - S.money >= Math.ceil(2 * LG_EMG);
  // 局庫也沒錢：用完就是用完，不會負數
  S.money = 0; g.fund = 0; g.st.med = 1; o.out = near(lgTake('med', 5), 1) && lgOut('med') && S.money === 0;
  // 專款上限與捐贈剩款
  g.fund = lgFundCap() - 5;
  const sp = lgRemSplit(12);
  o.split = sp.keep + sp.back === 12 && sp.keep <= 5 && /轉作後勤/.test(lgRemTxt(12)) && /收回/.test(lgRemTxt(12));
  // 醫院補回比例
  o.rate = [[35, 0.5], [50, 0.6], [75, 0.7], [100, 0.8]].every(([v, r]) => near(lgBackRate(v), r, 0.001));
  S.money = 5000; g.st.med = 50; lgMed(10, 0.7, 1); o.net = near(g.st.med, 47);
  o.json = JSON.parse(JSON.stringify(S.lg)).st.med === g.st.med;
  o.html = ['泡沫原液', '醫療耗材', '火場耗材', '化災耗材'].every((t) => lgHTML().includes(t)) && /data-lgset/.test(lgHTML());
  return o;
})()`);
check(
  '243. 後勤：專款與局庫分開、補貨先求每種都有、臨時採購、捐贈剩款、醫院補回耗材',
  Object.values(a).every(Boolean),
  a,
);

const b = createAppSandbox({ seed: 4 }).run(`(() => {
  const o = {};
  S.money = 5000;
  // 裝備捐贈：配發後車上真的有、剩款進專款、婉拒不影響民意
  const d = { id: uid++, day: S.day, donor: '測試宮', kind: 'temple', kindLbl: '廟宇善信', allowCodes: [], note: '', budget: 0, eq: { slot: 'tic', tier: 'hires', n: 1 } };
  d.budget = donGearDef(d.eq).cost + 9;
  S.donations = [d]; lgEnsure().fund = 0; DON_GEAR_MEMO.k = '';
  const L = donGearUnits(d), u = L.find((x) => x.st === 'idle');
  o.list = L.length > 0 && !!u;
  donGearAct(d.id + ':' + u.id);
  o.fit = u.cfg.items.some((x) => x.slot === 'tic' && x.tier === 'hires');
  o.gone = !S.donations.includes(d) && S.donDone[0].cs === u.cs;
  o.rem = Math.abs(lgEnsure().fund - 9) < 0.01;
  o.no2 = donGearCfg(u, d.eq) === null;
  // 耗材捐贈直接入庫
  const e = { id: uid++, day: S.day, donor: '測試人', kind: 'citizen', kindLbl: '熱心民眾', allowCodes: [], note: '', budget: 10, lg: 'fire' };
  S.donations = [e]; const f0 = lgEnsure().st.fire;
  donGearAct(e.id + ':0'); o.lg = Math.abs(lgEnsure().st.fire - f0 - 10) < 0.01 && !S.donations.length;
  // 穿消防衣進溶劑區：整套報廢，一組只算一次；汽油外洩不算
  const inc = spawn({ k: 'chem' }), q = { cs: '測試11', n: 3 };
  const B = { chem: { n: '甲苯', lv: 2, fl: 1 } };
  lgRuinCheck(inc, B, q); lgRuinCheck(inc, B, q);
  o.ruin = inc.lgRn && inc.lgRn.length === 1;
  lgRuinCheck(inc, { chem: TAC_FUEL }, { cs: '測試12', n: 3 });
  o.fuel = !(inc.lgRn || []).some((x) => x.cs === '測試12');
  return o;
})()`);
check('244. 民間捐裝備與耗材：配發、剩款、入庫；穿錯防護報廢消防衣', Object.values(b).every(Boolean), b);
