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
 * 상단 PCB 선택 목록. 스토어에 실제로 있는 보드만 보여 준다.
 * (가져온 보드·스마트폰 촬영 보드는 키가 모델명과 다를 수 있어 키를 값으로 쓴다.)
 */
export function boardOptions(boards: Record<string, Pick<PCBBoard, 'model'>>): { value: string; label: string }[] {
  return Object.entries(boards).map(([value, b]) => ({ value, label: b.model === value ? value : `${b.model} (${value})` }));
}
