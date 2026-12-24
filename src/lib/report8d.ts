import type { DefectType, PCBBoard } from '../types/aoi';

/** 8D 화면이 그리는 모양. AI 응답(AIRCAReport)과 예시 보고서를 모두 이 모양으로 맞춘다. */
export type Report8DView = {
  reportTitle: string;
  d1Team: string[];
  d2ProblemDescription: string;
  d3ContainmentActions: string[];
  d4RootCause5Whys: string[];
  d5CorrectiveActions: string[];
  d6ValidateEffectiveness: string;
  d7PreventRecurrence: string;
  d8TeamRecognition: string;
};

const list = (v: unknown): string[] => (Array.isArray(v) ? v.map(String) : typeof v === 'string' && v ? [v] : []);
const text = (v: unknown): string => (Array.isArray(v) ? v.map(String).join(' / ') : v == null ? '' : String(v));

/**
 * AI 응답은 d4RootCauseAnalysis.fiveWhys, d5PermanentCorrectiveActions 등 다른 이름을 쓴다.
 * 예전 화면은 그 필드를 읽지 못해 보고서를 그리다 멈췄다(흰 화면). 어느 쪽이 와도 그릴 수 있게 맞춘다.
 */
export function normalize8D(raw: any): Report8DView {
  const r = raw || {};
  return {
    reportTitle: text(r.reportTitle) || '8D Report',
    d1Team: list(r.d1Team),
    d2ProblemDescription: text(r.d2ProblemDescription),
    d3ContainmentActions: list(r.d3ContainmentActions),
    d4RootCause5Whys: list(r.d4RootCause5Whys ?? r.d4RootCauseAnalysis?.fiveWhys),
    d5CorrectiveActions: list(r.d5CorrectiveActions ?? r.d5PermanentCorrectiveActions),
    d6ValidateEffectiveness: text(r.d6ValidateEffectiveness ?? r.d6ImplementationAndValidation),
    d7PreventRecurrence: text(r.d7PreventRecurrence ?? r.d7PreventiveRecurrence),
    d8TeamRecognition: text(r.d8TeamRecognition),
  };
}


export const DEFECT_LABEL_KO: Record<string, string> = {
  SOLDER_BRIDGE: '솔더 브리지',
  TOMBSTONE: '툼스톤',
  POLARITY_REVERSED: '극성 반대',
  MISALIGNED: '실장 틀어짐',
  INSUFFICIENT_SOLDER: '솔더 부족',
  EXCESS_SOLDER: '솔더 과다',
  LIFTED_LEAD: '리드 들림',
  MISSING_COMPONENT: '부품 누락',
  SOLDER_BALL: '솔더볼',
  OCV_ERROR: '문자 판독 오류',
  FOREIGN_OBJECT: '이물',
};

const SEVERITY_RANK: Record<string, number> = { CRITICAL: 0, MAJOR: 1, MINOR: 2 };

/** 결함 유형별 예시 근본 원인(5 Why)과 영구 대책 */
const CAUSE: Partial<Record<DefectType, { whys: string[]; actions: string[]; check: string }>> = {
  SOLDER_BRIDGE: {
    whys: ['미세 피치 인접 패드 사이에 솔더 페이스트가 과다 도포됨.', '스텐실 개구부 하부에 플럭스 찌꺼기가 번짐.', '자동 와이핑 주기가 길게 설정됨.', '택트 타임을 줄이려고 와이핑 주기를 바꿈.', '인쇄기 레시피 변경에 잠금·검증 절차가 없음.'],
    actions: ['자동 와이핑 주기를 레시피에 잠금(인쇄 3회마다).', '스퀴지 압력 재교정과 스텐실 개구부 축소 검토.'],
    check: '시험 생산에서 솔더 브리지 0건',
  },
  TOMBSTONE: {
    whys: ['칩 부품 한쪽 단자가 들림.', '두 패드의 솔더가 동시에 녹지 않음.', '소크 구간 온도가 낮아 보드 온도 편차가 큼.', '리플로우 프로파일을 신규 보드 열용량에 맞게 다시 잡지 않음.', '모델 변경 시 프로파일 검증 절차가 없음.'],
    actions: ['소크 구간 온도·시간을 높여 패드 간 온도 차를 줄임.', '두 패드의 페이스트 체적 균형을 SPI로 확인.'],
    check: '시험 생산에서 툼스톤 0건, 보드 내 온도 편차 5°C 이하',
  },
  POLARITY_REVERSED: {
    whys: ['다이오드가 반대 방향으로 실장됨.', '피더에 릴이 반대 방향으로 장착됨.', '릴 교체 때 극성 표시를 확인하지 않음.', '자재 교체 확인이 바코드 대조만으로 끝남.', '극성 부품 릴 교체 시 2인 확인 절차가 없음.'],
    actions: ['극성 부품 릴 교체 시 2인 확인과 첫 보드 AOI 극성 검사.', '부품 라이브러리 극성 표시 재확인.'],
    check: '릴 교체 후 첫 보드 극성 결함 0건',
  },
  MISSING_COMPONENT: {
    whys: ['부품이 실장되지 않음.', '노즐이 부품을 집지 못함(픽업 미스).', '노즐 진공이 떨어짐.', '노즐 마모·막힘을 교체 주기 전에 놓침.', '노즐 상태 감시(PdM) 경보를 정비로 연결하는 절차가 없음.'],
    actions: ['진공이 떨어진 노즐 교체와 세척 주기 단축.', 'PdM 경보 시 작업지시 자동 발행.'],
    check: '24시간 픽업 미스 5회 이하, 부품 누락 0건',
  },
  LIFTED_LEAD: {
    whys: ['IC 리드가 패드에서 들림.', '리드 동일평면도가 한계를 넘음.', '부품 보관 중 리드가 휘었거나 리플로우 중 보드가 휨.', '입고 검사에서 동일평면도를 보지 않음.', '미세 피치 IC 입고·보관 기준이 없음.'],
    actions: ['입고 검사에 동일평면도 측정 추가.', '보드 휨 지지대와 리플로우 냉각 조건 점검.'],
    check: '동일평면도 한계 초과 0건',
  },
  INSUFFICIENT_SOLDER: {
    whys: ['방열 패드 솔더 높이가 부족함.', '페이스트 체적이 부족함.', '스텐실 개구부 일부가 막힘.', '스텐실 세척 주기가 길었음.', '개구부 막힘을 SPI로 감시하지 않음.'],
    actions: ['스텐실 세척 주기 단축과 SPI 체적 하한 경보.', '방열 패드 개구부 설계 재검토.'],
    check: '솔더 높이 하한 미달 0건',
  },
  MISALIGNED: {
    whys: ['부품이 패드에서 틀어짐.', '마운터 실장 위치가 어긋남.', '노즐·피더 보정이 맞지 않음.', '정기 보정 주기를 지키지 않음.', '실장 위치 SPC 감시가 없음.'],
    actions: ['마운터 위치 보정과 노즐 점검.', '실장 X/Y 틀어짐 SPC 관리.'],
    check: '실장 틀어짐 Cpk 1.33 이상',
  },
};

