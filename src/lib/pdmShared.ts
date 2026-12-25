// 설비 상태·정비 이력 공유(서버와 브라우저가 같은 규칙을 쓴다).
// 서버가 정비 작업을 받아 같은 순수 함수로 적용하므로, 여러 PC가 동시에 정비해도 기록이 서로 덮어쓰이지 않는다.
import type { NozzleHealthStatus, PdMAlertItem, ReflowZoneTelemetry, SqueegeeHealthStatus } from '../types/aoi';
import { INITIAL_NOZZLES, INITIAL_PDM_ALERTS, INITIAL_REFLOW_ZONES, INITIAL_SQUEEGEE } from '../mock/autotunePdmData.ts';
import {
  calibrateSqueegee,
  cleanNozzle,
  nowStamp,
  nozzleSummary,
  replaceNozzle,
  serviceZone,
  squeegeeSummary,
  type ZoneMeasurement,
  zoneSummary,
  type MaintenanceLogEntry,
} from './pdm.ts';

export interface PdMSnapshot {
  nozzles: NozzleHealthStatus[];
  zones: ReflowZoneTelemetry[];
  squeegee: SqueegeeHealthStatus;
  alerts: PdMAlertItem[];
  log: MaintenanceLogEntry[];
}

/** 서버가 들고 있는 공유 상태. rev는 바뀔 때마다 1씩 오른다(0이면 서버가 막 시작된 처음 상태). */
export interface SharedPdM extends PdMSnapshot {
  rev: number;
  updatedAt: string | null;
}

export type PdMAction =
  | { type: 'clean'; nozzleId: number; at?: string }
  | { type: 'replace'; nozzleId: number; at?: string }
  | { type: 'serviceZone'; zoneIndex: number; measured?: ZoneMeasurement; at?: string }
  | { type: 'calibrate'; at?: string }
  | { type: 'dispatch'; alertId: string }
  | { type: 'reset' };

/** 정비 이력은 최근 200건까지만 둔다 */
export const LOG_LIMIT = 200;

export const initialPdM = (): PdMSnapshot => ({
  nozzles: INITIAL_NOZZLES,
  zones: INITIAL_REFLOW_ZONES,
  squeegee: INITIAL_SQUEEGEE,
  alerts: INITIAL_PDM_ALERTS,
  log: [],
});

const STAMP = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/;

const logEntry = (at: string, target: string, action: string, before: string, after: string): MaintenanceLogEntry => ({
  id: `MNT-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
  at,
  target,
  action,
  before,
  after,
});

/**
 * 정비 작업 하나를 적용한다. 바뀐 것이 없으면(없는 노즐 번호 등) changed=false.
 * at은 작업한 사람의 현지 시각('YYYY-MM-DD HH:mm'). 없으면 이 함수를 부른 쪽 시각을 쓴다.
 */
export function applyPdMAction(s: PdMSnapshot, a: PdMAction): { state: PdMSnapshot; changed: boolean } {
  const at = 'at' in a && a.at && STAMP.test(a.at) ? a.at : nowStamp();
  const withLog = (patch: Partial<PdMSnapshot>, e: MaintenanceLogEntry): PdMSnapshot => ({
    ...s,
    ...patch,
    log: [e, ...s.log].slice(0, LOG_LIMIT),
  });
  switch (a.type) {
    case 'clean':
    case 'replace': {
      const n = s.nozzles.find((x) => x.nozzleId === a.nozzleId);
      if (!n) return { state: s, changed: false };
      const next = a.type === 'clean' ? cleanNozzle(n, at.slice(0, 10)) : replaceNozzle(n, at.slice(0, 10));
      const label = a.type === 'clean' ? '초음파 세척' : '신품 교체';
      return {
        state: withLog(
          { nozzles: s.nozzles.map((x) => (x.nozzleId === n.nozzleId ? next : x)) },
          logEntry(at, `노즐 #${n.nozzleId} (${n.headSlot})`, label, nozzleSummary(n), nozzleSummary(next)),
        ),
        changed: true,
      };
    }
    case 'serviceZone': {
      const z = s.zones.find((x) => x.zoneIndex === a.zoneIndex);
      if (!z) return { state: s, changed: false };
      const next = serviceZone(z, a.measured);
      // 다시 잰 값이 아직 기준 밖이면 경보는 열린 채로 두고, 재점검이 필요하다고 남긴다
      const label = next.status === 'OPTIMAL' ? '히터·팬 점검 완료' : '점검 기록 · 재점검 필요';
      return {
        state: withLog(
          { zones: s.zones.map((x) => (x.zoneIndex === z.zoneIndex ? next : x)) },
          logEntry(at, `리플로우 Zone ${z.zoneIndex} (${z.zoneType})`, label, zoneSummary(z), zoneSummary(next)),
        ),
        changed: true,
      };
    }
    case 'calibrate': {
      const q = s.squeegee;
      const next = calibrateSqueegee(q);
      return {
        state: withLog({ squeegee: next }, logEntry(at, `스퀴지 ${q.bladeId}`, '좌우 압력 교정', squeegeeSummary(q), squeegeeSummary(next))),
        changed: true,
      };
    }
    case 'dispatch': {
      if (!s.alerts.some((x) => x.id === a.alertId && !x.autoWorkOrderCreated)) return { state: s, changed: false };
      return { state: { ...s, alerts: s.alerts.map((x) => (x.id === a.alertId ? { ...x, autoWorkOrderCreated: true } : x)) }, changed: true };
    }
    case 'reset':
      return { state: initialPdM(), changed: true };
  }
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isInt = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v);

