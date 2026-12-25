// 설비 정비 계산(순수 함수). 3.4 PdM 화면, 헤더 알림 종, Closed-Loop, 교대 인계 요약이 같은 결과를 쓴다.
import type { NozzleHealthStatus, PdMAlertItem, ReflowZoneTelemetry, SqueegeeHealthStatus } from '../types/aoi';

export interface EquipmentState {
  nozzles: NozzleHealthStatus[];
  zones: ReflowZoneTelemetry[];
  squeegee: SqueegeeHealthStatus;
}

export interface MaintenanceLogEntry {
  id: string;
  at: string; // 'YYYY-MM-DD HH:mm'
  target: string;
  action: string;
  before: string;
  after: string;
}

const round1 = (v: number) => Math.round(v * 10) / 10;

/** 진공 압력을 정격 대비 %로 */
export const vacuumPct = (n: Pick<NozzleHealthStatus, 'currentVacuumKPa' | 'ratedVacuumKPa'>) =>
  (n.currentVacuumKPa / n.ratedVacuumKPa) * 100;

/**
 * 노즐 상태 판정: 마모 90% 이상이거나 진공 80% 미만이면 교체, 마모 70% 이상이거나 진공 88% 미만이면 주의.
 * 처음 데모 데이터(4·11번 주의, 7번 교체)도 이 규칙과 같다.
 */
export function nozzleStatusFor(wearPct: number, vacPct: number): NozzleHealthStatus['status'] {
  if (wearPct >= 90 || vacPct < 80) return 'REPLACE_REQUIRED';
  if (wearPct >= 70 || vacPct < 88) return 'WARNING';
  return 'HEALTHY';
}

const NOZZLE_LABEL: Record<NozzleHealthStatus['status'], string> = { HEALTHY: '양호', WARNING: '주의', REPLACE_REQUIRED: '교체 요망' };
export const nozzleStatusLabel = (s: NozzleHealthStatus['status']) => NOZZLE_LABEL[s];

/** 세척: 막힘만 풀린다. 진공은 마모만큼 덜 회복되고, 마모와 남은 수명은 그대로다. */
export function cleanNozzle(n: NozzleHealthStatus, today: string): NozzleHealthStatus {
  const currentVacuumKPa = round1(n.ratedVacuumKPa * (1 - n.wearPercentage * 0.001));
  const next = { ...n, currentVacuumKPa, pickupFailureCount24h: 0, lastCleanedDate: today };
  return { ...next, status: nozzleStatusFor(next.wearPercentage, vacuumPct(next)) };
}

/** 교체: 새 노즐이라 마모 0%, 진공 정격 가까이, 수명 1,000시간 */
export function replaceNozzle(n: NozzleHealthStatus, today: string): NozzleHealthStatus {
  return { ...n, currentVacuumKPa: -94.8, pickupFailureCount24h: 0, wearPercentage: 0, remainingUsefulHours: 1000, status: 'HEALTHY', lastCleanedDate: today };
}

/** 점검 뒤 다시 잰 값. 입력하지 않으면 데모 값(설정 -0.4°C, 진동 1.2 mm/s, 히터 29.0 A, 팬 2,880 rpm)을 쓴다. */
export interface ZoneMeasurement {
  actualTempC: number;
  vibrationMmPerSec: number;
  heaterCurrentAmps: number;
  fanRpm: number;
}

export const defaultZoneMeasurement = (z: Pick<ReflowZoneTelemetry, 'setpointTempC'>): ZoneMeasurement => ({
  actualTempC: round1(z.setpointTempC - 0.4),
  vibrationMmPerSec: 1.2,
  heaterCurrentAmps: 29.0,
  fanRpm: 2880,
});

/**
 * 오븐 Zone 상태 판정: 설정보다 5°C 이상 높으면 과열, 설정과 2°C 넘게 차이 나거나 팬 진동이 3 mm/s를 넘으면 열화.
 * 처음 데모 데이터(Zone 8만 -3.2°C·4.8 mm/s로 열화)도 이 규칙과 같다.
 */
export function zoneStatusFor(tempDeltaC: number, vibrationMmPerSec: number): ReflowZoneTelemetry['status'] {
  if (tempDeltaC >= 5) return 'OVERHEAT_ALERT';
  if (Math.abs(tempDeltaC) > 2 || vibrationMmPerSec > 3) return 'DEGRADED';
  return 'OPTIMAL';
}

