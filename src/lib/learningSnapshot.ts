/**
 * 학습 DB를 브라우저에 저장해 두었다가, 서버가 다시 시작돼 처음 상태로 돌아가면 되살린다.
 * (무료 서버는 절전 해제·재배포 때 메모리가 비워진다. 별도 DB 없이 비용 0으로 기록을 지킨다.)
 */
export const LEARNING_SNAPSHOT_KEY = 'aoi-pcba-learning-db';
export const MAX_RESTORE_RECORDS = 500;

export const DISPOSITIONS = ['CONFIRMED_DEFECT', 'FALSE_CALL', 'REWORK_SENT', 'REWORK_COMPLETED', 'SCRAPPED'] as const;
export const DEFECT_TYPES = [
  'SOLDER_BRIDGE', 'MISSING_COMPONENT', 'TOMBSTONE', 'POLARITY_REVERSED', 'MISALIGNED', 'INSUFFICIENT_SOLDER',
  'EXCESS_SOLDER', 'LIFTED_LEAD', 'OCV_ERROR', 'SOLDER_BALL', 'FOREIGN_OBJECT',
] as const;
const SEVERITIES = ['CRITICAL', 'MAJOR', 'MINOR'];
const TRAINING = ['RECORDED', 'QUEUED_FOR_TRAIN', 'TRAINED_OPTIMIZED'];
const METRIC_KEYS = ['solderHeightUm', 'wettingAngleDeg', 'leadCoplanarityUm', 'solderVolumePct', 'offsetX', 'offsetY', 'rotation'];

export interface SnapshotMetrics {
  currentModelVersion: string;
  detectionRate: number;
  falseCallRate: number;
  escapeRatePpm: number;
}

export interface LearningSnapshot {
  savedAt: string;
  records: Record<string, unknown>[];
  metrics: SnapshotMetrics;
}

type Result = { ok: true; records: Record<string, unknown>[]; metrics: SnapshotMetrics } | { ok: false; error: string };

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown, max: number) => (typeof v === 'string' && v.length <= max ? v : null);
const num = (v: unknown, min: number, max: number) => (typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? v : null);

/** 되살릴 기록을 검사하고 허용된 필드만 남긴다. 하나라도 어긋나면 전체를 받지 않는다. */
export function sanitizeRestore(input: unknown): Result {
  if (!isObj(input) || !Array.isArray(input.records) || !isObj(input.metrics)) return { ok: false, error: '형식이 맞지 않습니다.' };
  if (input.records.length === 0 || input.records.length > MAX_RESTORE_RECORDS) return { ok: false, error: `기록 수는 1~${MAX_RESTORE_RECORDS}건이어야 합니다.` };

  const m = input.metrics;
  const version = str(m.currentModelVersion, 40);
  const detectionRate = num(m.detectionRate, 90, 100);
  const falseCallRate = num(m.falseCallRate, 0, 10);
  const escapeRatePpm = num(m.escapeRatePpm, 0, 1000);
  if (!version || !/^AOI-Vision-Core-v\d+\.\d+\.\d+$/.test(version) || detectionRate === null || falseCallRate === null || escapeRatePpm === null) {
    return { ok: false, error: '모델 지표가 맞지 않습니다.' };
  }

  const ids = new Set<string>();
  const records: Record<string, unknown>[] = [];
  for (const r of input.records) {
    if (!isObj(r)) return { ok: false, error: '기록 형식이 맞지 않습니다.' };
    const id = str(r.id, 64);
    if (!id || !/^TRN-[\w-]+$/.test(id) || ids.has(id)) return { ok: false, error: '기록 ID가 맞지 않습니다.' };
    ids.add(id);
    if (!(DISPOSITIONS as readonly string[]).includes(r.disposition as string)) return { ok: false, error: `허용되지 않은 판정 값: ${String(r.disposition)}` };
    if (!(DEFECT_TYPES as readonly string[]).includes(r.defectType as string)) return { ok: false, error: `허용되지 않은 결함 유형: ${String(r.defectType)}` };
    if (!SEVERITIES.includes(r.severity as string) || !TRAINING.includes(r.trainingStatus as string)) return { ok: false, error: '심각도·학습 상태가 맞지 않습니다.' };
    const before = num(r.aiConfidenceBefore, 0, 1);
    const after = num(r.aiConfidenceAfter, 0, 1);
    const f = isObj(r.features) ? r.features : null;
    const fields = [str(r.timestamp, 40), str(r.boardModel, 64), str(r.componentRefDes, 32), str(r.packageType, 32), str(r.operatorId, 32), str(r.opticalLighting, 64)];
    if (before === null || after === null || !f || fields.some((x) => x === null)) return { ok: false, error: '기록 값이 맞지 않습니다.' };
    const features = {
      glareIndex: num(f.glareIndex, 0, 1),
      edgeContrast: num(f.edgeContrast, 0, 1),
      symmetryScore: num(f.symmetryScore, 0, 1),
      rgbHueDominance: str(f.rgbHueDominance, 64),
    };
    if (Object.values(features).some((x) => x === null)) return { ok: false, error: '광학 특징 값이 맞지 않습니다.' };
    const measuredMetrics: Record<string, number> = {};
    if (isObj(r.measuredMetrics)) {
      for (const k of METRIC_KEYS) {
        const v = num(r.measuredMetrics[k], -10000, 10000);
        if (v !== null) measuredMetrics[k] = v;
      }
    }
    const notes = r.operatorNotes === undefined ? undefined : str(r.operatorNotes, 500);
    const batch = r.trainingBatchId === undefined ? undefined : str(r.trainingBatchId, 40);
    if (notes === null || batch === null) return { ok: false, error: '메모·배치 값이 맞지 않습니다.' };
    records.push({
      id,
      timestamp: fields[0],
      boardModel: fields[1],
      componentRefDes: fields[2],
      packageType: fields[3],
      defectType: r.defectType,
      severity: r.severity,
      disposition: r.disposition,
      operatorId: fields[4],
      operatorNotes: notes,
      opticalLighting: fields[5],
      measuredMetrics,
      features,
      aiConfidenceBefore: before,
      aiConfidenceAfter: after,
      trainingStatus: r.trainingStatus,
      ...(batch ? { trainingBatchId: batch } : {}),
    });
  }
  return { ok: true, records, metrics: { currentModelVersion: version, detectionRate, falseCallRate, escapeRatePpm } };
}

/**
 * 서버 상태와 브라우저 저장본을 비교해 할 일을 정한다.
 * - 서버가 처음 상태(재시작 직후)이고 저장본에 기록이 더 많으면 restore
 * - 그 밖에는 서버 쪽이 최신이므로 save(브라우저 저장본을 갱신)
 */
export function decideSync(server: { isInitial: boolean; totalRecords: number }, local: LearningSnapshot | null): 'restore' | 'save' {
  if (server.isInitial && local && local.records.length > server.totalRecords) return 'restore';
  return 'save';
}