/** 서버로 들어온 정비 작업 검사 */
export function sanitizePdMAction(body: unknown): PdMAction | { error: string } {
  if (!isObj(body)) return { error: '작업 형식이 올바르지 않습니다.' };
  const at = typeof body.at === 'string' && STAMP.test(body.at) ? body.at : undefined;
  switch (body.type) {
    case 'clean':
    case 'replace':
      return isInt(body.nozzleId) ? { type: body.type, nozzleId: body.nozzleId, at } : { error: '노즐 번호가 없습니다.' };
    case 'serviceZone': {
      if (!isInt(body.zoneIndex)) return { error: 'Zone 번호가 없습니다.' };
      if (body.measured === undefined) return { type: 'serviceZone', zoneIndex: body.zoneIndex, at };
      const measured = sanitizeZoneMeasurement(body.measured);
      return 'error' in measured ? measured : { type: 'serviceZone', zoneIndex: body.zoneIndex, measured, at };
    }
    case 'calibrate':
      return { type: 'calibrate', at };
    case 'dispatch':
      return typeof body.alertId === 'string' && body.alertId.length <= 40 ? { type: 'dispatch', alertId: body.alertId } : { error: '경보 ID가 없습니다.' };
    case 'reset':
      return { type: 'reset' };
    default:
      return { error: '알 수 없는 정비 작업입니다.' };
  }
}

/** 오븐에서 다시 잰 값 검사: 숫자이고 실제로 나올 수 있는 범위여야 한다 */
export const ZONE_MEASURE_RANGE: Record<keyof ZoneMeasurement, [number, number]> = {
  actualTempC: [0, 400],
  vibrationMmPerSec: [0, 50],
  heaterCurrentAmps: [0, 100],
  fanRpm: [0, 10000],
};

export function sanitizeZoneMeasurement(v: unknown): ZoneMeasurement | { error: string } {
  if (!isObj(v)) return { error: '측정값 형식이 올바르지 않습니다.' };
  const out = {} as ZoneMeasurement;
  for (const [k, [lo, hi]] of Object.entries(ZONE_MEASURE_RANGE) as [keyof ZoneMeasurement, [number, number]][]) {
    const x = v[k];
    if (typeof x !== 'number' || !Number.isFinite(x) || x < lo || x > hi) return { error: `측정값 ${k}는 ${lo}~${hi} 사이 숫자여야 합니다.` };
    out[k] = x;
  }
  return out;
}

