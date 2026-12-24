// 결함 학습 DB 재학습 계산(데모). 서버(server.ts)와 테스트가 같은 함수를 쓴다.

export interface LearningMetrics {
  currentModelVersion: string;
  detectionRate: number;
  falseCallRate: number;
  escapeRatePpm: number;
  /** 직전 재학습에서 바뀐 양(화면의 ↑/↓ 표시) */
  lastDelta?: { detectionRate: number; falseCallRate: number; escapeRatePpm: number };
}

/** 'AOI-Vision-Core-v2.5.4' → 'AOI-Vision-Core-v2.5.5' (마지막 숫자만 올린다) */
export function bumpModelVersion(version: string): string {
  const m = version.match(/^(.*?)(\d+)$/);
  return m ? `${m[1]}${Number(m[2]) + 1}` : `${version}.1`;
}

/**
 * 새 샘플 수만큼 재학습한다. 새 샘플이 0건이면 지표와 버전을 그대로 둔다
 * (이전에는 누를 때마다 정확도·가성불량률·유출률이 계속 좋아지고 버전이 무작위로 바뀌었다).
 */
export function trainMetrics(metrics: LearningMetrics, newSamples: number): LearningMetrics {
  if (newSamples <= 0) return { ...metrics, lastDelta: { detectionRate: 0, falseCallRate: 0, escapeRatePpm: 0 } };
  const detectionRate = Math.min(99.95, Number((metrics.detectionRate + 0.08).toFixed(2)));
  const falseCallRate = Math.max(0.12, Number((metrics.falseCallRate - 0.05).toFixed(2)));
  const escapeRatePpm = Math.max(2, metrics.escapeRatePpm - 2);
  return {
    ...metrics,
    currentModelVersion: bumpModelVersion(metrics.currentModelVersion),
    detectionRate,
    falseCallRate,
    escapeRatePpm,
    lastDelta: {
      detectionRate: Number((detectionRate - metrics.detectionRate).toFixed(2)),
      falseCallRate: Number((falseCallRate - metrics.falseCallRate).toFixed(2)),
      escapeRatePpm: escapeRatePpm - metrics.escapeRatePpm,
    },
  };
}
