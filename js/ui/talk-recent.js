// 對話的記憶：分隊記得自己剛跑過的案件與事故、知道新聞跑馬燈正在播什麼；台詞在 talk-lines-recent.js
// 只存在記憶體（跟著這一局的 S 走，不進存檔、不用模擬亂數）；重新整理後從空白開始，剛結束的案件仍由執勤統計補上
'use strict';

/** 每個分隊最近發生的事，新的在前 @type {WeakMap<object, Record<string, any[]>>} */
const STN_MEM = new WeakMap();
const STN_MEM_N = 8, // 每隊記幾件
  STN_MEM_HOT = 1 / 8, // 幾天內算「剛發生」（三小時），優先聊
  STN_MEM_KEEP = 2; // 幾天後就不提了

/** 記下一件事 @param {number | null | undefined} si @param {any} e */
function stnRemember(si, e) {
  if (si == null || !SPOT[si]) return;
  let M = STN_MEM.get(S);
  if (!M) STN_MEM.set(S, (M = {}));
  M[si] = [{ ...e, t: S.t }, ...(M[si] || [])].slice(0, STN_MEM_N);
}

/** 這個分隊還記得的事 @param {number} si @returns {any[]} */
function stnMemOf(si) {
  const M = STN_MEM.get(S);
  return ((M && M[si]) || []).filter((e) => S.t >= e.t && S.t - e.t < STN_MEM_KEEP * DAY_LEN);
}

/** 泡泡裡用的短地名：去掉行政區與門牌 @param {any} addr */
function talkPlace(addr) {
  const s = opShortAddr(addr, true).replace(/^.{2,3}區/, ''),
    m = /^.{1,7}?(?:大道|[一二三四五六七八九十]路|路|街|巷)/.exec(s) || /^.{1,7}?(?:公園|市場|港|山|園|站|橋)/.exec(s);
  return m ? m[0] : s.slice(0, 8);
}

/** 結案時各隊記下自己去過的案件：每隊一筆，挑最值得聊的一點 @param {any} inc @param {boolean | number} ok */
function stnRememberCase(inc, ok) {
  const pm = inc.pm || {},
    ck = statsClsKey((KIND[inc.k] || {}).cls || '其他');
  let n = 0,
    lost = 0;
  for (const B of inc.tacS || (inc.tac ? [inc.tac] : [])) {
    n += B.resc || 0;
    lost += B.lost || 0;
  }
  const long = S.t - (inc.t0 || S.t) > DAY_LEN / 8;
  const f = !ok
    ? 'bad'
    : pm.dead || lost || pm.tor || (pm.ohca && !pm.ohcaRosc)
      ? 'dead'
      : pm.ohca
        ? 'rosc'
        : inc.k === 'hoax'
          ? 'hoax'
          : n > 0
            ? 'saved'
            : pm.noTx
              ? 'notx'
              : long
                ? 'long'
                : ck;
  const e = { f, n, ck, k: inc.k, ad: talkPlace(inc.addr), full: opShortAddr(inc.addr, false) };
  const seen = new Set();
  for (const u of S.units)
    if (u.inc === inc.id && u.si != null && !u.ma && !u.hq && !seen.has(u.si)) {
      seen.add(u.si);
      stnRemember(u.si, e);
    }
}

/** 多久以前的說法 @param {number} t0 */
function talkWhen(t0) {
  const h = ((S.t - t0) / DAY_LEN) * 24,
    now = gameMinOfDay() / 60;
  if (h < 2) return '剛剛';
  if (h > now + 24) return '前天';
  if (h > now) return '昨天';
  const at = now - h;
  return at < 5 ? '半夜' : at < 12 ? '早上' : at < 18 ? '下午' : '晚上';
}

