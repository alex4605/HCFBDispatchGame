// 消防控制中心、氣體偵測、幕僚與指揮權交接（建議、增援、策略與報告在 tac-command-support.js）
'use strict';

// ===== 防火門 =====
/** 防火門在哪裡：船上是艙梯 @param {any} B */
const tacFdWhere = (B) => (B.ship ? '艙梯' : '樓梯間');
const TAC_FDN = { auto: '常閉', mag: '常開（連動）', wedge: '被卡住常開', gone: '已被拆除' };
// 小組經過樓梯間的防火門：常閉門開門通過後自動關回；有水帶通過時門被卡住無法關閉
function tacFDPass(inc, B, q, key, d) {
  if (!B.fdK.has(d.f) && !tacNoFire(B)) {
    B.fdK.add(d.f);
    const bad = [...B.fd.values()].filter((x) => x.f === d.f && (x.t === 'gone' || x.t === 'wedge'));
    if (bad.length) {
      const g = bad.some((x) => x.t === 'gone');
      radio(
        inc,
        q.cs,
        tacFlr(B, d.f) +
          tacFdWhere(B) +
          '防火門' +
          (g ? '已被拆除' : '被雜物卡住常開') +
          '，' +
          tacFdWhere(B) +
          '無法阻煙！',
      );
      tacEvt(inc, B, 'warn', tacFlr(B, d.f) + tacFdWhere(B) + '防火門' + (g ? '被拆除' : '卡住常開'));
    }
  }
  if (d.t !== 'auto') return;
  B.cd.delete(key);
  const o = B.fdO.get(key) || { h: new Set() };
  o.t = S.t;
  if (q.line) o.h.add(q.u);
  B.fdO.set(key, o);
}
// 每秒：常開式防火門偵煙後關閉（少數故障）；通過後的常閉門自動關回；統計攻擊梯
function tacFDStep(inc, B, dt) {
  B.fdT = (B.fdT || 0) - dt;
  if (B.fdT > 0) return;
  B.fdT = 1;
  for (const [key, d] of B.fd) {
    if (d.t === 'mag' && tacCel(B, d.f, d.o).s > 0.15) {
      if (rng() < 0.85) {
        d.t = 'auto';
        if (!B.fdO.has(key)) B.cd.add(key);
      } else d.t = 'wedge';
    }
  }
  for (const [key, o] of B.fdO) {
    const d = B.fd.get(key);
    if (!d || d.t !== 'auto') {
      B.fdO.delete(key);
      continue;
    }
    const hold = [...o.h].some((u) => {
      const q = B.sq.find((y) => y.u === u);
      return q && q.line && tacIn(q) && !q.down;
    });
    if (hold) {
      if (!o.w) {
        o.w = 1;
        const q = B.sq.find((y) => o.h.has(y.u));
        if (tacSayGap(B, 'fd' + key, 120))
          radio(inc, q ? q.cs : '安全官', '水帶通過' + tacNm(B, d.f, d.s) + '防火門，門無法關閉，注意樓梯間進煙。');
      }
      continue;
    }
    if (S.t - o.t > 2) {
      B.cd.add(key);
      B.fdO.delete(key);
    }
  }
  // 攻擊梯：有水線的入室小組所走的樓梯
  B.atkS = new Set();
  for (const q of B.sq)
    if (q.line && tacIn(q) && q.f > B.bf && q.lent) {
      const p = tacPath(B, tacEF(B, q.lent), q.lent.c, q.f, q.c);
      for (let i = 1; i < p.length; i++)
        if (p[i][0] !== p[i - 1][0]) {
          B.atkS.add(p[i][1]);
          break;
        }
    }
}
// 門控關門：被拆除的防火門關不了；卡住或常開的防火門關上後恢復自動關閉
function tacFDClose(B, key) {
  const d = B.fd.get(key);
  if (!d) return true;
  if (d.t === 'gone') return false;
  d.t = 'auto';
  B.fdO.delete(key);
  return true;
}
// ===== 氣體偵測（五用氣體偵測器：O₂、LEL、CO、H₂S、HCN）=====
const TAC_GAS = [
  ['o2', 'O₂', '%'],
  ['lel', 'LEL', '%'],
  ['co', 'CO', 'ppm'],
  ['h2s', 'H₂S', 'ppm'],
  ['hcn', 'HCN', 'ppm'],
];
// 合成材質多的空間燃燒時 HCN（氰化氫）較高
const TAC_HCNK = {
  shelf: 2,
  rack: 2.2,
  bunk: 1.8,
  park: 2,
  stall: 1.6,
  store: 1.5,
  shop: 1.4,
  food: 1.3,
  machine: 1.3,
  care: 1.2,
  ward: 1.2,
};
function tacGasRead(B, x) {
  const k = x.ty === 'room' ? tacK(B, x.f, x.c) : '',
    hf = TAC_HCNK[k] || 1,
    sm = Math.max(0, (18 - x.o2) / 6);
  let lel = 0,
    h2s = 0;
  if (x.o2 < 15 && x.s > 0.55) lel += (15 - x.o2) * 5 + x.s * 8; // 悶燒熱裂解產生的可燃氣體（爆燃前兆）
  if (x.li) lel += x.h > 0.02 || x.emb ? 18 : 6; // 鋰電池熱失控釋出氫氣等可燃氣體
  if (B.gasL && B.gasL.t > 0 && x.f === B.bf) {
    const g = B.gasL.c;
    lel += x.c === g ? 55 : B.L.N[g].nb.includes(x.c) ? 28 : x.ty === 'hall' ? 10 : 0;
  }
  if (B.gas !== undefined && !B.gasX && !B.gasOut && x.f === B.gasF && x.c === B.gas && x.h > 0.2) lel += 8; // 瓦斯桶受熱洩漏
  if (B.k === 'chemfire' && k === 'machine') h2s += 4 + x.h * 30 + x.s * 10;
  if (B.chem && x.cz > 0) {
    if (B.chem.fl) lel += x.cz * (B.chem.lelk || 70);
    if (B.chem.h2s) h2s += x.cz * 150;
  }
  if (k === 'park' || k === 'mech') h2s += x.s * 3;
  const co = Math.min(
    1999,
    Math.round((x.s * 700 + x.h * 1400) * (1 + sm) + (B.chem && B.chem.co ? (x.cz || 0) * 2400 : 0)),
  );
  const hcn = Math.min(99, Math.round((x.s * 22 + x.h * 18) * hf * 10) / 10);
  return { o2: Math.round(x.o2 * 10) / 10, lel: Math.min(100, Math.round(lel)), co, h2s: Math.round(h2s), hcn };
}
// 警報值：O₂ <19.5%；LEL ≥10%；CO ≥35 ppm；H₂S ≥10 ppm；HCN ≥4.7 ppm
function tacGasBad(r) {
  const b = [];
  if (r.o2 < 19.5) b.push('缺氧');
  if (r.lel >= 10) b.push('可燃氣體');
  if (r.co >= 35) b.push('CO');
  if (r.h2s >= 10) b.push('H₂S');
  if (r.hcn >= 4.7) b.push('HCN');
  return b;
}
const tacGasCol = (k, v) =>
  k === 'o2'
    ? v < 19.5 || v > 23.5
      ? '#ff6a5a'
      : '#9d9a92'
    : (k === 'lel' ? v >= 10 : k === 'co' ? v >= 200 : k === 'h2s' ? v >= 10 : v >= 10)
      ? '#ff6a5a'
      : (k === 'co' ? v >= 35 : k === 'hcn' ? v >= 4.7 : false)
        ? '#e9a13b'
        : '#9d9a92';
