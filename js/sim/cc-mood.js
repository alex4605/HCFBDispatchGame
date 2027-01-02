// ===== 派遣員士氣：指揮中心值勤員的應答語氣與自動派遣策略隨士氣改變 =====
// 派遣員士氣＝全局士氣－當下進線壓力（同時處理的案件超過在席人力時，每多一案 -2，最多 -12）
// - 倦怠（< 50）：應答冷淡不耐、DA-CPR 說服力下降、自動派遣變慢且只派最低限度、晚通報電力公司與警方
// - 平穩（50～68）：照標準作業
// - 熱忱（> 68）：應答耐心安撫、DA-CPR 較容易說服報案人、自動派遣較快、多報案火警預先加派第二出動
// 應答語氣以案件編號雜湊選句（hrMoodRoll），不消耗模擬 rng
const CC_MOOD_LO = 50;
const CC_MOOD_HI = 68;

/** 指揮中心進線壓力（扣派遣員士氣） */
function ccLoadPen() {
  const cc = S.cc || { disp: 1 };
  let n = 0;
  for (const inc of S.inc) if (!inc.train && !inc.tac) n++;
  const cap = 2 + (cc.disp || 1) * 1.5;
  return Math.min(12, Math.max(0, n - cap) * 2);
}

/** 派遣員士氣 */
function ccMorale() {
  const m = S.hr ? S.hr.morale : 70;
  return Math.max(0, Math.min(100, m - ccLoadPen()));
}

/** 派遣員狀態：burn 倦怠／std 平穩／warm 熱忱 */
function ccMoodTier(m) {
  const v = m == null ? ccMorale() : m;
  return v < CC_MOOD_LO ? 'burn' : v > CC_MOOD_HI ? 'warm' : 'std';
}

/** 自動派遣節奏倍率：倦怠最慢 ×1.6、熱忱 ×0.85 */
function ccPaceMult(m) {
  const v = m == null ? ccMorale() : m;
  if (v < CC_MOOD_LO) return 1 + Math.min(0.6, (CC_MOOD_LO - v) / 50);
  if (v > CC_MOOD_HI) return 0.85;
  return 1;
}

/** 火警自動派遣出動等級：倦怠只派第一出動；熱忱在 3 通以上報案就預先加派第二出動 */
function ccFireLv(inc, m) {
  const calls = inc.calls || 1;
  const t = ccMoodTier(m);
  if (t === 'burn') return 1;
  if (t === 'warm') return calls >= 3 ? 2 : 1;
  return calls >= 4 ? 2 : 1;
}

/** 倦怠派遣員要等案件進線一段時間後才通報電力公司、警方、環保局 */
function ccNotifyReady(inc, m) {
  if (ccMoodTier(m) !== 'burn') return true;
  return S.t - inc.t0 >= 20;
}

/** 倦怠派遣員不主動補派（到場後的車輛缺口要等現場請求） */
function ccRefillOk(m) {
  return ccMoodTier(m) !== 'burn';
}

/** DA-CPR 報案人接受率修正：倦怠 -0.15、熱忱 +0.08 */
function ccDaCprAdj(m) {
  const t = ccMoodTier(m);
  return t === 'burn' ? -0.15 : t === 'warm' ? 0.08 : 0;
}

/** DA-CPR 指導語 */
function ccDaCprLine(inc, pre, m) {
  const t = ccMoodTier(m);
  if (t === 'burn') return pre + '平放、兩手疊起來壓胸口中間，快一點，不要一直問。';
  if (t === 'warm')
    return pre + '您做得到的，我陪您一起：讓他平躺在硬的地面，兩手疊起來壓胸口正中央，跟著我數，一、二、三、四…';
  return pre + '請把他平放在硬的地面上，兩手掌重疊壓在胸口正中央，跟著我的節奏用力壓。';
}

