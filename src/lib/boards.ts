import type { InspectionDefect, PCBBoard } from '../types/aoi';

/**
 * 판정 결과로 보드 상태를 정한다.
 * - 미판정·실불량 확정·폐기가 하나라도 있으면 FAIL
 * - 리워크 지시만 남았으면 WARNING (수리 완료 전에는 합격이 아님)
 * - 모두 가성불량이거나 수리 완료면 PASS
 */
export function boardStatusFromDefects(defects: Pick<InspectionDefect, 'reviewStatus'>[]): PCBBoard['status'] {
  if (defects.some((d) => ['PENDING', 'CONFIRMED_DEFECT', 'SCRAPPED'].includes(d.reviewStatus))) return 'FAIL';
  if (defects.some((d) => d.reviewStatus === 'REWORK_SENT')) return 'WARNING';
  return 'PASS';
}

/**
 * 저장된 보드들의 status를 판정 결과에 맞춘다. 검사 전(INSPECTING) 보드는 그대로 둔다.
 * (예전 데모 데이터는 IOT 보드가 미판정인데 WARNING이라 상단 배지가 REWORK PENDING으로 나왔다.)
 */
export function syncBoardStatuses<T extends Pick<PCBBoard, 'status' | 'defects'>>(boards: Record<string, T>): Record<string, T> {
  const out: Record<string, T> = {};
  for (const key of Object.keys(boards)) {
    const b = boards[key];
    out[key] = b.status === 'INSPECTING' ? b : { ...b, status: boardStatusFromDefects(b.defects) };
  }
  return out;
}

/**
 * 상단 PCB 선택 목록. 스토어에 실제로 있는 보드만 보여 준다.
 * (가져온 보드·스마트폰 촬영 보드는 키가 모델명과 다를 수 있어 키를 값으로 쓴다.)
 */
export function boardOptions(boards: Record<string, Pick<PCBBoard, 'model'>>): { value: string; label: string }[] {
  return Object.entries(boards).map(([value, b]) => ({ value, label: b.model === value ? value : `${b.model} (${value})` }));
}

export interface MESEntryFromBoard {
  serialNumber: string;
  lotNumber: string;
  smtLine: string;
  model: string;
  side: 'TOP' | 'BOTTOM';
  timestamp: string;
  status: 'PASS' | 'FAIL' | 'REWORK';
  defectCount: number;
  tactTimeSec: number;
  operatorId: string;
  ipcClass: string;
}

/**
 * 지금 보고 있는 보드를 MES 이력 한 줄로 만든다(이전에는 MES 탭이 보드와 무관한 고정 로그 5건만 보여 줬다).
 * 불러온 뒤 아직 검사 전인 보드는 이력이 없으므로 null.
 */
export function mesEntryFromBoard(board: PCBBoard, ipcClass = 'Class 3'): MESEntryFromBoard | null {
  if (board.status === 'INSPECTING') return null;
  const open = board.defects.filter((d) => d.reviewStatus !== 'FALSE_CALL');
  const reviewed = board.defects.some((d) => d.reviewStatus !== 'PENDING');
  // 보드에 처음 들어 있던 status가 아니라 지금 판정 결과로 상태를 정한다
  const status = boardStatusFromDefects(board.defects);
  return {
    serialNumber: board.barcode,
    lotNumber: board.lotNumber,
    smtLine: board.smtLine,
    model: board.model,
    side: board.side,
    timestamp: board.inspectionTimestamp,
    status: status === 'PASS' ? 'PASS' : status === 'WARNING' ? 'REWORK' : 'FAIL',
    defectCount: open.length,
    tactTimeSec: board.tactTimeSec,
    operatorId: reviewed ? 'OP-209' : 'AUTO-AOI-01',
    ipcClass,
  };
}

/**
 * 스캔 한 번이 끝났을 때. 데모에는 실제 카메라가 없어 결함 목록은 저장된 결과 그대로이고,
 * 검사 시각만 새로 찍는다. 불러온 뒤 검사 전 보드는 검사 이미지가 없어 그대로 둔다.
 */
export function completeScan<T extends Pick<PCBBoard, 'status' | 'inspectionTimestamp'>>(board: T, now: string): T {
  return board.status === 'INSPECTING' ? board : { ...board, inspectionTimestamp: now };
}