/** 代入地名、時間、人數、車號；太長的句子放不進泡泡就不用 @param {string[][]} T @param {any} e @returns {string[][]} */
function talkFill(T, e) {
  const w = talkWhen(e.t);
  return T.map((l) =>
    l.map((s) =>
      s.replace(/\{(\w+)\}/g, (_, k) => (k === 'w' ? w : e[k] === undefined || e[k] === null ? '' : String(e[k]))),
    ),
  ).filter((l) => l.every((s) => s.length <= 24));
}

/** 這件事能不能拿來說笑 @param {any} e */
const talkGrave = (e) => e.f === 'bad' || e.f === 'dead' || KIND_SET.grave.has(e.k || '');

/** 分隊剛發生、該優先聊的事 @param {number} si @returns {string[][]} */
function stnHotLines(si) {
  const e = stnMemOf(si)[0];
  if (!e || S.t - e.t > STN_MEM_HOT * DAY_LEN || (talkGrave(e) && e.f !== 'bad' && e.f !== 'dead' && e.f !== 'rosc'))
    return [];
  return talkFill(TALK_CASE[e.f] || [], e);
}

/** 稍早到前天的事，偶爾想起來；結果不好的不反覆提 @param {number} si @returns {string[][]} */
function stnOldLines(si) {
  const o = [];
  for (const e of stnMemOf(si))
    if (S.t - e.t > STN_MEM_HOT * DAY_LEN && !talkGrave(e) && TALK_CASE_OLD[e.f])
      o.push(...talkFill(TALK_CASE_OLD[e.f], e));
  return o;
}

/** 標題的第一個短句，太長就不引用 @param {string} s */
function talkClause(s) {
  const c = s
    .split(/[，：；！？。]/)[0]
    .replace(/「/g, '『')
    .replace(/」/g, '』')
    .trim();
  return c.length >= 5 && c.length <= 17 && (c.match(/『/g) || []).length === (c.match(/』/g) || []).length ? c : '';
}

/**
 * 新聞與網路正在討論什麼：跑馬燈上的標題、最近被轉傳的畫面；講到自己隊上跑的案件另有反應
 * @param {number} [si] 分隊；局本部與指揮中心不給
 * @returns {string[][]}
 */
function talkNews(si) {
  const o = [],
    mem = si === undefined ? [] : stnMemOf(si);
  for (const h of OPINION.news || []) {
    if (h.lv === 'crit' && /殉職|罹難|死亡/.test(h.text)) continue;
    const own = mem.find((e) => e.full && e.full.length > 4 && h.text.includes(e.full));
    if (own) {
      o.push(...talkFill(talkGrave(own) ? TALK_NEWS.ownBad : TALK_NEWS.own, own));
      continue;
    }
    const q = talkClause(h.text);
    if (!q) continue;
    const r = (TALK_NEWS_TAG.find(([re]) => re.test(h.tag)) || [
      0,
      h.lv === 'civic' ? TALK_NEWS.any : TALK_NEWS.fire,
    ])[1];
    // 同一則新聞每次接同一種回應，換一則才換人吐槽
    o.push(['電視說「' + q + '」。', ...r[talkHash(q) % r.length]]);
  }
  const v = (OPINION.viral || [])[0];
  if (v && S.t - v.t < DAY_LEN / 4 && S.t >= v.t && v.addr)
    o.push(...talkFill(v.pos ? TALK_NEWS.viralGood : TALK_NEWS.viralBad, { t: v.t, ad: talkPlace(v.addr) }));
  return o;
}

/** 指揮中心記得的上一通案件 @returns {string[][]} */
function ccHotLines() {
  const h = S.stats && S.stats.hist && S.stats.hist[0];
  if (!h || S.t - h.t > DAY_LEN / 12 || S.t < h.t) return [];
  const e = { t: h.t, ad: talkPlace(h.addr) };
  return talkFill(
    h.ok ? (KIND_SET.grave.has(h.k) ? CC_RECENT.grave : CC_RECENT[h.ck] || CC_RECENT.ems) : CC_RECENT.bad,
    e,
  );
}
