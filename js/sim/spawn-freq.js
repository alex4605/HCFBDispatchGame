// 案件發生率與進線頻率
// 1) 案類權重（KIND 的 freq 欄位）：參照消防局實際勤務組成（救護約占七成以上，其中以車禍、跌倒、急病為大宗；
//    一般火災、疑似火警、住警器與煮食不慎次之；大型災害、重大事故與恐攻極為罕見）。
//    權重為「每千件進線約幾件」的相對值；案類組成不隨遊戲天數改變，
//    只在一天之內依合理時段挪動（case-when.js）。
// 2) 進線頻率：隨玩家成立分隊數（S.nst / NST0）成比例上升；開局 16 分隊（含港務消防隊）為基準 ×1.00，
//    特殊日期間的災害進線另由 sday.js 控制，背景進線維持基準頻率（×1.00）。
'use strict';
// 區域加權：山區、水域、港區、機場與國道的在地案類在該區比例較高；工業區的工安／化災案件；鄉間的雜草火與鐵皮屋
const KIND_ZB = { forest: 20, water: 20, port: 20, airport: 20, hiway: 8 };
const KIND_ZX = {
  industry: {
    boost: 10,
    ks: [
      'chemfire',
      'fact',
      'majorind',
      'dustexp',
      'nh3leak',
      'warehouse',
      'bessfire',
      'tanker',
      'confined',
      'fall',
      'machine',
      'hazmat',
      'gasblast',
    ],
  },
  rural: {
    boost: 3,
    ks: [
      'grassfire',
      'tinfire',
      'farmfire',
      'landfill',
      'farmspray',
      'farmroll',
      'fieldcar',
      'pondcar',
      'wellfall',
      'barnfire',
      'templefire',
      'oldhouse',
    ],
  },
};
// 案類權重（沒寫 freq 的案類：依 rare 推估，否則視為一般小型案件）
function kindW(k, z) {
  const d = KIND[k];
  if (!d) return 0;
  let w = d.freq;
  if (w === undefined) w = d.rare ? d.rare * 10 : 3;
  if (d.z === z && KIND_ZB[z]) w *= KIND_ZB[z];
  const X = KIND_ZX[z];
  if (X && X.ks.includes(k)) w *= X.boost;
  const sea = d.sea; // 季節與輿情貼文同一套，依遊戲天數輪替
  if (sea && !sea[0].includes(opSeasonKey())) w *= sea[1];
  w *= traitKindX(k); // 局長體質：火、水屬性
  w *= hazKindMult(k); // 危險物品管理科：列管場所合規率
  return w;
}
// 從候選池依權重抽一個案類（候選池重複項目不影響權重）
function pickKindW(pool, z) {
  const ks = [...new Set(pool)],
    h = gameMinOfDay() / 60,
    ws = ks.map((k) => kindW(k, z) * kindHourX(k, h)),
    tot = ws.reduce((a, b) => a + b, 0);
  if (!(tot > 0)) return pick(pool); // 這個時段沒有合適的案類
  let r = rng() * tot;
  for (let i = 0; i < ks.length; i++) {
    r -= ws[i];
    if (r <= 0) return ks[i];
  }
  return ks[ks.length - 1];
}
// 進線頻率倍率：隨玩家目前成立的一般分隊數相對於開局 14 隊成比例上升（港務等特殊分隊不計）
// 開局 14 隊 ×1.00（一天 360 秒約 9.5 件）、28 隊 ×2.00（約 19 件）、全 51 隊 ×3.64
// 特殊日期間不適用：背景進線維持基準頻率，由 sday.js 控制災害進線。
const SPAWN_PORT_N = PORT_ROSTER.length;
const SPAWN_BASE_ST = NST0 - SPAWN_PORT_N;
function spawnFreq() {
  if (S.sday && S.sday.cur) return 1;
  const gen = ((S && S.nst) || NST0) - SPAWN_PORT_N;
  return Math.max(SPAWN_BASE_ST, gen) / SPAWN_BASE_ST;
}
// 下一件一般進線的間隔（秒；基準平均約 38 秒，一天 DAY_LEN=360 秒約 9.5 件）
function spawnGap() {
  return (30 + rng() * 16) / spawnFreq();
}
