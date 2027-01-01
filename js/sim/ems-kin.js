// 跟著救護車去醫院的人：同行親友（坐副駕駛座說明病史）與戒護的員警（坐後座）
// 由案件編號換算，同一件每次都一樣，不用亂數；只給車內畫面、醫院畫面與現場動畫用，不影響處置與分數
'use strict';

/**
 * 同行親友：r 稱謂（對病人而言）、fem 女性、old 長輩、back 陪在後座（孩子的家長）、call 就是打電話報案的人
 * @typedef {{ r: string, fem: number, old: number, back: number, call: number }} EmsKin
 */
/** 各種地點有人同行的機率 @type {Record<string, number>} */
const EMS_KIN_P = { home: 0.85, school: 0.9, work: 0.6, venue: 0.55, wild: 0.5, road: 0.3, care: 0.35, none: 0 };
/** 報案內容講到的關係 → 同行的人：[稱謂, 女性（-1 都可以）, 長輩]；有兩個時由案件編號挑 @type {ReadonlyArray<[RegExp, Array<[string, number, number]>]>} */
const EMS_KIN_SAID = [
  [/老師）|護理師）/, [['老師', 1, 0], ['老師', 0, 0]]],
  [/我太太|我老婆|產婦/, [['先生', 0, 0]]],
  [/我先生|我老公/, [['太太', 1, 0]]],
  [/我兒子|我女兒|寶寶|小孩|小朋友/, [['媽媽', 1, 0], ['爸爸', 0, 0]]],
  [/我爸|我媽|^媽媽|^爸爸/, [['兒子', 0, 0], ['女兒', 1, 0]]],
  [/^阿公|^阿嬤|^爺爺|^奶奶|^婆婆/, [['兒子', 0, 0], ['媳婦', 1, 0], ['孫女', 1, 0]]],
  [/我哥|我弟|我姊|我妹/, [['家人', 0, 0], ['家人', 1, 0]]],
  [/室友/, [['室友', -1, 0]]],
  [/同事/, [['同事', -1, 0]]],
  [/同學/, [['同學', -1, 0]]],
  [/朋友/, [['朋友', -1, 0]]],
]; // prettier-ignore
/** 沒講到關係時，依地點猜是誰 @type {Record<string, Array<[string, number, number]>>} */
const EMS_KIN_AT = {
  home: [['兒子', 0, 0], ['女兒', 1, 0], ['家人', 1, 1], ['家人', 0, 1]],
  school: [['老師', 1, 0], ['老師', 0, 0]],
  work: [['同事', -1, 0]],
  venue: [['朋友', -1, 0], ['家人', -1, 0]],
  wild: [['朋友', -1, 0]],
  road: [['朋友', -1, 0], ['家人', -1, 0]],
  care: [['家屬', 1, 0], ['家屬', 0, 0]],
}; // prettier-ignore
/** 報案內容看得出病人身邊沒有人 */
const EMS_KIN_ALONE = /本人來電|獨居|一個人在家|趕不過去|沒有人接|鄰居說|語音）/;

/** 案件地點屬於哪一類（EMS_KIN_P 的鍵） @param {any} inc */
function emsKinPlace(inc) {
  const d = KIND[inc.k];
  if (KIND_SET.kinNone.has(inc.k) || d.doa || d.fake || d.prank) return 'none';
  if (d.road || KIND_SET.sceneCrash.has(inc.k) || KIND_SET.kinRoad.has(inc.k)) return 'road';
  if (d.police) return 'none';
  if (KIND_SET.kinSchool.has(inc.k)) return 'school';
  if (KIND_SET.kinCare.has(inc.k) || KIND_SET.staffCall.has(inc.k)) return 'care';
  if (KIND_SET.kinWork.has(inc.k)) return 'work';
  if (KIND_SET.kinVenue.has(inc.k)) return 'venue';
  if (KIND_SET.outdoor.has(inc.k) || inc.z === 'forest' || inc.z === 'water') return 'wild';
  if (inc.z === 'airport' || inc.addrKind === 'lmk') return 'venue';
  return inc.z === 'port' ? 'work' : 'home';
}

/** 報案的兩句話（第一句的線索優先） @param {any} inc @returns {string[]} */
const emsKinSaid = (inc) => (inc.pm && Array.isArray(inc.pm.sc) ? inc.pm.sc.slice(0, 2).map(String) : []);

/** 陪同上車的親友；沒有人同行是 null @param {any} inc @returns {EmsKin | null} */
function emsKin(inc) {
  if (!inc || inc.train || !KIND[inc.k] || KIND[inc.k].cls !== '救護' || (inc.pm && (inc.pm.fake || inc.pm.dead)))
    return null;
  const at = emsKinPlace(inc),
    said = emsKinSaid(inc),
    txt = said.join(' '),
    M = inc.pm && MED[inc.pm.cc],
    // 病人是小孩時一定有家長陪；在學校由老師陪
    kid =
      at !== 'school' && inc.k !== 'birth' && (KIND_SET.childPatient.has(inc.k) || (!!M && /^p[A-Z]/.test(M.dx || '')));
  if (!EMS_KIN_P[at] || (!kid && EMS_KIN_ALONE.test(txt)) || (!kid && hsh(inc.id, 301) >= EMS_KIN_P[at])) return null;
  const hit = said.map((s) => EMS_KIN_SAID.find((x) => x[0].test(s))).find(Boolean),
    home = at === 'home' || at === 'venue' || at === 'wild' || at === 'road',
    // 學校與職場由老師、同事陪；說得出關係的以報案內容為準
    L = kid
      ? EMS_KIN_SAID[3][1]
      : inc.k === 'birth' || inc.k === 'gyn'
        ? EMS_KIN_SAID[1][1]
        : hit && (home || /老師|同事|同學/.test(hit[1][0][0]))
          ? hit[1]
          : EMS_KIN_AT[at],
    [r, fem, old] = L[Math.floor(hsh(inc.id, 302) * L.length)];
  return {
    r,
    fem: fem < 0 ? (hsh(inc.id, 303) < 0.5 ? 1 : 0) : fem,
    old,
    back: kid && !emsEscort(inc) ? 1 : 0,
    call: hit && L === hit[1] ? 1 : 0,
  };
}

/** 送醫時要不要員警同車戒護：精神急症與警方戒護的案件，而且警方已經到場 @param {any} inc */
const emsEscort = (inc) =>
  !!inc && !inc.train && !!KIND[inc.k] && !!KIND[inc.k].escort && (!!KIND[inc.k].police || inc.pol === POL_ST.here);

/** 記在車上病人身上的同行者，到院後畫面還要用；沒有的欄位不寫 @param {any} inc @returns {{ kin?: EmsKin, cop?: number }} */
function emsRiders(inc) {
  const kin = emsKin(inc);
  return { ...(kin && { kin }), ...(emsEscort(inc) && { cop: 1 }) };
}