/** 受理應答語氣、被貼上網的貼文與民意增減 */
const CC_TONE = {
  burn: {
    d: -0.3,
    why: '119 應答態度被貼上網',
    lines: [
      '講重點，地址在哪裡？',
      '你先不要一直哭，這樣我聽不懂。',
      '好啦好啦，車派了，等一下。',
      '（嘆氣）又是這種…你確定要叫救護車？',
      '不用一直重複，我知道了。',
      '你旁邊有沒有人會講？換一個人來講。',
      '先生你不要問我那麼多，救護車到了你再問他們。',
      '地址講慢一點，再講一次，我沒聽清楚。（語氣不耐）',
    ],
    posts: [
      '打 119 說我爸倒在{a}，派遣員第一句就「講重點」，我整個人都在抖欸',
      '剛剛報案被 119 嫌我講太慢，是不是很累？但我真的很慌…',
      '119 電話那頭一直嘆氣，聽得出來很不耐煩，報案的人壓力更大吧',
      '幫路倒的阿伯打 119，被反問「你確定要叫救護車？」愣了一下',
    ],
  },
  warm: {
    d: 0.2,
    why: '119 派遣員暖心應答被分享',
    lines: [
      '我知道您很害怕，車子已經在路上了，我會陪您等到他們到。',
      '您做得很好，先深呼吸，門打開、燈打開，救護人員馬上到。',
      '別擔心，我們已經派車了，有任何變化隨時跟我說。',
      '謝謝您冷靜告訴我這些，很有幫助，消防隊正在趕過去。',
      '電話不要掛，我一直都在，您不是一個人。',
      '您先顧好自己的安全，不要靠近冒煙的地方，我們的人快到了。',
      '小朋友你好勇敢，叔叔問你幾個問題，你慢慢回答就好。',
    ],
    posts: [
      '在{a}打 119，派遣員一直陪我講話到救護車來，真的穩住我了 🥹',
      '119 的派遣員好溫柔，一步一步教我壓胸，還說「你做得很好」，想哭',
      '報案時我完全慌了，派遣員一句「我陪你」就讓我冷靜下來，謝謝你們',
    ],
  },
};

/** 受理時加一句反映派遣員狀態的應答；約三成被錄音或轉述貼上網 */
function ccMoodLog(inc) {
  if (!inc || inc.train || !Array.isArray(inc.log) || !S.hr) return null;
  const m = ccMorale();
  const t = ccMoodTier(m);
  if (t === 'std') return null;
  const id = hrMoodIncId(inc);
  // 越極端越常出現：倦怠 士氣 50→20 時 25%→70%；熱忱 士氣 68→88 時 20%→60%
  const p =
    t === 'burn' ? Math.min(0.7, 0.25 + (CC_MOOD_LO - m) * 0.015) : Math.min(0.6, 0.2 + (m - CC_MOOD_HI) * 0.02);
  if (hrMoodRoll(id, 31) >= p) return null;
  const T = CC_TONE[t];
  const last = inc.log.length ? inc.log[inc.log.length - 1].t || 0 : 0;
  inc.log.push({ w: '台', s: T.lines[Math.floor(hrMoodRoll(id, 37) * T.lines.length)], t: last + 1.5 });
  if (hrMoodRoll(id, 41) < 0.3) hrMoodPost(inc, 'cc' + t, T.d, T.posts, t === 'warm', T.why);
  return t;
}

/** 回覆現場「回報」的語氣 */
function ccNoteReply(cs, m) {
  const t = ccMoodTier(m);
  if (t === 'burn') return cs + '，收到。';
  if (t === 'warm') return cs + '，安民收到，辛苦了，注意自身安全，有需要隨時回報。';
  return cs + '，安民收到，請持續回報。';
}

/** 指揮中心面板：主管席看得到的派遣台氣氛 */
const CC_MOOD_DESC = {
  burn: '倦怠。應答變得簡短不耐，自動派遣慢下來，只派第一出動、不主動補派，電力公司與警方晚通報，外語報案一律轉三方通譯。',
  std: '平穩，照標準作業程序派遣，約一半的英語報案能自己問。',
  warm: '熱忱。應答耐心安撫，自動派遣較快，多人報案的火警會預先加派第二出動；英語報案大多能自己問，日語也有一部分可以。',
};
function ccMoodLine() {
  const m = Math.round(ccMorale());
  const pen = Math.round(ccLoadPen());
  return '派遣台氣氛：士氣 ' + m + (pen ? '（進線壓力 -' + pen + '）' : '') + '，' + CC_MOOD_DESC[ccMoodTier(m)];
}
