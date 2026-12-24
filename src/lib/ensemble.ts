import type { EnsembleCalibrationState, GoldenSampleBoardRecord, MultiAngleLightingConfig } from '../types/aoi';

/** 1-Click 자동 보정이 맞추는 조명 권장값 */
export const CALIBRATED_LIGHTING: Omit<MultiAngleLightingConfig, 'hdrFusionMode' | 'polarizationFilter'> = {
  coaxialWeight: 85,
  highRedWeight: 90,
  midGreenWeight: 78,
  lowBlueWeight: 95,
  obliqueQuadWeight: 70,
  antiGlareSuppressionPct: 92,
};

const round = (v: number, d: number) => Number(v.toFixed(d));

/** 앙상블에 들어간 골든 보드만 */
export function activeSamples(samples: GoldenSampleBoardRecord[]): GoldenSampleBoardRecord[] {
  return samples.filter((s) => s.status === 'ACTIVE_IN_ENSEMBLE');
}

export function meanSnr(samples: GoldenSampleBoardRecord[]): number {
  const a = activeSamples(samples);
  return a.length ? a.reduce((n, s) => n + s.snrDb, 0) / a.length : 0;
}

/**
 * 자동 보정 결과를 계산한다(예전엔 골든 보드 수와 상관없이 고정값 92.1 / 48.5 / 99.94).
 * - 난반사 억제: 반사 억제 설정, 편광 필터, 골든 보드 수(최대 10장)
 * - 엣지 이득: 사광(oblique) 가중치, 평균 SNR, 골든 보드 수
 * - 포괄률: 골든 보드 수와 평균 SNR (보드가 늘수록 99.99%에 다가감)
 */
export function autoCalibrate(state: EnsembleCalibrationState): EnsembleCalibrationState {
  const n = Math.min(activeSamples(state.samples).length, 10);
  const snrGain = Math.max(0, meanSnr(state.samples) - 40);
  const light = { ...state.lightingConfig, ...CALIBRATED_LIGHTING };
  const glare = 60 + 0.3 * light.antiGlareSuppressionPct + (light.polarizationFilter ? 3 : 0) + 0.3 * n;
  const edge = 20 + 0.3 * light.obliqueQuadWeight + 0.5 * snrGain + 0.7 * n;
  // 골든 보드가 늘수록 99.99에 다가가되 바로 붙지 않게(보드 5장·SNR 48 dB → 99.94)
  const coverage = 99.99 - (0.3 / (n + 1)) * (8 / Math.max(1, snrGain));
  return {
    ...state,
    lightingConfig: light,
    glareArtifactReductionPct: round(Math.min(99.9, glare), 1),
    solderEdgeGradientGainPct: round(edge, 1),
    confidenceCoverage: round(coverage, 2),
  };
}

function hash(text: string): number {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) >>> 0;
  return h;
}

/** 지금 보드를 골든 보드로 등록한다. 같은 보드·순번이면 늘 같은 값(예전엔 난수). */
export function goldenSampleFromBoard(barcode: string, sampleNumber: number, capturedAt: string): GoldenSampleBoardRecord {
  const h = hash(`${barcode}-${sampleNumber}`);
  return {
    id: `GOLDEN-SMT-${String(sampleNumber).padStart(3, '0')}`,
    sampleNumber,
    capturedAt,
    snrDb: round(47 + (h % 30) / 10, 1),
    surfaceReflectanceVariance: round(0.03 + (h % 15) / 1000, 3),
    coaxialLuma: 180 + (h % 10),
    ringLuma: 210 + ((h >>> 4) % 10),
    status: 'ACTIVE_IN_ENSEMBLE',
  };
}