/** 히터·팬 점검을 마친 뒤 다시 잰 값으로 바꾼다. 상태와 열화 지수는 잰 값으로 다시 판정한다. */
export function serviceZone(z: ReflowZoneTelemetry, m: ZoneMeasurement = defaultZoneMeasurement(z)): ReflowZoneTelemetry {
  const actualTempC = round1(m.actualTempC);
  const tempDeltaC = round1(actualTempC - z.setpointTempC);
  const vibrationMmPerSec = round1(m.vibrationMmPerSec);
  const degradationIndex = Math.min(100, Math.round(Math.abs(tempDeltaC) * 10 + vibrationMmPerSec * 12));
  return {
    ...z,
    actualTempC,
    tempDeltaC,
    heaterCurrentAmps: round1(m.heaterCurrentAmps),
    fanRpm: Math.round(m.fanRpm),
    vibrationMmPerSec,
    degradationIndex,
    status: zoneStatusFor(tempDeltaC, vibrationMmPerSec),
  };
}

/** 스퀴지 좌우 압력 교정. 인쇄 횟수(수명)는 그대로다. */
export function calibrateSqueegee(q: SqueegeeHealthStatus): SqueegeeHealthStatus {
  return { ...q, leftRightPressureDeltaKg: 0.05, status: 'NORMAL' };
}

/** 스퀴지 수명 경보 기준: 정격 인쇄 횟수의 85% */
export const SQUEEGEE_LIFE_ALERT = 0.85;

/** 경보가 아직 열려 있는가: 경보가 가리키는 설비가 아직 정상이 아니면 열린 것으로 본다. */
export function isAlertOpen(a: PdMAlertItem, eq: EquipmentState): boolean {
  if (a.nozzleId != null) {
    const n = eq.nozzles.find((x) => x.nozzleId === a.nozzleId);
    return !!n && n.status !== 'HEALTHY';
  }
  if (a.zoneIndex != null) {
    const z = eq.zones.find((x) => x.zoneIndex === a.zoneIndex);
    return !!z && z.status !== 'OPTIMAL';
  }
  if (a.equipmentType === 'SPI_SQUEEGEE') {
    return eq.squeegee.currentPrintCycles / eq.squeegee.maxRatedCycles >= SQUEEGEE_LIFE_ALERT;
  }
  return true;
}

export const openAlerts = (alerts: PdMAlertItem[], eq: EquipmentState) => alerts.filter((a) => isAlertOpen(a, eq));

export interface EquipmentHealth {
  normal: number;
  total: number;
  pct: string; // 소수 1자리
  label: '즉시 정비 필요' | '주의' | '정상 가동';
}

/** 설비 건전도: 노즐 12개·오븐 Zone 10개·스퀴지 1개 가운데 정상인 설비 비율 */
export function equipmentHealth(eq: EquipmentState, alerts: PdMAlertItem[]): EquipmentHealth {
  const units = [
    ...eq.nozzles.map((n) => n.status === 'HEALTHY'),
    ...eq.zones.map((z) => z.status === 'OPTIMAL'),
    eq.squeegee.status === 'NORMAL',
  ];
  const normal = units.filter(Boolean).length;
  const total = units.length;
  const open = openAlerts(alerts, eq);
  const urgent =
    eq.nozzles.some((n) => n.status === 'REPLACE_REQUIRED') ||
    eq.zones.some((z) => z.status === 'OVERHEAT_ALERT') ||
    eq.squeegee.status === 'REPLACE_REQUIRED' ||
    open.some((a) => a.severity === 'CRITICAL');
  const label = urgent ? '즉시 정비 필요' : normal < total ? '주의' : '정상 가동';
  return { normal, total, pct: ((normal / total) * 100).toFixed(1), label };
}

export function nowStamp(d = new Date()): string {
  const p = (v: number) => String(v).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

export const nozzleSummary = (n: NozzleHealthStatus) =>
  `진공 ${n.currentVacuumKPa} kPa(${vacuumPct(n).toFixed(1)}%), 마모 ${n.wearPercentage}%, ${nozzleStatusLabel(n.status)}`;
export const zoneSummary = (z: ReflowZoneTelemetry) =>
  `실제 ${z.actualTempC}°C(${z.tempDeltaC > 0 ? '+' : ''}${z.tempDeltaC}°C), 진동 ${z.vibrationMmPerSec} mm/s, ${z.status}`;
export const squeegeeSummary = (q: SqueegeeHealthStatus) =>
  `좌우 압력 차 ${q.leftRightPressureDeltaKg} kg, 인쇄 ${q.currentPrintCycles.toLocaleString('en-US')}회, ${q.status}`;
