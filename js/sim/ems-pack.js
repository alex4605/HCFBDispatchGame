// 傷患的搬運包裝：創傷有脊椎或骨盆疑慮的上長背板（車上改裝抽吸式固定擔架就用那個），由狹窄或陡峭處救出來的包在 SKED 捲式擔架裡
// 由編號換算，不用亂數，不影響搬運時間與處置結果；畫法見 tac-draw-pack.js
'use strict';

/** 救出來時會包 SKED 的案類與機率：局限空間、豎井、山域、高處 @type {Record<string, number>} */
const EMS_PACK_SKED = { confined: 0.95, sewer: 0.95, sinkhole: 0.85, mrescue: 0.9, height: 0.8, fall: 0.6, drainfall: 0.6, hypothermia: 0.6, fishing: 0.5, mci: 0.2 }; // prettier-ignore
/** 沒有病情診斷時，看受傷機轉就先上長背板的案類 */
const EMS_PACK_BOARD = new Set(['rtc', 'hiway', 'train', 'derail', 'collapse', 'crane', 'fall', 'polrtc', 'majortrauma', 'transit', 'moto', 'scaffold', 'mci']); // prettier-ignore
/** 有診斷時，這些傷勢才上長背板；單純擦挫傷、四肢扭傷不用 */
const EMS_PACK_DX = /多重創傷|骨盆|硬腦膜|頸椎|脊髓|壓砸|股骨|髖部/;

/** 這位傷患用什麼包裝：''、board 長背板、vac 抽吸式固定擔架、sked 捲式擔架 @param {any} inc @param {number} seed @param {any} [v] 車輛改造彙整（vstats 或 vcfg） @returns {string} */
function emsPack(inc, seed, v) {
  if (!inc || !KIND[inc.k]) return '';
  const h = hsh((seed | 0) + 1, 431);
  if (h < (EMS_PACK_SKED[inc.k] || 0)) return 'sked';
  const dx = inc.pm && inc.pm.cc !== undefined && inc.rev ? emsShownDx(inc).imp : '',
    need = dx ? EMS_PACK_DX.test(dx) : EMS_PACK_BOARD.has(inc.k) && h < 0.85;
  return need ? (v && v.spineVac ? 'vac' : 'board') : '';
}
