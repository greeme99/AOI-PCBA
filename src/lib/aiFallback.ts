// AI 연결 실패 시 보여 주는 예시 진단(AI 결과 아님).
// 예전에는 결함 유형과 상관없이 스퀴지 마모·솔더 브리지 조명 같은 공통 문구가 나왔다.
import type { InspectionDefect } from '../types/aoi';

type Guide = {
  stage: string;
  factors: string[];
  actions: string[];
  optical: string;
  risk: string;
  rework: string;
};

const PRINT: Guide = {
  stage: 'Solder Paste Printing',
  factors: ['스텐실 하부 와이핑 주기가 너무 김', '스텐실 개구부가 패드보다 큼', '스퀴지 블레이드 마모(25,000회 초과)'],
  actions: ['인쇄 3회마다 솔벤트·진공 자동 스텐실 와이핑을 실시하세요.', '스퀴지 각도(60°)와 압력(0.18~0.22 kg/cm)을 확인하세요.'],
  optical: '솔더 브리지 대비를 높이려면 저각 청색 조명 강도를 85%로 올리세요.',
  risk: 'ICT(In-Circuit Test)에서 전기적 단락이 날 위험이 높습니다.',
  rework: 'IPC-7711 3.3.1에 따라 No-Clean 젤 플럭스를 바르고 미세 인두와 구리 흡착 브레이드로 브리지를 걷어 내세요.',
};

