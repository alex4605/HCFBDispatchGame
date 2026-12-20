// 特殊日（颱風、豪雨、地震、停電、山火、演習）的背景車流調整曲線；平時回傳 null，正常日運算完全不變

export interface SdayTrafficProfile {
  demandMul: number;
  capMul: number;
  baseAdd: number;
  minFloor: number;
  maxJams: number;
  clearRate: number;
  hudLabel: string;
  hudColor: string;
}

/** 依目前啟用中之特殊日類型與規模回傳背景車流調整曲線（平時回傳 null，確保正常日運算完全不變） */
export function sdayTrafficProfile(sdayK: string | null, sdayLv: number): SdayTrafficProfile | null {
  if (!sdayK) return null;
  const sev = sdayLv >= 1;
  if (sdayK === 'typhoon') {
    // 颱風天：重大／強烈颱風多停班課避風雨、車流極為稀少；輕度颱風車流略減
    return sev
      ? {
          demandMul: 0.2,
          capMul: 0.82,
          baseAdd: 0,
          minFloor: 0.02,
          maxJams: 0,
          clearRate: 2.5,
          hudLabel: '強颱稀少',
          hudColor: '#38d39f',
        }
      : {
          demandMul: 0.62,
          capMul: 0.86,
          baseAdd: 0.03,
          minFloor: 0.04,
          maxJams: 1,
          clearRate: 1.5,
          hudLabel: '颱風減量',
          hudColor: '#60a8ff',
        };
  }
  if (sdayK === 'resilience') {
    // 城鎮韌性防空演習：街道管制淨空、車流大幅稀少
    return {
      demandMul: sev ? 0.22 : 0.36,
      capMul: 1.0,
      baseAdd: 0,
      minFloor: 0.02,
      maxJams: 0,
      clearRate: 3.0,
      hudLabel: sev ? '演習淨空' : '演習管制',
      hudColor: '#60a8ff',
    };
  }
  if (sdayK === 'rain') {
    // 超大豪雨民眾減少外出但低窪積水降速；一般大雨通勤壅塞緩行
    return sev
      ? {
          demandMul: 0.64,
          capMul: 0.78,
          baseAdd: 0.06,
          minFloor: 0.04,
          maxJams: 2,
          clearRate: 1.2,
          hudLabel: '豪雨減量',
          hudColor: '#f2b138',
        }
      : {
          demandMul: 1.08,
          capMul: 0.84,
          baseAdd: 0.08,
          minFloor: 0.05,
          maxJams: 3,
          clearRate: 1.0,
          hudLabel: '雨天緩行',
          hudColor: '#f2b138',
        };
  }
  if (sdayK === 'quake') {
    // 強震後多數市民離路避災，但橋梁／匝道與災點周邊仍易壅塞
    return sev
      ? {
          demandMul: 0.5,
          capMul: 0.76,
          baseAdd: 0.04,
          minFloor: 0.03,
          maxJams: 3,
          clearRate: 1.3,
          hudLabel: '震後避災',
          hudColor: '#f2b138',
        }
      : {
          demandMul: 0.84,
          capMul: 0.84,
          baseAdd: 0.08,
          minFloor: 0.05,
          maxJams: 3,
          clearRate: 1.0,
          hudLabel: '震後警戒',
          hudColor: '#f2b138',
        };
  }
  if (sdayK === 'outage') {
    return {
      demandMul: sev ? 1.05 : 1.0,
      capMul: sev ? 0.88 : 0.94,
      baseAdd: sev ? 0.18 : 0.14,
      minFloor: 0.05,
      maxJams: 4,
      clearRate: 1.0,
      hudLabel: '號誌停電',
      hudColor: '#f05a54',
    };
  }
  if (sdayK === 'wildfire') {
    return {
      demandMul: sev ? 0.86 : 0.94,
      capMul: sev ? 0.96 : 1.0,
      baseAdd: sev ? 0.02 : 0,
      minFloor: 0.04,
      maxJams: 2,
      clearRate: 1.0,
      hudLabel: sev ? '山火警戒' : '',
      hudColor: sev ? '#f2b138' : '',
    };
  }
  return null;
}
