// 戰術畫面 HUD：小組標記、作業進度條、樓層側欄與懸停資訊卡
'use strict';
// 射流粒子：水為淡藍細水滴（快、直、尾端散成水霧）；泡沫為乳白團塊（較慢、較粗、氣泡成簇，落點堆積泡沫毯）
// ph 0→1 為飛行進度；foam 時呼叫端把 ph 放慢、拋物線壓低
function tacJetDot(g, x, y, rad, foam, k, ph) {
  if (!foam) {
    g.fillStyle = 'rgba(170,210,245,' + (0.6 - ph * 0.25).toFixed(2) + ')';
    g.beginPath();
    g.arc(x, y, rad, 0, TAU);
    g.fill();
    return;
  }
  g.fillStyle = 'rgba(250,250,240,' + (0.88 - ph * 0.2).toFixed(2) + ')';
  g.beginPath();
  for (let j = 0; j < 3; j++) {
    const an = k * 2.1 + j * 2.09,
      bx = x + Math.cos(an) * rad * 0.45,
      by = y + Math.sin(an) * rad * 0.45;
    g.moveTo(bx + rad * 0.62, by);
    g.arc(bx, by, rad * 0.62, 0, TAU);
  }
  g.fill();
  g.strokeStyle = 'rgba(203,213,225,.55)';
  g.lineWidth = 0.6;
  g.stroke();
}
// 泡沫毯：落點附近的白色泡沫堆（射泡沫時才畫）
function tacFoamPad(g, x, y, r, T, k) {
  g.fillStyle = 'rgba(248,250,244,.55)';
  g.beginPath();
  for (let j = 0; j < 6; j++) {
    const an = j * 1.05 + k,
      rr = r * (0.55 + 0.25 * Math.sin(T * 0.8 + j * 1.7 + k));
    g.moveTo(x + Math.cos(an) * r * 0.5 + rr, y + Math.sin(an) * r * 0.5);
    g.arc(x + Math.cos(an) * r * 0.5, y + Math.sin(an) * r * 0.5, rr, 0, TAU);
  }
  g.fill();
}
// 戰術畫布繪製單一作業進度條或阻塞標籤
/**
 * @param {any[][]} [lbl] 這一幀已畫的文字框；有給就避開重疊（重疊時只畫進度條、不寫字）
 * @param {boolean} [bare] 只畫進度條、不寫字
 */
function tacDrawTaskBar(g, x, y, pr, T, lbl, bare) {
  g.save();
  if (pr.wait) {
    const tx = (pr.hold ? '⏸ ' : '⏳ ') + pr.wait;
    g.font = '600 9px ' + FONT;
    const tw = g.measureText(tx).width + 8;
    g.fillStyle = pr.col === '#ef4444' ? 'rgba(127,29,29,.92)' : pr.hold ? 'rgba(30,58,138,.9)' : 'rgba(120,53,15,.92)';
    scRR(g, x - tw / 2, y - 1, tw, 13, 3);
    g.fill();
    g.strokeStyle = pr.col || '#f59e0b';
    g.lineWidth = 0.8;
    g.stroke();
    g.fillStyle = '#f8fafc';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(tx, x, y + 5.5);
    g.restore();
    return;
  }
  const bw = 36,
    bh = 5,
    bx = x - bw / 2,
    by = y;
  g.fillStyle = 'rgba(10,12,16,.84)';
  g.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
  if (pr.pulse) {
    const w2 = bw * 0.45,
      off = ((T * 28) % (bw + w2)) - w2;
    g.save();
    g.beginPath();
    g.rect(bx, by, bw, bh);
    g.clip();
    g.fillStyle = pr.col || '#34d399';
    g.fillRect(bx + off, by, w2, bh);
    g.restore();
  } else {
    g.fillStyle = pr.col || '#34d399';
    g.fillRect(bx, by, Math.max(2, bw * (pr.p || 0)), bh);
  }
  if (bare) {
    g.restore();
    return;
  }
  const lb = (pr.s || pr.l) + (pr.p !== undefined && !pr.pulse ? ' ' + Math.round(pr.p * 100) + '%' : '');
  g.font = '600 8.5px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'top';
  const lw = g.measureText(lb).width + 4;
  const box = [x - lw / 2, by + bh + 1, lw, 10];
  if (
    lbl &&
    lbl.some((r) => box[0] < r[0] + r[2] && box[0] + box[2] > r[0] && box[1] < r[1] + r[3] && box[1] + box[3] > r[1])
  ) {
    g.restore();
    return;
  }
  if (lbl) lbl.push(box);
  g.fillStyle = 'rgba(10,12,16,.76)';
  g.fillRect(box[0], box[1], lw, 10);
  g.fillStyle = pr.warn ? '#fca5a5' : 'rgba(241,245,249,.92)';
  g.fillText(lb, x, by + bh + 1.5);
  g.restore();
}