function tacGasMeas(inc, B, q, x) {
  const r = tacGasRead(B, x);
  x.gm = Object.assign({ t: S.t }, r);
  const bad = tacGasBad(r);
  radio(
    inc,
    q.cs,
    tacNm(B, x.f, x.c) +
      '氣體偵測：O₂ ' +
      r.o2 +
      '%、LEL ' +
      r.lel +
      '%、CO ' +
      r.co +
      ' ppm、H₂S ' +
      r.h2s +
      ' ppm、HCN ' +
      r.hcn +
      ' ppm' +
      (r.lel >= 10
        ? '。可燃氣體超標，禁止開口與任何火源！'
        : bad.length
          ? '。' + bad.join('、') + '超標，全程著空氣呼吸器。'
          : '，各項正常。') +
      tacCbMeas(B, q, x),
  );
  tacEvt(
    inc,
    B,
    r.lel >= 10 ? 'danger' : bad.length ? 'warn' : 'milestone',
    tacNm(B, x.f, x.c) + '氣體偵測' + (bad.length ? '：' + bad.join('、') + '超標' : '正常'),
    r.lel >= 25,
  );
}
// 養護機構值班人員：每隔一段時間把起火層濃煙中的一名住民推床移到同層遠離火點、還沒有煙的房間（水平避難）；人員有限、濃煙太重就無法進行
function tacStaff(inc, B, dt) {
  const S2 = B.staff;
  if (!S2 || S2.n <= 0) return;
  S2.t -= dt;
  if (S2.t > 0) return;
  S2.t = 45 / S2.n;
  const src = B.cells
    .filter((x) => x.ty === 'room' && x.vic > 0 && x.s > 0.15 && x.s < 0.75 && x.h < 0.45)
    .sort((a, b) => b.s - a.s)[0];
  if (!src) return;
  const dst = B.cells
    .filter(
      (x) =>
        x.f === src.f &&
        x.ty === 'room' &&
        x.c !== src.c &&
        x.s < 0.08 &&
        x.h < 0.02 &&
        tacPath(B, src.f, src.c, x.f, x.c).length,
    )
    .sort((a, b) => tacGd(B, b.c, B.oc) - tacGd(B, a.c, B.oc))[0];
  if (!dst) {
    S2.n--;
    radio(inc, '受理', '機構人員回報同層已無安全區域，人員撤離。');
    return;
  }
  src.vic--;
  dst.vic++;
  if (src.bedv > 0) {
    src.bedv--;
    dst.bedv = (dst.bedv || 0) + 1;
  }
  dst.vh = Math.max(dst.vh, src.vh);
  dst.rep = 1;
  radio(
    inc,
    '受理',
    '機構護理人員將一名住民由' + tacNm(B, src.f, src.c) + '水平避難至' + tacNm(B, dst.f, dst.c) + '。',
  );
  if (src.s > 0.5 && rng() < 0.3) {
    S2.n--;
    radio(inc, '受理', '一名機構人員吸入濃煙不適，退出避難作業。');
  }
}
// ===== 交給轄區分隊善後 =====
// 主要目標達成後（B.hOK），留轄區（離現場最近的分隊）一輛幫浦車做殘火處理，其餘車輛返隊；照常結案與計分，畫面回到指揮中心
function tacHandoff(inc, B) {
  if (!B.hOK || B.done) return;
  const on = S.units.filter((u) => u.inc === inc.id),
    wk = on.filter((u) => u.st === 'work');
  const dist = (u) => {
    const s = SPOT[u.si];
    return s ? Math.hypot(s.p[0] - inc.x, s.p[1] - inc.y) : 1e9;
  };
  const pumps = wk.filter((u) => CODE[u.code].cap && u.code !== '61' && !u.ma).sort((a, b) => dist(a) - dist(b));
  const keep = pumps[0] || wk[0] || on[0]; // 還在路上的車也一併返隊
  for (const u of on) {
    if (u === keep || (u.load || 0) > 0) continue;
    unitLeave(inc, u, { keep: 1 });
  }
  reindex();
  for (const x of B.cells) {
    x.emb = 0;
    x.pre = 0;
    if (x.h < 0.1) {
      x.h = 0;
      x.ovh = 1;
    }
  } // 餘燼與殘餘熱由轄區分隊處理
  B.handed = keep ? keep.cs : '轄區分隊';
  inc.handed = 1;
  inc.req = null;
  B.doneT = 3;
  radio(inc, '指揮官', '火勢撲滅、人員都已處置，現場交由' + B.handed + '殘火處理善後，其餘車輛返隊。');
  tacEvt(inc, B, 'milestone', '交由 ' + B.handed + ' 善後');
  tacClose('現場交由' + B.handed + '善後，回到指揮中心');
}
