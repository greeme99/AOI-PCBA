import type { DefectType } from '../types/aoi';

export type ReworkMethod = 'HOT_AIR_REFLOW' | 'MICRO_SOLDERING_IRON' | 'SOLDER_WICK_EXTRACT' | 'REPLACE_COMPONENT';

export const METHOD_LABEL: Record<ReworkMethod, string> = {
  MICRO_SOLDERING_IRON: '인두 보정',
  HOT_AIR_REFLOW: '열풍 리플로우',
  SOLDER_WICK_EXTRACT: '솔더 윅 제거',
  REPLACE_COMPONENT: '부품 교체',
};

/** 결함 유형별로 고칠 수 있는 수리 방법(IPC-7711/7721 절차 기준의 데모 규칙) */
export const METHOD_FIT: Partial<Record<DefectType, ReworkMethod[]>> = {
  SOLDER_BRIDGE: ['MICRO_SOLDERING_IRON', 'SOLDER_WICK_EXTRACT'],
  EXCESS_SOLDER: ['SOLDER_WICK_EXTRACT', 'MICRO_SOLDERING_IRON'],
  TOMBSTONE: ['HOT_AIR_REFLOW', 'MICRO_SOLDERING_IRON'],
  MISALIGNED: ['HOT_AIR_REFLOW', 'MICRO_SOLDERING_IRON'],
  POLARITY_REVERSED: ['REPLACE_COMPONENT'],
  MISSING_COMPONENT: ['REPLACE_COMPONENT'],
  INSUFFICIENT_SOLDER: ['MICRO_SOLDERING_IRON'],
  LIFTED_LEAD: ['MICRO_SOLDERING_IRON'],
  SOLDER_BALL: ['MICRO_SOLDERING_IRON', 'SOLDER_WICK_EXTRACT'],
};

/** 열풍을 쓰는 방법은 작은 칩·패드 과열을 막기 위해 260°C까지만 */
const HOT_AIR_MAX_C = 260;
const MAX_HEAT_SEC = 90;

export interface ReworkInput {
  defectType: DefectType;
  method: ReworkMethod;
  tempC: number;
  alloy: string;
  heatedSec: number;
}

/**
 * 재검사 판정(예전엔 무엇을 하든 1.8초 뒤 PASS).
 * 수리 방법이 결함에 맞는지, 온도가 솔더 합금에 맞는지, 가열 시간이 충분하고 지나치지 않은지 본다.
 */
export function reworkCheck(i: ReworkInput): { pass: boolean; reasons: string[] } {
  const reasons: string[] = [];
  const fit = METHOD_FIT[i.defectType];
  if (fit && !fit.includes(i.method)) {
    reasons.push(`선택한 방법(${METHOD_LABEL[i.method]})으로는 이 결함을 고칠 수 없습니다. 필요한 방법: ${fit.map((m) => METHOD_LABEL[m]).join(' 또는 ')}.`);
  }
  const leadFree = !/pb/i.test(i.alloy);
  if (leadFree && i.tempC < 245) reasons.push(`무연 솔더(${i.alloy.split(' ')[0]})는 245°C 이상이어야 합니다. ${i.tempC}°C에서는 냉납이 남습니다.`);
  const hotAir = i.method === 'HOT_AIR_REFLOW' || i.method === 'REPLACE_COMPONENT';
  if (hotAir && i.tempC > HOT_AIR_MAX_C) reasons.push(`열풍은 ${HOT_AIR_MAX_C}°C까지만 씁니다. ${i.tempC}°C는 부품·패드 손상 위험이 있습니다.`);
  const minSec = hotAir ? 25 : 5;
  if (i.heatedSec < minSec) reasons.push(`가열 시간이 ${i.heatedSec}초로 짧습니다. ${hotAir ? '피크 구간까지 ' : ''}최소 ${minSec}초가 필요합니다.`);
  if (i.heatedSec > MAX_HEAT_SEC) reasons.push(`가열 시간이 ${i.heatedSec}초로 ${MAX_HEAT_SEC}초를 넘었습니다. 패드 들뜸 위험이 있습니다.`);
  return { pass: reasons.length === 0, reasons };
}