const GUIDES: Partial<Record<InspectionDefect['type'], Guide>> = {
  SOLDER_BRIDGE: PRINT,
  EXCESS_SOLDER: PRINT,
  INSUFFICIENT_SOLDER: {
    stage: 'Solder Paste Printing',
    factors: ['스텐실 개구부 막힘·페이스트 전사 부족', '방열 패드 개구부 설계(보이드 배출 경로 부족)', '리플로우 피크 시간 부족'],
    actions: ['방열 패드 개구부를 격자형(Window-pane)으로 바꾸는 것을 검토하세요.', 'SPI로 해당 패드의 페이스트 체적을 확인하세요.'],
    optical: '필렛 높이 측정이 안정되도록 3D 모아레 투영 횟수를 늘리세요.',
    risk: '방열 불량으로 전력 소자가 과열되거나 접합이 피로 파손될 수 있습니다.',
    rework: '솔더를 보충해 필렛 높이를 기준 이상으로 맞추고, 보이드는 X-ray로 다시 확인하세요.',
  },
  TOMBSTONE: {
    stage: 'Reflow Soldering',
    factors: ['두 패드의 열용량 차이(한쪽이 넓은 동박에 연결)', '예열 승온 속도가 2.0°C/s 초과', '양 패드의 페이스트 도포량 차이'],
    actions: ['양 패드의 서멀 릴리프 형상을 맞추세요.', '예열 승온 속도를 1.8°C/s 이하로 낮추세요.', '리플로우 소크 구간을 150~180°C에서 75~90초로 맞추세요.'],
    optical: '들림 각을 잘 보려면 45° 측면 카메라 각도를 함께 쓰세요.',
    risk: '한쪽 단자가 떠 있어 회로가 열린 상태(오픈)가 됩니다.',
    rework: '부품을 떼어 패드를 정리한 뒤 양쪽 패드를 같은 온도로 가열해 다시 실장하세요.',
  },
  POLARITY_REVERSED: {
    stage: 'Pick & Place Mounter',
    factors: ['릴 교체(스플라이스) 때 테이프 방향이 뒤집힘', '피더 슬롯 방향 설정 오류', '부품 라이브러리의 극성 각도 오류'],
    actions: ['해당 피더의 테이프 방향과 바코드 검증을 확인하세요.', '같은 릴로 실장한 다른 보드도 다시 검사하세요.'],
    optical: '캐소드 띠 대비를 높이려면 고각 백색 조명을 쓰세요.',
    risk: '보호 소자가 반대로 붙어 회로 보호가 안 되거나 전원이 단락될 수 있습니다.',
    rework: '부품을 떼어 손상을 확인한 뒤 캐소드 방향을 맞춰 다시 실장하세요.',
  },
  MISALIGNED: {
    stage: 'Pick & Place Mounter',
    factors: ['노즐 흡착 위치 편차', '피더 피치 보정값 오류', '리플로우 전 보드 진동'],
    actions: ['해당 피더의 X/Y 보정값을 확인하세요.', 'SPC X-Shift 관리도에서 관리한계를 넘은 시각을 확인하세요.'],
    optical: '부품 외곽 검출이 잘 되도록 동축 조명 강도를 맞추세요.',
    risk: '패드 이탈로 접합 면적이 줄어 진동·열충격에 약해집니다.',
    rework: '부품을 가열해 패드 중심으로 다시 정렬하고 필렛을 보강하세요.',
  },
  MISSING_COMPONENT: {
    stage: 'Pick & Place Mounter',
    factors: ['노즐 진공 저하로 흡착 실패', '피더 테이프 박리 불량', '부품 소진 후 교체 지연'],
    actions: ['3.4 PdM에서 노즐 진공·흡착 실패 횟수를 확인하세요.', '해당 피더의 테이프 박리 장력을 점검하세요.'],
    optical: '빈 패드와 부품의 대비가 잘 나오도록 고각 백색 조명을 쓰세요.',
    risk: '부품이 없어 해당 회로가 동작하지 않습니다.',
    rework: '누락된 부품을 같은 사양으로 새로 실장하세요.',
  },
  LIFTED_LEAD: {
    stage: 'Reflow Soldering',
    factors: ['리드 동일 평면도 불량(부품 입고 상태)', '보드 휨', '리드 쪽 페이스트 부족'],
    actions: ['입고 부품의 리드 평면도를 샘플 측정하세요.', '리플로우 중 보드 지지(서포트 핀)를 확인하세요.'],
    optical: '리드 들림을 잘 보려면 3D 모아레 측정을 쓰세요.',
    risk: '접합이 안 된 리드가 간헐적인 오픈을 일으킵니다.',
    rework: '들린 리드를 패드에 밀착시키고 다시 솔더링하세요.',
  },
  SOLDER_BALL: {
    stage: 'Reflow Soldering',
    factors: ['예열 중 페이스트 튐(수분 흡습)', '스텐실 하부 페이스트 번짐', '예열 승온 속도 과다'],
    actions: ['페이스트 보관·해동 조건을 확인하세요.', '스텐실 하부 와이핑 주기를 줄이세요.'],
    optical: '작은 솔더볼 검출을 위해 저각 조명을 함께 쓰세요.',
    risk: '솔더볼이 이동하면 도체 사이 단락을 일으킬 수 있습니다.',
    rework: '솔더볼을 제거하고 주변을 세척하세요.',
  },
};

const DEFAULT: Guide = {
  stage: 'SMT Process',
  factors: ['공정 조건 기록을 확인하세요.'],
  actions: [],
  optical: '검출 조명·각도를 결함 유형에 맞게 조정하세요.',
  risk: 'IPC-A-610 Class 3 기준을 벗어나 출하할 수 없습니다.',
  rework: 'IPC-7711/7721 절차에 따라 수리하세요.',
};

export function fallbackDiagnosis(d: Pick<InspectionDefect, 'type' | 'ipcClause' | 'description' | 'suggestedAction'>) {
  const g = GUIDES[d.type] ?? DEFAULT;
  return {
    ipcVerdict: 'Defect (Reject)',
    ipcClause: d.ipcClause || 'IPC-A-610H Clause 7.3 SMT Criteria',
    rootCauseSMT: { primaryStage: g.stage, technicalReason: d.description, contributingFactors: g.factors },
    actionableCorrectiveActions: [...(d.suggestedAction ? [d.suggestedAction] : []), ...g.actions],
    opticalDetectionTuning: g.optical,
    riskAssessment: g.risk,
    reworkInstruction: g.rework,
  };
}