// 브라우저 저장본으로 되살릴 때 바꿀 수 있는 값만 받는다(이름·정격값 등은 데모 데이터 그대로).
const NOZZLE_FIELDS = ['currentVacuumKPa', 'pickupFailureCount24h', 'wearPercentage', 'remainingUsefulHours', 'lastCleanedDate'] as const;
const ZONE_FIELDS = ['actualTempC', 'tempDeltaC', 'heaterCurrentAmps', 'fanRpm', 'vibrationMmPerSec', 'degradationIndex'] as const;
const NOZZLE_STATUS: NozzleHealthStatus['status'][] = ['HEALTHY', 'WARNING', 'REPLACE_REQUIRED'];
const ZONE_STATUS: ReflowZoneTelemetry['status'][] = ['OPTIMAL', 'DEGRADED', 'OVERHEAT_ALERT'];
const SQUEEGEE_STATUS: SqueegeeHealthStatus['status'][] = ['NORMAL', 'CALIBRATION_NEEDED', 'REPLACE_REQUIRED'];

function pickFields<T extends object>(base: T, incoming: unknown, fields: readonly (keyof T)[]): T {
  if (!isObj(incoming)) return base;
  const out = { ...base };
  for (const f of fields) {
    const v = incoming[f as string];
    const cur = base[f];
    if (typeof cur === 'number' && typeof v === 'number' && Number.isFinite(v)) (out[f] as number) = v;
    if (typeof cur === 'string' && typeof v === 'string' && v.length <= 40) (out[f] as string) = v;
  }
  return out;
}

const pickStatus = <S extends string>(cur: S, v: unknown, allowed: S[]): S => (allowed.includes(v as S) ? (v as S) : cur);

const short = (v: unknown, max = 200) => (typeof v === 'string' ? v.slice(0, max) : '');

/** 서버 재시작 뒤 브라우저 저장본을 받을 때 검사. 모르는 설비나 필드는 버린다. */
export function sanitizePdMSnapshot(body: unknown): PdMSnapshot | { error: string } {
  if (!isObj(body) || !Array.isArray(body.nozzles) || !Array.isArray(body.zones) || !Array.isArray(body.alerts) || !Array.isArray(body.log)) {
    return { error: '설비 상태 형식이 올바르지 않습니다.' };
  }
  const init = initialPdM();
  const byKey = <T>(arr: unknown[], key: string) => new Map(arr.filter(isObj).map((x) => [x[key], x as T]));
  const nozzles = byKey<Record<string, unknown>>(body.nozzles, 'nozzleId');
  const zones = byKey<Record<string, unknown>>(body.zones, 'zoneIndex');
  const alerts = byKey<Record<string, unknown>>(body.alerts, 'id');
  const sq = isObj(body.squeegee) ? body.squeegee : {};
  return {
    nozzles: init.nozzles.map((n) => {
      const inc = nozzles.get(n.nozzleId);
      return { ...pickFields(n, inc, NOZZLE_FIELDS), status: pickStatus(n.status, inc?.status, NOZZLE_STATUS) };
    }),
    zones: init.zones.map((z) => {
      const inc = zones.get(z.zoneIndex);
      return { ...pickFields(z, inc, ZONE_FIELDS), status: pickStatus(z.status, inc?.status, ZONE_STATUS) };
    }),
    squeegee: {
      ...pickFields(init.squeegee, sq, ['leftRightPressureDeltaKg', 'currentPrintCycles', 'bladeEdgeWearMm'] as const),
      status: pickStatus(init.squeegee.status, sq.status, SQUEEGEE_STATUS),
    },
    alerts: init.alerts.map((a) => ({ ...a, autoWorkOrderCreated: alerts.get(a.id)?.autoWorkOrderCreated === true })),
    log: body.log
      .filter(isObj)
      .slice(0, LOG_LIMIT)
      .map((e) => ({
        id: short(e.id, 60),
        at: short(e.at, 20),
        target: short(e.target, 80),
        action: short(e.action, 40),
        before: short(e.before),
        after: short(e.after),
      })),
  };
}

/** 브라우저에 공유 전 기록이 있으면(서버가 비었을 때) 되살릴 가치가 있다 */
export const hasLocalWork = (s: PdMSnapshot & { rev?: number }) => (s.rev ?? 0) > 0 || s.log.length > 0;
