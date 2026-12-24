import React, { useState } from 'react';
import {
  X,
  Printer,
  FileCheck,
  Sparkles,
  CheckCircle2,
  RefreshCw,
} from 'lucide-react';
import { PCBBoard, ThemeMode } from '../../types/aoi';
import { normalize8D, Report8DView } from '../../lib/report8d';
import { friendlyAiError } from '../../lib/aiError';
import { useInspectionStore } from '../../stores/useInspectionStore';
import { SPC_SAMPLE_SERIES } from '../../mock/pcbData';
import { seriesCapability } from '../../lib/spc';

interface Report8DModalProps {
  isOpen: boolean;
  onClose: () => void;
  board: PCBBoard;
  themeMode?: ThemeMode;
}

export const Report8DModal: React.FC<Report8DModalProps> = ({
  isOpen,
  onClose,
  board,
  themeMode = 'dark',
}) => {
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState<Report8DView | null>(null);
  // AI 호출 실패 이유. 값이 있으면 예시 보고서라고 표시한다.
  const [aiError, setAiError] = useState<string | null>(null);
  const isDark = themeMode === 'dark';
  const line = useInspectionStore((st) => st.smtLines.find((l) => l.id === board.smtLine));

  // Generate 8D Report via Gemini API
  const handleGenerateReport = async () => {
    setLoading(true);
    setAiError(null);
    try {
      const response = await fetch('/api/gemini/rca-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          // 성적서·SPC 화면과 같은 라인 실적과 Cpk를 보낸다(예전엔 고정값·Cpk 1.18을 보내 AI가 다른 라인·수치를 적음)
          batchInfo: {
            batchId: board.lotNumber,
            productName: board.model,
            smtLine: line ? `${line.id} (${line.name})` : board.smtLine,
            inspectedCount: line?.totalInspected ?? 1420,
            passedCount: line?.totalPass ?? 1401,
            failedCount: line?.totalFail ?? 19,
            fpy: `${line?.fpy ?? board.fpyAtInspection}%`,
          },
          defectsList: board.defects.map((d) => ({
            refDes: d.refDes,
            type: d.type,
            severity: d.severity,
            description: d.description,
          })),
          spcMetrics: { cpk: Number(seriesCapability(SPC_SAMPLE_SERIES, 'shiftX').cpk.toFixed(2)) },
        }),
      });

      const json = await response.json();
      if (json.success && json.report) {
        setReport(normalize8D(json.report));
      } else {
        throw new Error(json.error || 'Failed to generate 8D report');
      }
    } catch (err: any) {
      console.error(err);
      setAiError(friendlyAiError(err));
      setReport({
        reportTitle: `8D 품질 문제 해결 보고서(예시) - ${board.model} Lot ${board.lotNumber}`,
        d1Team: [
          'SMT 공정 엔지니어(리더): 예시 담당자 A',
          'AOI 품질 담당: 예시 담당자 B',
          '생산 운영 감독: 예시 담당자 C',
        ],
        d2ProblemDescription: `${board.smtLine} 3D 광학 검사에서 IPC-A-610 Class 3 기준으로 결함 ${board.defects.length}건이 검출됐습니다. 수동 부품 툼스톤과 미세 피치 QFP/BGA 핀의 솔더 브리지가 포함됩니다.`,
        d3ContainmentActions: [
          'Lot ' + board.lotNumber + '을(를) ESD 보호 격리 구역에 보류합니다.',
          '현 교대 조립 보드 전량에 3D X-ray(AXI) 추가 선별을 실시합니다.',
          'SMT Line 1 스텐실 인쇄기를 멈추고 스퀴지 교정과 와이퍼 교체를 합니다.',
        ],
        d4RootCause5Whys: [
          'Why 1: 솔더 브리지가 왜 생겼나? 0.4mm 피치 인접 패드 사이에 솔더 페이스트가 과다 도포됨.',
          'Why 2: 페이스트가 왜 과다했나? 스텐실 개구부 하부에 플럭스 찌꺼기가 번짐.',
          'Why 3: 하부 번짐이 왜 제거되지 않았나? 자동 와이핑 주기가 3회가 아닌 15회로 설정됨.',
          'Why 4: 와이핑 주기를 왜 15회로 바꿨나? 택트 타임 병목을 줄이려고 작업자가 값을 조정함.',
          'Why 5 (근본 원인): Line 1 인쇄기에 레시피 잠금과 변경 검증 절차가 적용되지 않았습니다.',
        ],
        d5CorrectiveActions: [
          '자동 와이핑 주기 레시피 값을 비밀번호로 잠급니다(인쇄 3회마다로 고정).',
          '사다리꼴 개구부 벽면의 나노 코팅 전주 스텐실(두께 100µm)로 교체합니다.',
          '리플로우 4~5존 소크 구간의 보드 내 온도 편차를 5°C 이하로 재교정합니다.',
        ],
        d6ValidateEffectiveness:
          '500매 시험 생산에서 솔더 브리지 0건, 공정능력 Cpk 1.67 이상을 확인합니다.',
        d7PreventRecurrence:
          'SMT 표준작업절차 SOP-PRN-042를 개정하고 AOI와 스텐실 인쇄기 간 레시피 값 자동 연동을 적용합니다.',
        d8TeamRecognition:
          '품질기술팀이 조사를 종결·검증했습니다. SMT Line 1 생산팀과 AOI 판정팀에 감사를 전합니다.',
      });
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div
        className={`w-full max-w-4xl max-h-[90vh] rounded-xl border flex flex-col shadow-2xl overflow-hidden transition-colors ${
          isDark
            ? 'bg-[#1e293b] border-slate-700 text-slate-200'
            : 'bg-white border-slate-200 text-slate-800'
        }`}
      >
        {/* Modal Header */}
        <div
          className={`p-4 border-b flex items-center justify-between ${
            isDark ? 'border-slate-700 bg-slate-900/80' : 'border-slate-200 bg-slate-50'
          }`}
        >
          <div className="flex items-center space-x-2">
            <FileCheck className="w-5 h-5 text-blue-500" />
            <h2 className={`font-bold text-base ${isDark ? 'text-white' : 'text-slate-900'}`}>
              8D Problem Solving Quality Report (AI Automated RCA)
            </h2>
          </div>
          <button
            onClick={onClose}
            className={`p-1 rounded transition-colors ${
              isDark ? 'text-slate-400 hover:text-white' : 'text-slate-400 hover:text-slate-900'
            }`}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 text-xs">
          {!report ? (
            <div className="text-center py-12 space-y-4">
              <Sparkles className="w-12 h-12 text-blue-500 mx-auto" />
              <h3 className={`text-sm font-semibold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                Generate Comprehensive 8D Investigation Report
              </h3>
              <p className={`text-xs max-w-md mx-auto ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                AOI 결함 데이터, IPC-A-610 기준, SMT 공정 기록을 모아 5-Why 분석이 담긴 표준 8D 품질 보고서로 정리합니다.
              </p>
              <button
                id="start-generate-8d-btn"
                onClick={handleGenerateReport}
                disabled={loading}
                className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg font-semibold shadow-lg flex items-center space-x-2 mx-auto disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                <span>{loading ? 'Synthesizing with Gemini AI...' : 'Generate 8D Report Now'}</span>
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {aiError && (
                <div id="report8d-fallback-notice" className="p-2.5 rounded-lg border border-amber-500/40 bg-amber-500/10 text-amber-600 text-[11px] font-semibold">
                  AI 연결 실패: {aiError}. 아래는 예시 8D 보고서이며 이 로트의 AI 분석 결과가 아닙니다.
                </div>
              )}
              {/* Header Box */}
              <div
                className={`p-4 rounded-lg border flex justify-between items-start ${
                  isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200 shadow-2xs'
                }`}
              >
                <div>
                  <h3 className="font-bold text-sm text-blue-500 mb-1">{report.reportTitle}</h3>
                  <div className={`text-[11px] space-x-4 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    <span>Batch: <strong className={isDark ? 'text-white' : 'text-slate-900'}>{board.lotNumber}</strong></span>
                    <span>Product: <strong className={isDark ? 'text-white' : 'text-slate-900'}>{board.model}</strong></span>
                    <span>Line: <strong className={isDark ? 'text-white' : 'text-slate-900'}>{board.smtLine}</strong></span>
                  </div>
                </div>
                <div className="flex space-x-2">
                  <button
                    onClick={() => window.print()}
                    className={`flex items-center space-x-1 px-3 py-1.5 rounded border text-xs transition-colors ${
                      isDark
                        ? 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
                        : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-300'
                    }`}
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Print</span>
                  </button>
                </div>
              </div>

              {/* D1: Team */}
              <div
                className={`p-3.5 rounded-lg border ${
                  isDark ? 'bg-slate-900/70 border-slate-700' : 'bg-white border-slate-200 shadow-2xs'
                }`}
              >
                <div className="font-bold text-blue-500 mb-1.5 flex items-center">
                  <span className="w-5 h-5 rounded-full bg-blue-500/20 text-blue-600 text-[10px] flex items-center justify-center mr-1.5 border border-blue-500/40 font-bold">
                    D1
                  </span>
                  Cross-Functional Team
                </div>
                <ul className={`list-disc list-inside space-y-0.5 pl-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                  {report.d1Team.map((m, i) => (
                    <li key={i}>{m}</li>
                  ))}
                </ul>
              </div>

              {/* D2: Problem Description */}
              <div
                className={`p-3.5 rounded-lg border ${
                  isDark ? 'bg-slate-900/70 border-slate-700' : 'bg-white border-slate-200 shadow-2xs'
                }`}
              >
                <div className="font-bold text-blue-500 mb-1.5 flex items-center">
                  <span className="w-5 h-5 rounded-full bg-blue-500/20 text-blue-600 text-[10px] flex items-center justify-center mr-1.5 border border-blue-500/40 font-bold">
                    D2
                  </span>
                  Problem Description (5W2H)
                </div>
                <div
                  className={`leading-relaxed p-2.5 rounded border ${
                    isDark ? 'text-slate-300 bg-slate-950 border-slate-800' : 'text-slate-700 bg-slate-50 border-slate-200'
                  }`}
                >
                  {report.d2ProblemDescription}
                </div>
              </div>

              {/* D3: Containment */}
              <div
                className={`p-3.5 rounded-lg border ${
                  isDark ? 'bg-slate-900/70 border-slate-700' : 'bg-white border-slate-200 shadow-2xs'
                }`}
              >
                <div className="font-bold text-blue-500 mb-1.5 flex items-center">
                  <span className="w-5 h-5 rounded-full bg-blue-500/20 text-blue-600 text-[10px] flex items-center justify-center mr-1.5 border border-blue-500/40 font-bold">
                    D3
                  </span>
                  Interim Containment Actions (ICA)
                </div>
                <ul className="space-y-1">
                  {report.d3ContainmentActions.map((act, i) => (
                    <li
                      key={i}
                      className={`flex items-center space-x-2 p-2 rounded border ${
                        isDark ? 'text-slate-300 bg-slate-950 border-slate-800' : 'text-slate-700 bg-slate-50 border-slate-200'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                      <span>{act}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* D4: 5-Whys Root Cause */}
              <div
                className={`p-3.5 rounded-lg border ${
                  isDark ? 'bg-slate-900/70 border-slate-700' : 'bg-white border-slate-200 shadow-2xs'
                }`}
              >
                <div className="font-bold text-rose-500 mb-1.5 flex items-center">
                  <span className="w-5 h-5 rounded-full bg-rose-500/20 text-rose-600 text-[10px] flex items-center justify-center mr-1.5 border border-rose-500/40 font-bold">
                    D4
                  </span>
                  Root Cause Analysis (5-Whys Methodology)
                </div>
                <div className="space-y-1">
                  {report.d4RootCause5Whys.map((why, i) => (
                    <div
                      key={i}
                      className={`p-2 rounded border ${
                        i === report.d4RootCause5Whys.length - 1
                          ? isDark
                            ? 'bg-rose-950/30 border-rose-800/60 text-rose-300 font-bold'
                            : 'bg-rose-50 border-rose-200 text-rose-800 font-bold'
                          : isDark
                          ? 'bg-slate-950 border-slate-800 text-slate-300'
                          : 'bg-slate-50 border-slate-200 text-slate-700'
                      }`}
                    >
                      {why}
                    </div>
                  ))}
                </div>
              </div>

              {/* D5 & D6 & D7 */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div
                  className={`p-3.5 rounded-lg border ${
                    isDark ? 'bg-slate-900/70 border-slate-700' : 'bg-white border-slate-200 shadow-2xs'
                  }`}
                >
                  <div className="font-bold text-emerald-500 mb-1.5 flex items-center">
                    <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-600 text-[10px] flex items-center justify-center mr-1.5 border border-emerald-500/40 font-bold">
                      D5
                    </span>
                    Permanent Corrective Actions (PCA)
                  </div>
                  <ul className={`list-disc list-inside space-y-1 pl-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                    {report.d5CorrectiveActions.map((pca, i) => (
                      <li key={i}>{pca}</li>
                    ))}
                  </ul>
                </div>

                <div
                  className={`p-3.5 rounded-lg border ${
                    isDark ? 'bg-slate-900/70 border-slate-700' : 'bg-white border-slate-200 shadow-2xs'
                  }`}
                >
                  <div className="font-bold text-purple-500 mb-1.5 flex items-center">
                    <span className="w-5 h-5 rounded-full bg-purple-500/20 text-purple-600 text-[10px] flex items-center justify-center mr-1.5 border border-purple-500/40 font-bold">
                      D6
                    </span>
                    Validate Effectiveness
                  </div>
                  <div
                    className={`leading-relaxed p-2 rounded border ${
                      isDark ? 'text-slate-300 bg-slate-950 border-slate-800' : 'text-slate-700 bg-slate-50 border-slate-200'
                    }`}
                  >
                    {report.d6ValidateEffectiveness}
                  </div>
                </div>
                <div
                  className={`p-3 rounded-lg border text-xs ${
                    isDark ? 'bg-slate-900/70 border-slate-700' : 'bg-white border-slate-200 shadow-2xs'
                  }`}
                >
                  <div className="font-bold text-purple-500 mb-1.5 flex items-center">
                    <span className="w-5 h-5 rounded-full bg-purple-500/20 text-purple-600 text-[10px] flex items-center justify-center mr-1.5 border border-purple-500/40 font-bold">
                      D7
                    </span>
                    Prevent Recurrence
                  </div>
                  <div
                    className={`leading-relaxed p-2 rounded border ${
                      isDark ? 'text-slate-300 bg-slate-950 border-slate-800' : 'text-slate-700 bg-slate-50 border-slate-200'
                    }`}
                  >
                    {report.d7PreventRecurrence || '—'}
                  </div>
                </div>
                <div
                  className={`p-3 rounded-lg border text-xs ${
                    isDark ? 'bg-slate-900/70 border-slate-700' : 'bg-white border-slate-200 shadow-2xs'
                  }`}
                >
                  <div className="font-bold text-purple-500 mb-1.5 flex items-center">
                    <span className="w-5 h-5 rounded-full bg-purple-500/20 text-purple-600 text-[10px] flex items-center justify-center mr-1.5 border border-purple-500/40 font-bold">
                      D8
                    </span>
                    Team Recognition
                  </div>
                  <div
                    className={`leading-relaxed p-2 rounded border ${
                      isDark ? 'text-slate-300 bg-slate-950 border-slate-800' : 'text-slate-700 bg-slate-50 border-slate-200'
                    }`}
                  >
                    {report.d8TeamRecognition || '—'}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
