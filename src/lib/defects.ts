import type { InspectionDefect, ReviewStatus } from '../types/aoi';

/** 결함 유형에 맞는 실측값 표시. (예전에는 모든 결함에 솔더 높이를 보여 줌) */
export function measuredLabel(d: Pick<InspectionDefect, 'type' | 'measuredOffset' | 'measuredSolderHeight'>): string {
  const o = d.measuredOffset;
  switch (d.type) {
    case 'MISSING_COMPONENT':
      return '부품 없음';
    case 'POLARITY_REVERSED':
      return o ? `회전 ${o.theta}°` : '-';
    case 'TOMBSTONE':
      return o ? `들림 각 ${o.theta}°` : '-';
    case 'MISALIGNED':
      return o ? `X ${o.x} / Y ${o.y} mm` : '-';
    case 'SOLDER_BALL':
      return d.measuredSolderHeight != null ? `솔더볼 지름 ${d.measuredSolderHeight} µm` : '-';
    case 'LIFTED_LEAD':
      return d.measuredSolderHeight != null ? `리드 들림 ${d.measuredSolderHeight} µm` : '-';
    default:
      return d.measuredSolderHeight != null ? `${d.measuredSolderHeight} µm` : o ? `θ ${o.theta}°` : '-';
  }
}

/** 학습 DB에 보낼 실측값. 없는 값은 보내지 않는다(기본값으로 채우지 않음). */
export function learningMetrics(d: Pick<InspectionDefect, 'measuredOffset' | 'measuredSolderHeight'>) {
  return {
    solderHeightUm: d.measuredSolderHeight,
    offsetX: d.measuredOffset?.x,
    offsetY: d.measuredOffset?.y,
    rotation: d.measuredOffset?.theta,
  };
}

/** 판정 상태 표시 문구 (상태 코드는 영문 유지, 뜻은 한국어) */
export const REVIEW_STATUS_LABEL: Record<ReviewStatus, string> = {
  PENDING: 'REVIEW PENDING · 미판정',
  CONFIRMED_DEFECT: 'DEFECT REJECT · 실불량',
  FALSE_CALL: 'FALSE CALL · 가성불량',
  REWORK_SENT: 'REWORK ASSIGNED · 리워크 대기',
  REWORK_COMPLETED: 'REWORK DONE · 수리 완료',
  SCRAPPED: 'SCRAPPED · 폐기',
};

/**
 * 결함 카드의 규격(IPC Standard) 표기. 툼스톤 허용 각도는 레시피 값을 기준으로 삼는다.
 * (예전에는 레시피 12°, 결함 카드 5°, 오토튠 3°로 화면마다 달랐다)
 */
/** 결함 카드 기준에 쓰는 레시피 값 */
export type RecipeLimits = { tombstoneMaxAngleDeg: number; solderHeightMinUm?: number; coplanarityMaxUm?: number };

export function specLabel(
  d: Pick<InspectionDefect, 'type' | 'standardLimit'>,
  recipe?: { algorithms: RecipeLimits },
): string {
  // 레시피로 판정하는 값은 레시피에서 읽는다(예전엔 솔더 최소 높이·동일평면도가 데모 데이터 글자 그대로라, 레시피를 바꿔도 카드 기준이 안 바뀜)
  const a = recipe?.algorithms;
  if (d.type === 'TOMBSTONE' && a) return `Max Lift Angle: ${a.tombstoneMaxAngleDeg.toFixed(1)} deg (레시피)`;
  if (d.type === 'INSUFFICIENT_SOLDER' && a?.solderHeightMinUm !== undefined) return `Min Solder Height: ${a.solderHeightMinUm}um (레시피), Max Voids: 15%`;
  if (d.type === 'LIFTED_LEAD' && a?.coplanarityMaxUm !== undefined) return `Max Coplanarity: ${a.coplanarityMaxUm}um (레시피)`;
  return d.standardLimit || '-';
}

/** 리워크 작업 메모 기본 문구. 결함 유형에 맞춘다(예전에는 모든 결함에 "솔더 브리지 제거"가 들어갔다). */
const REWORK_NOTE: Partial<Record<InspectionDefect['type'], string>> = {
  SOLDER_BRIDGE: '흡착 브레이드로 핀 사이 솔더 브리지를 제거하고 SAC305 와이어로 접합부를 다시 솔더링함.',
  TOMBSTONE: '들린 부품을 떼어 패드를 정리한 뒤 양쪽 패드를 같은 온도로 가열해 다시 실장함.',
  POLARITY_REVERSED: '부품을 떼어 손상 여부를 확인한 뒤 캐소드 방향을 맞춰 다시 실장함.',
  MISALIGNED: '부품을 가열해 패드 중심으로 다시 정렬하고 필렛을 보강함.',
  INSUFFICIENT_SOLDER: '솔더를 보충해 필렛 높이를 기준 이상으로 맞춤.',
  EXCESS_SOLDER: '흡착 브레이드로 과다 솔더를 걷어 내고 필렛 형상을 정리함.',
  LIFTED_LEAD: '들린 리드를 패드에 밀착시키고 다시 솔더링해 동일 평면을 맞춤.',
  SOLDER_BALL: '솔더볼을 제거하고 주변을 세척함.',
  MISSING_COMPONENT: '누락된 부품을 같은 사양으로 새로 실장함.',
};

export function defaultReworkNote(type: InspectionDefect['type']): string {
  return REWORK_NOTE[type] ?? '결함 부위를 IPC-7711/7721 절차에 따라 수리함.';
}
