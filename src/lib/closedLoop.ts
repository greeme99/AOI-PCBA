import type { InspectionDefect, NozzleHealthStatus, PCBBoard, ReflowZoneTelemetry, SqueegeeHealthStatus } from '../types/aoi';

export type Machine = 'printer' | 'mounter' | 'reflow';

export interface PlanItem {
  machine: Machine;
  target: string;
  value: string;
  reason: string;
  /** offset: 설비로 보낼 보정값, maintenance: 보정 대신 정비가 먼저, manual: 설비 보정으로 못 고침 */
  kind: 'offset' | 'maintenance' | 'manual';
}

const fmt = (v: number, d = 3) => `${v > 0 ? '+' : ''}${v.toFixed(d)}`;

/**
 * 지금 보드의 미처리 결함과 설비 상태(3.4 PdM 데이터)로 설비 보정안을 만든다.
 * (예전엔 보드·결함과 상관없이 고정 문구였고, PdM에 뜬 노즐 #7·Zone 8 문제를 보지 않았다.)
 */
export function closedLoopPlan(
  board: Pick<PCBBoard, 'defects'>,
  nozzles: NozzleHealthStatus[],
  zones: ReflowZoneTelemetry[],
  squeegee: SqueegeeHealthStatus,
): PlanItem[] {
  const open = board.defects.filter((d) => !['FALSE_CALL', 'REWORK_COMPLETED'].includes(d.reviewStatus));
  const items: PlanItem[] = [];
  const has = (t: InspectionDefect['type']) => open.filter((d) => d.type === t);

  // 정비가 먼저인 설비: 보정값을 보내도 효과가 없다
  for (const n of nozzles.filter((n) => n.status === 'REPLACE_REQUIRED')) {
    const pct = (n.currentVacuumKPa / n.ratedVacuumKPa) * 100;
    items.push({ machine: 'mounter', target: `노즐 #${n.nozzleId} (${n.headSlot})`, value: `진공 ${pct.toFixed(1)}%, 남은 수명 ${n.remainingUsefulHours}h`, reason: '오프셋으로 고칠 수 없습니다. 노즐을 먼저 교체하세요.', kind: 'maintenance' });
  }
  for (const z of zones.filter((z) => z.status !== 'OPTIMAL')) {
    items.push({ machine: 'reflow', target: `Zone ${z.zoneIndex} (${z.zoneType})`, value: `설정 ${z.setpointTempC}°C · 실제 ${z.actualTempC}°C (${fmt(z.tempDeltaC, 1)}°C), 진동 ${z.vibrationMmPerSec} mm/s`, reason: '히터·팬 이상이라 설정값을 올려도 따라가지 못합니다. 점검이 먼저입니다.', kind: 'maintenance' });
  }
  if (squeegee.status !== 'NORMAL') {
    items.push({ machine: 'printer', target: `스퀴지 ${squeegee.bladeId}`, value: `좌우 압력 차 ${squeegee.leftRightPressureDeltaKg} kg`, reason: '스퀴지 교정 뒤에 인쇄 압력 보정을 보냅니다.', kind: 'maintenance' });
  }

  // 결함에서 나온 보정값
  for (const d of has('MISALIGNED')) {
    const o = d.measuredOffset;
    if (o) items.push({ machine: 'mounter', target: `${d.refDes} 실장 위치`, value: `X ${fmt(-o.x)} mm / Y ${fmt(-o.y)} mm`, reason: `측정된 틀어짐(X ${o.x}, Y ${o.y} mm)을 반대로 보정합니다.`, kind: 'offset' });
  }
  for (const d of has('SOLDER_BRIDGE')) {
    items.push({ machine: 'printer', target: `${d.refDes} 인쇄`, value: '스퀴지 압력 -0.3 kgf, 와이핑 3장마다', reason: '과다 도포로 생긴 브리지를 줄입니다.', kind: 'offset' });
  }
  for (const d of has('INSUFFICIENT_SOLDER')) {
    items.push({ machine: 'printer', target: `${d.refDes} 인쇄`, value: '스텐실 개구부·페이스트 체적 확인', reason: '솔더 부족은 개구부 막힘이 흔한 원인입니다.', kind: 'offset' });
  }
  for (const d of has('TOMBSTONE')) {
    const soak = zones.filter((z) => z.zoneType === 'SOAK');
    const last = soak[soak.length - 1];
    if (last) items.push({ machine: 'reflow', target: `${d.refDes} 툼스톤 → Zone ${last.zoneIndex} (SOAK)`, value: `${last.setpointTempC}°C → ${last.setpointTempC + 2.5}°C`, reason: '소크 구간을 높여 두 패드가 함께 녹게 합니다.', kind: 'offset' });
  }
  for (const d of [...has('POLARITY_REVERSED'), ...has('MISSING_COMPONENT')]) {
    items.push({ machine: 'mounter', target: `${d.refDes} ${d.type === 'POLARITY_REVERSED' ? '극성' : '누락'}`, value: d.type === 'POLARITY_REVERSED' ? '피더 릴 방향·부품 라이브러리 확인' : '피더 자재·픽업 노즐 확인', reason: '위치 보정값으로는 고칠 수 없어 사람이 확인합니다.', kind: 'manual' });
  }
  return items;
}

/** 설비로 보낼 수 있는 보정값만(정비·수동 확인은 제외) */
export const offsetsToSend = (items: PlanItem[]) => items.filter((i) => i.kind === 'offset');
