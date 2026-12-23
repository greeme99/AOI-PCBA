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
export function specLabel(
  d: Pick<InspectionDefect, 'type' | 'standardLimit'>,
  recipe?: { algorithms: { tombstoneMaxAngleDeg: number } },
): string {
  if (d.type === 'TOMBSTONE' && recipe) return `Max Lift Angle: ${recipe.algorithms.tombstoneMaxAngleDeg.toFixed(1)} deg (레시피)`;
  return d.standardLimit || '-';
}
