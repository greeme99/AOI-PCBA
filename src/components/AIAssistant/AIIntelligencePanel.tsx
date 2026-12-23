import React, { useState } from 'react';
import {
  Sparkles,
  Bot,
  Send,
  AlertCircle,
  FileSpreadsheet,
  CheckCircle2,
  Cpu,
  Flame,
  X,
  RefreshCw,
} from 'lucide-react';
import { InspectionDefect, PCBComponent, PCBBoard, AIDefectDiagnosis, IPCClass, ThemeMode } from '../../types/aoi';
import { friendlyAiError } from '../../lib/aiError';

interface AIIntelligencePanelProps {
  board: PCBBoard;
  selectedDefect: InspectionDefect | null;
  selectedComponent: PCBComponent | null;
  ipcClass: IPCClass;
  onOpen8DReport: () => void;
  onClose?: () => void;
  themeMode?: ThemeMode;
}

export const AIIntelligencePanel: React.FC<AIIntelligencePanelProps> = ({
  board,
  selectedDefect,
  selectedComponent,
  ipcClass,
  onOpen8DReport,
  onClose,
  themeMode = 'dark',
}) => {
  const [activeTab, setActiveTab] = useState<'diagnosis' | 'chat'>('diagnosis');
  const [loadingDiagnosis, setLoadingDiagnosis] = useState(false);
  const [diagnosis, setDiagnosis] = useState<AIDefectDiagnosis | null>(null);
  // AI 호출 실패 시 이유. 값이 있으면 아래 진단은 예시라는 안내를 보여 준다.
  const [aiError, setAiError] = useState<string | null>(null);
  const isDark = themeMode === 'dark';

  // Chat state
  const [messages, setMessages] = useState<Array<{ role: 'user' | 'assistant'; content: string }>>([
    {
      role: 'assistant',
      content: `Hello! I am the AOI-PCBA Intelligence Assistant. I am monitoring ${board.model} on ${board.smtLine}. Ask me anything about SMT process root causes, IPC-A-610 standard compliance, reflow thermal profiles, or 3D optical inspection recipe tuning.`,
    },
  ]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);

  // Run AI Defect Analysis
  const handleRunDiagnosis = async () => {
    if (!selectedDefect) return;
    setLoadingDiagnosis(true);
    setAiError(null);

    try {
      const response = await fetch('/api/gemini/analyze-defect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          defect: selectedDefect,
          component: selectedComponent || { refDes: selectedDefect.refDes },
          pcbInfo: {
            model: board.model,
            smtLine: board.smtLine,
            side: board.side,
          },
          ipcClass,
        }),
      });

      const json = await response.json();
      if (json.success && json.data) {
        setDiagnosis(json.data);
      } else {
        throw new Error(json.error || 'Failed to diagnose defect');
      }
    } catch (err: any) {
      console.error(err);
      setAiError(friendlyAiError(err));
      // 예시 진단(AI 결과 아님): 결함의 IPC 조항과 권장 조치를 그대로 쓴다
      setDiagnosis({
        ipcVerdict: 'Defect (Reject)',
        ipcClause: selectedDefect.ipcClause || 'IPC-A-610H Clause 7.3 SMT Criteria',
        rootCauseSMT: {
          primaryStage:
            selectedDefect.type === 'SOLDER_BRIDGE'
              ? 'Solder Paste Printing'
              : selectedDefect.type === 'TOMBSTONE'
              ? 'Reflow Soldering'
              : 'Pick & Place Mounter',
          technicalReason: selectedDefect.description,
          contributingFactors: [
            '스퀴지 블레이드 마모(25,000회 초과)',
            '스텐실 하부 와이핑 주기가 너무 김',
            '2~3존 예열 승온 속도가 2.0°C/s 초과',
          ],
        },
        actionableCorrectiveActions: [
          ...(selectedDefect.suggestedAction ? [selectedDefect.suggestedAction] : []),
          '인쇄 3회마다 솔벤트·진공 자동 스텐실 와이핑을 실시하세요.',
          '스퀴지 각도(60°)와 압력(0.18~0.22 kg/cm)을 확인하세요.',
          '리플로우 소크 구간을 150~180°C에서 75~90초로 맞추세요.',
        ],
        opticalDetectionTuning: '솔더 브리지 대비를 높이려면 저각 청색 조명 강도를 85%로 올리세요.',
        riskAssessment: 'ICT(In-Circuit Test)에서 전기적 단락이 날 위험이 높습니다.',
        reworkInstruction: 'IPC-7711 3.3.1에 따라 No-Clean 젤 플럭스를 바르고 350°C 미세 인두와 구리 흡착 브레이드로 수정하세요.',
      });
    } finally {
      setLoadingDiagnosis(false);
    }
  };

  // Send Chat message
  const handleSendMessage = async () => {
    if (!chatInput.trim() || chatLoading) return;
    const userMsg = chatInput.trim();
    setChatInput('');
    const newMessages = [...messages, { role: 'user' as const, content: userMsg }];
    setMessages(newMessages);
    setChatLoading(true);

    try {
      const response = await fetch('/api/gemini/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: newMessages,
          context: {
            activeBoard: board.model,
            smtLine: board.smtLine,
            defectCount: board.defects.length,
            fpy: `${board.fpyAtInspection}%`,
          },
        }),
      });

      const json = await response.json();
      if (json.success && json.reply) {
        setMessages([...newMessages, { role: 'assistant', content: json.reply }]);
      } else {
        throw new Error(json.error || 'Failed to get response');
      }
    } catch (err: any) {
      setMessages([
        ...newMessages,
        {
          role: 'assistant',
          content: `(AI 연결 실패: ${friendlyAiError(err)} · 아래는 예시 답변입니다) ${board.model}의 다음 배치 전에 스텐실 개구부 Area Ratio(>= 0.66)와 마운터 노즐 진공 센서를 점검하세요.`,
        },
      ]);
    } finally {
      setChatLoading(false);
    }
  };

  return (
    <div
      id="ai-intelligence-panel"
      className={`h-full flex flex-col border-l transition-colors duration-200 ${
        isDark
          ? 'bg-[#1e293b] border-slate-700 text-slate-200'
          : 'bg-white border-slate-200 text-slate-700 shadow-xl'
      }`}
    >
      {/* Header */}
      <div
        className={`p-4 border-b flex items-center justify-between ${
          isDark ? 'border-slate-700 bg-slate-900/60' : 'border-slate-200 bg-slate-50'
        }`}
      >
        <div className="flex items-center space-x-2">
          <div className="p-1.5 bg-blue-600 rounded-lg text-white shadow-md shadow-blue-500/30">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h2 className={`font-bold text-sm flex items-center ${isDark ? 'text-white' : 'text-slate-900'}`}>
              AOI Intelligence & RCA
            </h2>
            <span className="text-[11px] text-blue-500 font-medium">Powered by Gemini 3.7 Flash</span>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          <button
            id="open-8d-report-btn"
            onClick={onOpen8DReport}
            className={`flex items-center space-x-1 px-2.5 py-1 rounded text-xs border transition-colors ${
              isDark
                ? 'bg-slate-800 hover:bg-slate-700 text-blue-400 border-slate-700'
                : 'bg-slate-100 hover:bg-slate-200 text-blue-600 border-slate-200'
            }`}
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>8D Report</span>
          </button>
          {onClose && (
            <button
              onClick={onClose}
              className={`p-1 rounded transition-colors ${
                isDark ? 'text-slate-400 hover:text-white' : 'text-slate-400 hover:text-slate-900'
              }`}
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className={`flex border-b text-xs ${isDark ? 'border-slate-700 bg-slate-900/30' : 'border-slate-200 bg-slate-50'}`}>
        <button
          onClick={() => setActiveTab('diagnosis')}
          className={`flex-1 py-2.5 text-center font-medium border-b-2 transition-colors ${
            activeTab === 'diagnosis'
              ? 'border-blue-500 text-blue-500 bg-blue-500/10 font-semibold'
              : isDark
              ? 'border-transparent text-slate-400 hover:text-slate-200'
              : 'border-transparent text-slate-500 hover:text-slate-900'
          }`}
        >
          Defect RCA & IPC Standard
        </button>
        <button
          onClick={() => setActiveTab('chat')}
          className={`flex-1 py-2.5 text-center font-medium border-b-2 transition-colors ${
            activeTab === 'chat'
              ? 'border-blue-500 text-blue-500 bg-blue-500/10 font-semibold'
              : isDark
              ? 'border-transparent text-slate-400 hover:text-slate-200'
              : 'border-transparent text-slate-500 hover:text-slate-900'
          }`}
        >
          SMT Process Copilot Chat
        </button>
      </div>

      {/* Tab 1: Defect RCA Diagnosis */}
      {activeTab === 'diagnosis' && (
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {selectedDefect ? (
            <div>
              {/* Target Defect Banner */}
              <div
                className={`p-3 rounded-lg border flex items-center justify-between mb-3 ${
                  isDark ? 'bg-slate-900/90 border-slate-700' : 'bg-slate-50 border-slate-200 shadow-2xs'
                }`}
              >
                <div>
                  <div className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Target Defect:</div>
                  <div className={`text-sm font-bold flex items-center space-x-2 ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>
                    <span className="text-blue-500 font-mono">{selectedDefect.refDes}</span>
                    <span>-</span>
                    <span>{selectedDefect.title}</span>
                  </div>
                </div>
                <button
                  id="run-ai-diagnosis-btn"
                  onClick={handleRunDiagnosis}
                  disabled={loadingDiagnosis}
                  className="flex items-center space-x-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-md text-xs font-semibold shadow transition-all disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingDiagnosis ? 'animate-spin' : ''}`} />
                  <span>{loadingDiagnosis ? 'Analyzing...' : 'Run Diagnostics'}</span>
                </button>
              </div>

              {diagnosis ? (
                <div className="space-y-3 text-xs">
                  {aiError && (
                    <div id="ai-fallback-notice" className="p-2.5 rounded-lg border border-amber-500/40 bg-amber-500/10 text-amber-600 text-[11px] font-semibold">
                      AI 연결 실패: {aiError}. 아래는 결함 설명·권장 조치를 바탕으로 한 예시 진단이며 AI 분석 결과가 아닙니다.
                    </div>
                  )}
                  {/* IPC Verdict Card */}
                  <div
                    className={`border p-3 rounded-lg ${
                      isDark ? 'bg-slate-900/70 border-slate-700' : 'bg-white border-slate-200 shadow-2xs'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <span className={`text-[11px] font-semibold uppercase tracking-wider ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                        IPC-A-610 Compliance Verdict
                      </span>
                      <span className="px-2 py-0.5 bg-red-500/10 text-red-500 border border-red-500/30 rounded font-semibold text-[11px]">
                        {diagnosis.ipcVerdict}
                      </span>
                    </div>
                    <div
                      className={`font-mono text-xs p-1.5 rounded border ${
                        isDark
                          ? 'text-amber-300 bg-slate-950 border-slate-800'
                          : 'text-amber-700 bg-amber-50 border-amber-200'
                      }`}
                    >
                      {diagnosis.ipcClause}
                    </div>
                  </div>

                  {/* SMT Root Cause Stage */}
                  <div
                    className={`border p-3 rounded-lg ${
                      isDark ? 'bg-slate-900/70 border-slate-700' : 'bg-white border-slate-200 shadow-2xs'
                    }`}
                  >
                    <div className={`text-[11px] font-semibold uppercase tracking-wider mb-2 flex items-center ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                      <Flame className="w-3.5 h-3.5 mr-1 text-rose-500" />
                      SMT Process Root Cause
                    </div>

                    <div
                      className={`p-2.5 rounded-md mb-2 border ${
                        isDark
                          ? 'bg-blue-950/30 border-blue-800/40'
                          : 'bg-blue-50/70 border-blue-200'
                      }`}
                    >
                      <div className="text-[11px] text-blue-500 font-bold mb-0.5">
                        Primary Stage: {diagnosis.rootCauseSMT.primaryStage}
                      </div>
                      <div className={`leading-relaxed text-[11px] ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                        {diagnosis.rootCauseSMT.technicalReason}
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className={`text-[11px] font-medium ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Contributing Factors:</div>
                      <ul className={`list-disc list-inside space-y-0.5 text-[11px] pl-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                        {diagnosis.rootCauseSMT.contributingFactors.map((factor, idx) => (
                          <li key={idx}>{factor}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  {/* Actionable Corrective Actions */}
                  <div
                    className={`border p-3 rounded-lg ${
                      isDark ? 'bg-slate-900/70 border-slate-700' : 'bg-white border-slate-200 shadow-2xs'
                    }`}
                  >
                    <div className={`text-[11px] font-semibold uppercase tracking-wider mb-2 flex items-center ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                      <CheckCircle2 className="w-3.5 h-3.5 mr-1 text-emerald-500" />
                      Recommended Corrective Actions
                    </div>
                    <div className="space-y-1.5">
                      {diagnosis.actionableCorrectiveActions.map((action, idx) => (
                        <div
                          key={idx}
                          className={`flex items-start space-x-2 p-2 rounded border text-[11px] ${
                            isDark
                              ? 'bg-slate-950 border-slate-800'
                              : 'bg-slate-50 border-slate-200'
                          }`}
                        >
                          <span className="bg-emerald-500/15 text-emerald-600 font-mono text-[10px] px-1.5 py-0.5 rounded border border-emerald-500/30 font-bold">
                            {idx + 1}
                          </span>
                          <span className={`leading-snug ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>{action}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Optical Recipe Tuning & Rework */}
                  <div className="grid grid-cols-1 gap-2">
                    <div
                      className={`border p-2.5 rounded-lg ${
                        isDark ? 'bg-slate-900/70 border-slate-700' : 'bg-white border-slate-200 shadow-2xs'
                      }`}
                    >
                      <div className="text-[11px] text-blue-500 font-semibold mb-1">
                        AOI Optical Parameter Tuning
                      </div>
                      <div className={`text-[11px] leading-relaxed ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                        {diagnosis.opticalDetectionTuning}
                      </div>
                    </div>

                    <div
                      className={`border p-2.5 rounded-lg ${
                        isDark ? 'bg-slate-900/70 border-slate-700' : 'bg-white border-slate-200 shadow-2xs'
                      }`}
                    >
                      <div className="text-[11px] text-amber-500 font-semibold mb-1">
                        IPC-7711 Approved Rework Procedure
                      </div>
                      <div className={`text-[11px] leading-relaxed ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                        {diagnosis.reworkInstruction}
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div
                  className={`p-8 text-center border rounded-lg space-y-3 ${
                    isDark ? 'bg-slate-900/40 border-slate-800' : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <Cpu className="w-10 h-10 text-blue-500 mx-auto opacity-70" />
                  <div className={`text-sm font-semibold ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                    Ready for Deep SMT Diagnostics
                  </div>
                  <p className={`text-xs max-w-xs mx-auto ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    Click &quot;Run Diagnostics&quot; above to have Gemini AI analyze the 3D optical measurements against IPC-A-610 Class 3 criteria.
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="h-64 flex flex-col items-center justify-center space-y-2 text-center p-4">
              <AlertCircle className="w-8 h-8 text-slate-400" />
              <div className={`text-sm font-medium ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>No Defect Selected</div>
              <div className={`text-xs ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>
                판정 목록에서 결함 카드를 고르거나, PCB 화면의 주황·빨강 박스를 누르세요.
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Interactive Chat Copilot */}
      {activeTab === 'chat' && (
        <div className="flex-1 flex flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto p-4 space-y-3 text-xs">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-lg p-3 leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-blue-600 text-white rounded-br-none shadow-md'
                      : isDark
                      ? 'bg-slate-900 border border-slate-700 text-slate-200 rounded-bl-none shadow-sm'
                      : 'bg-slate-100 border border-slate-200 text-slate-800 rounded-bl-none shadow-2xs'
                  }`}
                >
                  <div className={`text-[10px] font-semibold mb-1 flex items-center ${
                    m.role === 'user' ? 'text-blue-200' : isDark ? 'text-slate-400' : 'text-slate-500'
                  }`}>
                    {m.role === 'user' ? (
                      'QC Engineer'
                    ) : (
                      <>
                        <Bot className="w-3 h-3 mr-1 text-blue-500" /> AOI Intelligence
                      </>
                    )}
                  </div>
                  <div className="whitespace-pre-wrap">{m.content}</div>
                </div>
              </div>
            ))}
            {chatLoading && (
              <div className="flex justify-start">
                <div className={`border rounded-lg p-3 flex items-center space-x-2 ${
                  isDark ? 'bg-slate-900 border-slate-700 text-slate-400' : 'bg-slate-100 border-slate-200 text-slate-600'
                }`}>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin text-blue-500" />
                  <span>SMT 도메인 규칙을 찾아 분석 중...</span>
                </div>
              </div>
            )}
          </div>

          {/* Chat Input Bar */}
          <div
            className={`p-3 border-t ${
              isDark ? 'border-slate-700 bg-slate-900/80' : 'border-slate-200 bg-slate-50'
            }`}
          >
            <div className="flex items-center space-x-2">
              <input
                id="aoi-chat-input"
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                placeholder="스텐실 인쇄, 툼스톤, 리플로우 프로파일, IPC 기준 등을 물어보세요..."
                className={`flex-1 rounded-lg px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 transition-colors ${
                  isDark
                    ? 'bg-slate-800 border border-slate-700 text-slate-100 placeholder-slate-500'
                    : 'bg-white border border-slate-300 text-slate-800 placeholder-slate-400'
                }`}
              />
              <button
                id="aoi-chat-send-btn"
                onClick={handleSendMessage}
                disabled={chatLoading || !chatInput.trim()}
                className="p-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition-colors disabled:opacity-50 shadow"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
