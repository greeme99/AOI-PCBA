import type { SPCDataPoint } from '../types/aoi';

/** 고정 시드 난수(mulberry32). 데모 데이터가 열 때마다 바뀌지 않게 한다. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** SPC 데모 시계열 25점. 18번째 샘플에 솔더 높이·X 이동 이상, 12번째에 회전 이상을 심어 둔다. */
export function makeSpcSeries(seed = 20260818): SPCDataPoint[] {
  const rnd = seededRandom(seed);
  return Array.from({ length: 25 }, (_, i) => {
    const shiftX = 0.015 + Math.sin(i * 0.4) * 0.02 + (i === 18 ? 0.08 : (rnd() - 0.5) * 0.01);
    const shiftY = -0.01 + Math.cos(i * 0.3) * 0.015 + (rnd() - 0.5) * 0.01;
    const rot = 0.4 + (i === 12 ? 3.2 : Math.sin(i * 0.5) * 0.5);
    const height = 110 + (i === 18 ? 74 : (rnd() - 0.5) * 15);
    return {
      sampleIndex: i + 1,
      timestamp: `17:${String(10 + i).padStart(2, '0')}:00`,
      shiftX: Number(shiftX.toFixed(3)),
      shiftY: Number(shiftY.toFixed(3)),
      rotationTheta: Number(rot.toFixed(2)),
      solderVolume: Number((100 + (rnd() - 0.5) * 18).toFixed(1)),
      solderHeight: Number(height.toFixed(1)),
      ucl: 0.06,
      lcl: -0.06,
      mean: 0.0,
    };
  });
}

export type SpcParam = 'shiftX' | 'solderHeight' | 'rotationTheta';

/** 파라미터별 규격(LSL/USL). SPC 화면과 성적서가 같은 값을 쓴다. */
export const SPEC_LIMITS: Record<SpcParam, { lsl: number; usl: number; unit: string }> = {
  shiftX: { lsl: -0.08, usl: 0.08, unit: 'mm' },
  rotationTheta: { lsl: -4.0, usl: 4.0, unit: '°' },
  solderHeight: { lsl: 60, usl: 160, unit: 'µm' },
};

/** 전체 표준편차 기반 공정능력(Cp, Cpk). */
export function capability(values: number[], lsl: number, usl: number) {
  const n = values.length;
  const mean = values.reduce((a, v) => a + v, 0) / n;
  const sd = Math.sqrt(values.reduce((a, v) => a + (v - mean) ** 2, 0) / (n - 1));
  const cp = (usl - lsl) / (6 * sd);
  const cpk = Math.min((usl - mean) / (3 * sd), (mean - lsl) / (3 * sd));
  return { mean, sd, cp, cpk };
}

export function seriesCapability(series: SPCDataPoint[], param: SpcParam) {
  const { lsl, usl } = SPEC_LIMITS[param];
  return capability(series.map((p) => p[param] as number), lsl, usl);
}

/**
 * 관리도 중심선·관리한계.
 * - X-Shift: 목표 0 기준 고정 한계(±0.06 mm, 데모 시계열의 ucl/lcl 값).
 * - 솔더 높이·회전: 개별값-이동범위(I-MR) 관리도. CL = 평균, UCL/LCL = 평균 ± 2.66 × 평균 이동범위.
 * 예전에는 모든 항목에 X-Shift 한계(0, ±0.06)를 그려 솔더 높이 관리도의 중심선이 0으로 보였다.
 */
export function controlLimits(series: SPCDataPoint[], param: SpcParam): { cl: number; ucl: number; lcl: number } {
  if (param === 'shiftX') {
    const first = series[0];
    return { cl: first?.mean ?? 0, ucl: first?.ucl ?? 0.06, lcl: first?.lcl ?? -0.06 };
  }
  const v = series.map((p) => p[param] as number);
  const cl = v.reduce((a, x) => a + x, 0) / v.length;
  const mr = v.slice(1).map((x, i) => Math.abs(x - v[i]));
  const mrBar = mr.reduce((a, x) => a + x, 0) / mr.length;
  const r = (x: number) => Number(x.toFixed(param === 'rotationTheta' ? 2 : 1));
  return { cl: r(cl), ucl: r(cl + 2.66 * mrBar), lcl: r(cl - 2.66 * mrBar) };
}
