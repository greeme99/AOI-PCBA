import type { InspectionCertificate, PCBBoard } from '../types/aoi';
import { measuredLabel, REVIEW_STATUS_LABEL } from './defects.ts';

const STATUS: Record<PCBBoard['status'], InspectionCertificate['complianceStatus']> = {
  PASS: 'PASSED_CERTIFIED',
  WARNING: 'CONDITIONAL_PASS',
  FAIL: 'REJECTED',
  INSPECTING: 'CONDITIONAL_PASS',
};

/**
 * 성적서를 현재 보드 판정과 SPC Cpk로 채운다.
 * (예전에는 보드 상태와 상관없이 고정값 "합격, Cpk 1.74"를 발행함)
 * 로트 수량·솔더 샘플은 템플릿 값을 쓰고, 서명은 데모임을 밝힌다.
 */
export function buildCertificate(board: PCBBoard, template: InspectionCertificate, cpk: number): InspectionCertificate {
  const open = board.defects.filter((d) => !['FALSE_CALL', 'REWORK_COMPLETED'].includes(d.reviewStatus)).length;
  return {
    ...template,
    productModel: board.model,
    lotNumber: board.lotNumber,
    smtLine: board.smtLine,
    customerName: '데모 고객사',
    complianceStatus: STATUS[board.status],
    cpkIndex: Number(cpk.toFixed(2)),
    digitalSignatureHash: '데모 성적서 · 전자서명 없음',
    notes:
      open === 0
        ? `보드 ${board.barcode}: 검출 결함 ${board.defects.length}건 모두 판정 완료(가성불량 또는 수리 완료).`
        : `보드 ${board.barcode}: 미해결 결함 ${open}건이 있어 출하 승인 불가.`,
    criticalDefectLogs: board.defects.map((d) => ({
      refDes: d.refDes,
      defectType: d.type,
      measuredVal: measuredLabel(d),
      specLimit: d.standardLimit || '-',
      disposition: REVIEW_STATUS_LABEL[d.reviewStatus],
    })),
  };
}
