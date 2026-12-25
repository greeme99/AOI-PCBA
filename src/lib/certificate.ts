import type { InspectionCertificate, PCBBoard, SMTLineStatus } from '../types/aoi';
import { measuredLabel, REVIEW_STATUS_LABEL, specLabel } from './defects.ts';

const STATUS: Record<PCBBoard['status'], InspectionCertificate['complianceStatus']> = {
  PASS: 'PASSED_CERTIFIED',
  WARNING: 'CONDITIONAL_PASS',
  FAIL: 'REJECTED',
  INSPECTING: 'CONDITIONAL_PASS',
};

/**
 * 성적서를 현재 보드 판정과 SPC Cpk로 채운다.
 * (예전에는 보드 상태와 상관없이 고정값 "합격, Cpk 1.74"를 발행함)
 * 수량·FPY·DPMO는 라인 실적(SPC 화면과 같은 값)에서, 발행번호·일시는 발행 시점에서 만든다.
 * 솔더 샘플은 템플릿 값을 쓰고, 서명은 데모임을 밝힌다.
 */
type LineTotals = Pick<SMTLineStatus, 'totalInspected' | 'totalPass' | 'totalFail' | 'fpy' | 'dpmO'>;

export function buildCertificate(
  board: PCBBoard,
  template: InspectionCertificate,
  cpk: number,
  line?: LineTotals,
  now: Date = new Date(),
  recipe?: { algorithms: { tombstoneMaxAngleDeg: number }; ipcClass?: InspectionCertificate['ipcClass'] },
): InspectionCertificate {
  const open = board.defects.filter((d) => !['FALSE_CALL', 'REWORK_COMPLETED'].includes(d.reviewStatus)).length;
  // 한국 시간으로 표기
  const kst = new Date(now.getTime() + 9 * 3600 * 1000).toISOString();
  const ymd = kst.slice(0, 10).replace(/-/g, '');
  return {
    ...template,
    certificateNo: `COA-${ymd}-${board.lotNumber}`,
    issueDate: `${kst.slice(0, 10)} ${kst.slice(11, 19)} (KST)`,
    ...(line
      ? {
          totalInspected: line.totalInspected,
          totalPassed: line.totalPass,
          totalFailed: line.totalFail,
          fpyPercentage: line.fpy,
          dpmo: line.dpmO,
        }
      : {}),
    // 판정 기준 Class는 이 모델 레시피의 값(예전엔 템플릿의 Class 3 고정)
    ipcClass: recipe?.ipcClass ?? template.ipcClass,
    productModel: board.model,
    lotNumber: board.lotNumber,
    smtLine: board.smtLine,
    customerName: '데모 고객사',
    complianceStatus: STATUS[board.status],
    // 3D 측정치: 실제 결함 핀을 먼저 싣고, 나머지는 템플릿 예시로 채운다(예전엔 예시 값만 표시)
    solderJointSamples: [
      ...(board.components ?? []).flatMap((c) =>
        (c.solderJoints ?? [])
          .filter((j) => j.status === 'DEFECT')
          .map((j) => ({
            pad: `${c.refDes}-Pin${j.padIndex}`,
            heightUm: j.heightMicrons,
            volumePct: j.volumePercentage,
            wettingAngleDeg: j.wettingAngleDeg,
            result: 'FAIL' as const,
          })),
      ),
      ...(template.solderJointSamples ?? []),
    ].slice(0, 6),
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
      specLimit: specLabel(d, recipe),
      disposition: REVIEW_STATUS_LABEL[d.reviewStatus],
    })),
  };
}
