// 戰術指揮：大量傷病患的「檢傷官」（由人員徒步進入現場檢傷，不是固定在車旁的檢傷站）
// 1. 指派一組救護車（91 優先；選取中的救護組會被優先指派）的人員擔任檢傷官，徒步進入現場
// 2. 進場後以擴音器呼叫「能走的人往我這邊集合」：能自行行走的傷患約 75% 配合，走到傷患集結處接受檢傷
//    走過來的人約 10% 願意留下，編成「志願者編組」協助搬運傷患（只在無煙、無熱、無危害的安全區）
// 3. 接著檢傷官走到每一處已知有傷患的位置，以 START 檢傷貼上紅／黃／綠標籤（同時打開呼吸道、壓迫止血），
//    標記後該處傷患情況較穩，救護組與志願者依標籤優先搬運紅色
// 4. 檢傷完回到傷患集結處，傷患依顏色排序後送、裝載較快；有新發現的傷患再去標記
'use strict';
const TAC_TRI_COMPLY = 0.75,
  TAC_TRI_STAY = 0.1,
  TAC_TRI_TAG = 3; // 配合比例、留下當志願者比例、每名傷患檢傷秒數
// 這一處傷患的顏色分布（依該處傷勢與受夾人數推估；受夾者至少黃色）
function tacTriMix(x) {
  const n = x.vic || 0;
  if (!n) return { r: 0, y: 0, g: 0 };
  const vh = x.vh === undefined ? 0.75 : x.vh,
    pin = Math.min(n, (x.pin || 0) + (x.bedv || 0) + (x.lbv || 0));
  const fr = vh < 0.45 ? 0.6 : vh < 0.65 ? 0.3 : vh < 0.8 ? 0.12 : 0.04,
    fy = vh < 0.45 ? 0.35 : vh < 0.65 ? 0.45 : vh < 0.8 ? 0.4 : 0.25;
  let r = Math.round(n * fr),
    y = Math.round(n * fy);
  if (r + y > n) y = n - r;
  if (r + y < pin) y = pin - r;
  return { r, y, g: n - r - y };
}
// 能自行行走的人數（未受夾、非臥床、未上長背板，且傷勢尚可）
function tacTriWalkers(x) {
  const mob = Math.max(0, (x.vic || 0) - (x.pin || 0) - (x.bedv || 0) - (x.lbv || 0));
  if (!mob) return 0;
  const vh = x.vh === undefined ? 0.75 : x.vh,
    p = vh >= 0.8 ? 0.8 : vh >= 0.55 ? 0.5 : vh >= 0.4 ? 0.2 : 0;
  return Math.round(mob * p);
}
// 是否為已知有傷患的位置（民眾指認、已搜索）
const tacTriKnown = (x) => x.vic > 0 && x.f >= 0 && (x.srch >= 1 || x.rep);
// 建立隨車人員小組（非救護編組案類的救護車人員下車擔任檢傷官）
function tacTriMkSq(B, o) {
  return Object.assign(
    {
      rookie: 0,
      cafs: 0,
      foam: 0,
      vcfg: null,
      usar: 0,
      ma: null,
      als: 0,
      ty: 'ems',
      n: 2,
      f: -1,
      c: 0,
      nf: -1,
      nc: 0,
      mt: 0,
      tf: -1,
      tc: 0,
      task: 'idle',
      air: 1,
      hp: 1,
      down: 0,
      carry: 0,
      line: 0,
      lt: 0,
      prev: null,
      resc: null,
      low: 0,
      ext: 0,
      wk: 0,
      tside: B.arr,
      side: B.arr,
      tmv: 0,
      pf: 0,
      len: 0,
      src: null,
      burst: 0,
      ent: null,
      ws: null,
      fat: 0,
      cyl: 2,
    },
    o,
  );
}
// 開設檢傷官（tacStnOpen 呼叫）：uid 為擔任的救護車
function tacTriStart(inc, B, uid) {
  const u = S.units.find((x) => x.id === uid);
  if (!u) return;
  let q = B.sq.find((x) => x.u === uid);
  if (!q) {
    q = tacTriMkSq(B, { u: uid, cs: u.cs, code: u.code, triOnly: 1 });
    B.sq.push(q);
  }
  q.tri = 1;
  q.task = 'tri';
  q.triP = 'in';
  q.wk = 0;
  q.prev = null;
  q.stn = null;
  const st = tacTriStand(B, q);
  q.tf = st ? st.f : -1;
  q.tc = st ? st.c : 0;
  B.tri = { u: uid, t: S.t, walk: [], vol: 0, volN: 0, tagN: 0, callN: 0 };
  radio(inc, q.cs, '本車擔任檢傷官，攜帶擴音器與檢傷標籤進入現場，先呼叫能行走的傷患集合，再逐一檢傷標記。');
}
// 撤除檢傷官
function tacTriStop(inc, B) {
  const t = B.tri;
  if (!t) return;
  B.tri = null;
  const q = B.sq.find((x) => x.u === t.u);
  if (!q) return;
  q.tri = 0;
  q.triP = null;
  if (q.triOnly) {
    B.sq.splice(B.sq.indexOf(q), 1);
    return;
  }
  if (q.task === 'tri') {
    q.task = tacIn(q) ? 'exit' : 'idle';
    q.tf = -1;
    q.tc = 0;
  }
}
// 擴音器呼叫的位置：從入口進來最近、安全且可以走到的空地
function tacTriStand(B, q) {
  let best = null,
    bd = 1e9;
  for (const x of B.cells) {
    if (x.f < 0 || !tacEmsSafe(x) || tacObst(B, x.c)) continue;
    if (x.f !== (B.bf || 0) && !B.out) continue;
    if (tacCan(B, q, 'move', x.f, x.c) !== '') continue;
    const p = tacPath(B, -1, 0, x.f, x.c);
    if (!p.length && x.f >= 0) continue;
    const near = B.cells.filter((y) => y.vic > 0 && y.f === x.f).length;
    const d = p.length - near * 0.5;
    if (d < bd) {
      bd = d;
      best = x;
    }
  }
  return best;
}
// 下一個要標記的位置：已知有傷患、還沒標記、安全可達；紅色傷勢（傷勢重）與距離近的優先
function tacTriNext(B, q) {
  let best = null,
    bv = -1e9;
  for (const x of B.cells) {
    if (!tacTriKnown(x) || x.triT || x.triX > S.t || !tacEmsSafe(x)) continue;
    if (tacCan(B, q, 'search', x.f, x.c) !== '') continue;
    const d = tacIn(q) ? tacPath(B, q.f, q.c, x.f, x.c).length : tacPath(B, -1, 0, x.f, x.c).length;
    const v = x.vic * 0.6 + (1 - (x.vh === undefined ? 0.75 : x.vh)) * 4 - d * 0.5;
    if (v > bv) {
      bv = v;
      best = x;
    }
  }
  return best;
}
// 擴音器呼叫：附近能走的傷患約 75% 走向傷患集結處
function tacTriCall(inc, B, q) {
  const t = B.tri;
  let n = 0,
    cells = 0;
  for (const x of B.cells) {
    if (!(x.vic > 0) || x.f < 0 || !tacEmsSafe(x)) continue;
    if (!B.out && x.f !== q.f) continue;
    const d = tacPath(B, q.f, q.c, x.f, x.c).length;
    if (d > 10) continue;
    const w = tacTriWalkers(x);
    let k = 0;
    for (let i = 0; i < w; i++) if (rng() < TAC_TRI_COMPLY) k++;
    if (!k) continue;
    x.vic -= k;
    n += k;
    cells++;
    x.srch = Math.max(x.srch || 0, 1);
    // 走到傷患集結處的時間依距離
    for (let i = 0; i < k; i++)
      t.walk.push({
        t: S.t + 3 + d * 1.2 + rng() * 4,
        vh: Math.min(1, Math.max(0.6, (x.vh === undefined ? 0.8 : x.vh) + 0.15)),
      });
  }
  t.callN += n;
  B.triCall = (B.triCall || 0) + 1;
  radio(
    inc,
    q.cs,
    '（擴音器）「我是消防隊檢傷官，還能走路的人，請往我這邊集合！」' +
      (n ? '約 ' + n + ' 名可行走傷患從 ' + cells + ' 處起身走向傷患集結處。' : '現場沒有能自行行走的傷患回應。'),
  );
  if (n) tacEvt(inc, B, 'milestone', '檢傷官擴音呼叫：可行走傷患 ' + n + ' 名前往集結處');
}
// 走到集結處的傷患：約 10% 留下編成志願者，其餘綠色檢傷（多數免送醫）
function tacTriArrive(inc, B) {
  const t = B.tri;
  if (!t.walk.length) return;
  const now = t.walk.filter((w) => S.t >= w.t);
  if (!now.length) return;
  t.walk = t.walk.filter((w) => S.t < w.t);
  for (const w of now) {
    if (rng() < TAC_TRI_STAY) {
      t.vol++;
      B.resc++;
      B.noTx = (B.noTx || 0) + 1;
      continue;
    } // 輕傷留下協助：算已救出、免送醫
    tacPatient(inc, B, w.vh, '檢傷官', 0, { walk: 1 });
  }
  // 志願者滿 2 人編成一組（每組 2～4 人）；走來的人都到齊時，剩 1 人也編組
  while (t.vol >= 2 || (t.vol >= 1 && !t.walk.length)) {
    const m = Math.min(4, t.vol);
    t.vol -= m;
    t.volN++;
    const cs = '志願者 ' + t.volN;
    B.sq.push(
      tacTriMkSq(B, {
        u: 'civv:' + inc.id + ':' + t.volN,
        cs,
        code: '民',
        vol: 1,
        civv: 1,
        sk: 'civv',
        n: m,
        cyl: 0,
        tside: B.st.triage ? B.st.triage.side : B.arr,
        side: B.st.triage ? B.st.triage.side : B.arr,
      }),
    );
    radio(
      inc,
      '檢傷官',
      '走到集結處的傷患中有 ' + m + ' 名輕傷民眾願意留下協助，編成「' + cs + '」，可協助安全區的傷患搬運。',
    );
    tacEvt(inc, B, 'milestone', '志願者編組：' + cs + '（' + m + ' 名）');
  }
}
// 檢傷官小組任務（tacSquad 在 q.task==='tri' 時呼叫；移動由 tacSquadMove 處理，這裡只處理到點後的作業）
function tacTriTask(inc, B, q, cl, dt) {
  if (!B.tri || B.tri.u !== q.u) {
    q.tri = 0;
    q.task = 'idle';
    return;
  }
  if (q.triP === 'in') {
    // 到達呼叫位置：擴音器呼叫
    q.wk += dt;
    if (q.wk < 2) return;
    q.wk = 0;
    tacTriCall(inc, B, q);
    q.triP = 'tag';
    q.tx = null;
    return;
  }
  if (q.triP === 'tag') {
    const x = q.tx ? tacCel(B, q.tx[0], q.tx[1]) : null;
    if (x && q.f === q.tx[0] && q.c === q.tx[1]) {
      // 到點：逐名檢傷
      if (!(x.vic > 0) || x.triT) {
        q.tx = null;
        q.wk = 0;
        return;
      }
      q.wk += dt;
      if (q.wk < Math.min(15, TAC_TRI_TAG * x.vic)) return;
      q.wk = 0;
      q.tx = null;
      tacTriTagCell(inc, B, q, x);
      return;
    }
    if (x) {
      x.triX = S.t + 30;
      q.tx = null;
    } // 走不到：30 秒內先略過這一處
    const nx = tacTriNext(B, q);
    if (nx) {
      q.tx = [nx.f, nx.c];
      q.tf = nx.f;
      q.tc = nx.c;
      q.wk = 0;
      return;
    }
    // 沒有已知傷患要標記：回傷患集結處協助分類後送
    q.triP = 'ccp';
    q.tf = -1;
    q.tc = 0;
    q.tx = null;
    radio(inc, q.cs, '已知傷患位置檢傷標記完成（共 ' + B.tri.tagN + ' 處），檢傷官回到傷患集結處協助分類後送。');
    return;
  }
  if (q.triP === 'ccp') {
    // 在集結處：有新的已知傷患再出去標記
    q.wk += dt;
    if (q.wk < 4) return;
    q.wk = 0;
    const nx = tacTriNext(B, q);
    if (nx) {
      q.triP = 'tag';
      q.tx = [nx.f, nx.c];
      q.tf = nx.f;
      q.tc = nx.c;
    }
  }
}
// 標記一處：貼紅黃綠標籤，同時打開呼吸道、壓迫止血（傷勢略為穩定）
function tacTriTagCell(inc, B, q, x) {
  x.triT = S.t;
  x.srch = Math.max(x.srch || 0, 1);
  x.vh = Math.min(1, (x.vh === undefined ? 0.75 : x.vh) + (x.vh < 0.45 ? 0.06 : 0.02));
  B.tri.tagN++;
  B.triTagN = (B.triTagN || 0) + 1;
  const m = tacTriMix(x);
  radio(
    inc,
    q.cs,
    tacNm(B, x.f, x.c) +
      '檢傷完成：' +
      (m.r ? '紅 ' + m.r + ' ' : '') +
      (m.y ? '黃 ' + m.y + ' ' : '') +
      (m.g ? '綠 ' + m.g : '').trim() +
      (x.pin > 0 ? '（' + x.pin + ' 名受夾待救助組脫困）' : '') +
      '，已貼檢傷標籤。',
  );
  tacEvt(inc, B, 'victim', '檢傷標記：' + tacNm(B, x.f, x.c) + '（紅' + m.r + '黃' + m.y + '綠' + m.g + '）');
}
// 志願者編組：閒置時自動去搬運已標記、未受夾的傷患（紅色優先）
function tacTriVolAI(inc, B) {
  for (const q of B.sq) {
    if (!q.civv || q.down || q.carry || q.task !== 'idle' || q.tmv) continue;
    let best = null,
      bv = -1e9;
    for (const x of B.cells) {
      if (!x.triT || tacPinFree(x) <= 0) continue;
      if (
        B.sq.filter((y) => y !== q && y.tf === x.f && y.tc === x.c && (y.task === 'search' || y.task === 'carry'))
          .length >= 2
      )
        continue;
      if (tacCan(B, q, 'search', x.f, x.c) !== '') continue;
      const m = tacTriMix(x),
        v = m.r * 3 + m.y * 1.5 + m.g * 0.5;
      if (v > bv) {
        bv = v;
        best = x;
      }
    }
    if (best && tacOrder(inc, q, 'search', best.f, best.c, 1))
      radio(inc, q.cs, '前往' + tacNm(B, best.f, best.c) + '協助搬運傷患。');
  }
}
// 每幀（tacStnStep 之後）：檢傷官仍在場、走來的傷患到達、志願者自動搬運
function tacTriStep(inc, B, dt) {
  if (B.tri) {
    const q = B.sq.find((x) => x.u === B.tri.u);
    if (!q || q.down || !B.st.triage) {
      if (B.st.triage && !q) delete B.st.triage;
      tacTriStop(inc, B);
    } else tacTriArrive(inc, B);
  }
  // 志願者自動派工每秒檢查一次（每格都要算路線，不必每幀）
  if (B.sq.some((q) => q.civv)) {
    B.triAT = (B.triAT || 0) - dt;
    if (B.triAT <= 0) {
      B.triAT = 1;
      tacTriVolAI(inc, B);
    }
  }
}
// 志願者編組只能在安全區移動、搬運（沒有防護裝備，不做醫療處置以外的救助作業）
function tacTriCan(B, q, k, f, c) {
  if (!q.civv) return '';
  if (!/^(move|exit|search)$/.test(k)) return '志願者只能協助安全區的傷患搬運';
  if (f === undefined || f < 0) return '';
  const x = tacCel(B, f, c);
  if (!tacEmsSafe(x) || tacRoute(B, q, f, c).some((p) => p[0] >= 0 && !tacEmsSafe(tacCel(B, p[0], p[1]))))
    return '拒絕：志願者沒有防護裝備，只能在無煙、無熱、無危害的安全區協助';
  if (k === 'search' && x.vic > 0 && tacPinFree(x) <= 0) return '這裡的傷患受夾，需要救助組脫困';
  return '';
}
// 戰術板：已檢傷標記的位置顯示紅／黃／綠人數標籤
function tacTriDrawTag(g, x, cx, cy) {
  const m = tacTriMix(x),
    it = /** @type {Array<[string,number]>} */ ([
      ['#ef4444', m.r],
      ['#facc15', m.y],
      ['#22c55e', m.g],
    ]).filter((a) => a[1] > 0);
  if (!it.length) return;
  g.font = '700 10px ' + FONT;
  const w = 15,
    tw = it.length * w + 6;
  g.fillStyle = 'rgba(16,12,12,.85)';
  scRR(g, cx - tw / 2, cy - 7, tw, 14, 3);
  g.fill();
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  it.forEach((a, i) => {
    const x0 = cx - tw / 2 + 3 + i * w;
    g.fillStyle = a[0];
    g.fillRect(x0 + 1, cy - 5, w - 2, 10);
    g.fillStyle = '#111';
    g.fillText(String(a[1]), x0 + w / 2, cy + 0.5);
  });
}
// AI：傷患 6 名以上的大傷現場一有救護車就指派檢傷官（10 名以上時只要 1 輛救護車在場）；小現場傷患堆積 3 名以上再指派
const tacTriWant = (inc, B) =>
  !B.st.triage && (B.vtot >= 6 || B.pts.length >= 3) && tacAmbFree(inc, B) >= (B.vtot >= 10 ? 1 : 2);