/**
 * AI 연결이 안 될 때 보여 줄 예시 8D. 지금 보드의 라인과 결함으로 만든다.
 * (예전엔 어느 보드든 "SMT Line 1", "솔더 브리지" 고정 문구였다.)
 */
export function example8D(board: Pick<PCBBoard, 'model' | 'lotNumber' | 'smtLine' | 'defects'>, lineLabel: string): Report8DView {
  const open = board.defects.filter((d) => !['FALSE_CALL', 'REWORK_COMPLETED'].includes(d.reviewStatus));
  const sorted = [...open].sort((a, b) => (SEVERITY_RANK[a.severity] ?? 9) - (SEVERITY_RANK[b.severity] ?? 9));
  const main = sorted.find((d) => CAUSE[d.type]) ?? sorted[0];
  const counts: Record<string, number> = {};
  for (const d of open) counts[d.type] = (counts[d.type] ?? 0) + 1;
  const summary = Object.keys(counts).map((t) => `${DEFECT_LABEL_KO[t] ?? t} ${counts[t]}건`).join(', ');
  const cause = main ? CAUSE[main.type] : undefined;
  const label = main ? `${main.refDes} ${DEFECT_LABEL_KO[main.type] ?? main.type}` : '결함';
  return {
    reportTitle: `8D 품질 문제 해결 보고서(예시) - ${board.model} Lot ${board.lotNumber}`,
    d1Team: ['SMT 공정 엔지니어(리더): 예시 담당자 A', 'AOI 품질 담당: 예시 담당자 B', '생산 운영 감독: 예시 담당자 C'],
    d2ProblemDescription: open.length
      ? `${lineLabel} 3D 광학 검사에서 IPC-A-610 Class 3 기준으로 미처리 결함 ${open.length}건(${summary})이 검출됐습니다. 가장 심각한 결함은 ${label}입니다.`
      : `${lineLabel} 보드에 미처리 결함이 없습니다. 8D가 필요한지 다시 확인하세요.`,
    d3ContainmentActions: [
      `Lot ${board.lotNumber}을(를) ESD 보호 격리 구역에 보류합니다.`,
      `${lineLabel}의 같은 교대 생산 보드 전량을 AOI로 재검사합니다.`,
      main ? `${DEFECT_LABEL_KO[main.type] ?? main.type} 원인 설비를 멈추고 점검합니다.` : '원인 설비를 점검합니다.',
    ],
    d4RootCause5Whys: cause
      ? cause.whys.map((w, i) => (i === 4 ? `Why 5 (근본 원인): ${w}` : `Why ${i + 1}: ${w}`))
      : ['Why 1~5: 이 결함 유형의 예시 원인은 없습니다. 현장 데이터로 작성하세요.'],
    d5CorrectiveActions: cause ? cause.actions : ['현장 원인 분석 결과로 대책을 작성하세요.'],
    d6ValidateEffectiveness: cause ? `500매 시험 생산에서 ${cause.check}을(를) 확인합니다.` : '시험 생산으로 대책 효과를 확인합니다.',
    d7PreventRecurrence: '표준작업절차(SOP)를 개정하고 같은 원인이 다른 라인·모델에 없는지 수평 전개합니다.',
    d8TeamRecognition: `품질기술팀이 조사를 종결·검증했습니다. ${lineLabel} 생산팀과 AOI 판정팀에 감사를 전합니다.`,
  };
}
