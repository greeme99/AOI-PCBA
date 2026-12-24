import type { AnomalyRegion } from '../types/aoi';

// 골든 마스터 차분으로 찾은 이상 영역(데모). 위치 설명은 그 보드에 실제로 있는 부품만 쓴다.
const ANOMALIES: Record<string, AnomalyRegion[]> = {
  'ECU-2026-AUTO': [
    {
      id: 'anom-1',
      x: 320,
      y: 190,
      width: 45,
      height: 38,
      anomalyScore: 84.5,
      category: 'FLUX_RESIDUE',
      severity: 'MAJOR',
      description: '리플로우 후 U1 근방 투명 플럭스 잔여물(Flux Splatter) 반사 이상 포착',
      pixelDifferencePct: 42.8,
      suggestedAction: '초음파 세척기 노즐 압력 15% 상향 및 플럭스 도포량 10% 감축',
    },
    {
      id: 'anom-2',
      x: 480,
      y: 110,
      width: 55,
      height: 25,
      anomalyScore: 68.2,
      category: 'PCB_SCRATCH',
      severity: 'CRITICAL',
      description: 'C12 패드 인근 솔더마스크 미세 스크래치 (동박 노출 위험 4.5µm)',
      pixelDifferencePct: 34.1,
      suggestedAction: '매거진 로더 핸들러 진공 픽업 핑거 표면 테프론 패드 교체',
    },
    {
      id: 'anom-3',
      x: 180,
      y: 280,
      width: 32,
      height: 32,
      anomalyScore: 52.0,
      category: 'SOLDER_SPLATTER',
      severity: 'MINOR',
      description: 'R13 저항 인근 직경 0.12mm 미세 솔더 비산 볼(Solder Ball Spatter)',
      pixelDifferencePct: 22.4,
      suggestedAction: '질소 리플로우 2차 프리히트 승온 속도 1.2℃/s로 완만 조정',
    },
    {
      id: 'anom-4',
      x: 520,
      y: 310,
      width: 40,
      height: 40,
      anomalyScore: 38.6,
      category: 'FOREIGN_OBJECT',
      severity: 'MINOR',
      description: '실크스크린 영역 무기질 섬유 보풀(FOD) 잔류',
      pixelDifferencePct: 18.9,
      suggestedAction: '크린룸 이오나이저 에어 블로우 노즐 청소',
    },
  ],
};

/** 보드 모델의 이상 영역. 데모 데이터가 없는 모델은 빈 목록(차분 이상 없음) */
export function anomaliesForBoard(model: string): AnomalyRegion[] {
  return ANOMALIES[model] ?? [];
}

/** 컷오프 이상인 이상 영역 */
export function anomaliesAbove(list: AnomalyRegion[], cutoff: number): AnomalyRegion[] {
  return list.filter((a) => a.anomalyScore >= cutoff);
}

/** 골든 일치율: 99.6에서 이상 점수 합의 4%를 뺀다(최저 88) */
export function goldenSimilarity(active: Pick<AnomalyRegion, 'anomalyScore'>[]): number {
  const penalty = active.reduce((sum, a) => sum + a.anomalyScore * 0.04, 0);
  return Math.max(88, Number((99.6 - penalty).toFixed(1)));
}
