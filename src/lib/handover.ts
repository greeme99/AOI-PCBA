// 교대 인계 요약: 지금 보드 판정, 열린 설비 경보, 이번에 한 정비, 다음 교대 할 일을 한 장으로 만든다.
import type { PCBBoard, PdMAlertItem } from '../types/aoi';
import { boardStatusFromDefects } from './boards.ts';
import { equipmentHealth, openAlerts, type EquipmentHealth, type EquipmentState, type MaintenanceLogEntry } from './pdm.ts';

export interface HandoverSummary {
  board: { model: string; barcode: string; line: string; status: PCBBoard['status']; pending: string[]; active: number; total: number };
  alerts: { id: string; severity: PdMAlertItem['severity']; title: string; rul: number; workOrder: boolean }[];
  maintenance: MaintenanceLogEntry[];
  health: EquipmentHealth;
  todo: string[];
}

const CLOSED = ['FALSE_CALL', 'REWORK_COMPLETED'];

export function buildHandover(
  board: Pick<PCBBoard, 'model' | 'barcode' | 'defects'>,
  lineName: string,
  eq: EquipmentState,
  alerts: PdMAlertItem[],
  log: MaintenanceLogEntry[],
): HandoverSummary {
  const pending = board.defects.filter((d) => d.reviewStatus === 'PENDING').map((d) => d.refDes);
  const active = board.defects.filter((d) => !CLOSED.includes(d.reviewStatus)).length;
  const rework = board.defects.filter((d) => d.reviewStatus === 'REWORK_SENT').map((d) => d.refDes);
  const open = openAlerts(alerts, eq).filter((a) => a.severity !== 'INFO');
  const todo: string[] = [];
  if (pending.length) todo.push(`미판정 결함 ${pending.length}건 판정 (${pending.join(', ')})`);
  if (rework.length) todo.push(`리워크 보낸 결함 ${rework.length}건 재검사 (${rework.join(', ')})`);
  for (const a of open) todo.push(`${a.severity === 'CRITICAL' ? '[긴급] ' : ''}${a.prescribedAction} (남은 수명 ${a.estimatedRULHours}h)`);
  const covered = new Set(open.map((a) => a.nozzleId).filter((v): v is number => v != null));
  const worn = eq.nozzles.filter((n) => n.status !== 'HEALTHY' && !covered.has(n.nozzleId));
  if (worn.length) {
    todo.push(`노즐 ${worn.map((n) => `#${n.nozzleId}`).join('·')} 마모 ${worn.map((n) => `${n.wearPercentage}%`).join('·')}, 남은 수명 ${worn.map((n) => `${n.remainingUsefulHours}h`).join('·')}: 교체 예약`);
  }
  if (eq.squeegee.status !== 'NORMAL') todo.push(`스퀴지 좌우 압력 차 ${eq.squeegee.leftRightPressureDeltaKg} kg: 교정`);
  return {
    board: { model: board.model, barcode: board.barcode, line: lineName, status: boardStatusFromDefects(board.defects), pending, active, total: board.defects.length },
    alerts: open.map((a) => ({ id: a.id, severity: a.severity, title: a.title, rul: a.estimatedRULHours, workOrder: a.autoWorkOrderCreated })),
    maintenance: log,
    health: equipmentHealth(eq, alerts),
    todo,
  };
}

/** 메신저·인계 노트에 붙여 넣을 평문 */
export function handoverText(h: HandoverSummary, at: string): string {
  const lines = [
    `[교대 인계] ${at}`,
    `보드: ${h.board.line} · ${h.board.model} (${h.board.barcode}) · ${h.board.status} · 남은 결함 ${h.board.active}/${h.board.total}건`,
    `설비: 정상 설비 ${h.health.pct}% (${h.health.normal}/${h.health.total}) · ${h.health.label}`,
    `열린 설비 경보 ${h.alerts.length}건`,
    ...h.alerts.map((a) => `- [${a.severity}] ${a.title} · 남은 수명 ${a.rul}h · 정비 오더 ${a.workOrder ? '발령됨' : '미발령'}`),
    `이번 정비 ${h.maintenance.length}건`,
    ...h.maintenance.map((m) => `- ${m.at} ${m.target} ${m.action}: ${m.after}`),
    `다음 교대 할 일 ${h.todo.length}건`,
    ...(h.todo.length ? h.todo.map((t, i) => `${i + 1}. ${t}`) : ['- 인계할 미결 사항 없음']),
  ];
  return lines.join('\n');
}
