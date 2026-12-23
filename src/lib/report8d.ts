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
