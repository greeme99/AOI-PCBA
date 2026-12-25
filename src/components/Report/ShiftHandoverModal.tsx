import React, { useState } from 'react';
import { ClipboardList, Copy, Download, X, Check } from 'lucide-react';
import type { PCBBoard, SMTLineStatus, ThemeMode } from '../../types/aoi';
import { usePdMStore } from '../../stores/usePdMStore';
import { buildHandover, handoverText } from '../../lib/handover';
import { nowStamp } from '../../lib/pdm';

interface ShiftHandoverModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentBoard: PCBBoard;
  activeLine: SMTLineStatus;
  themeMode?: ThemeMode;
}

// 교대 인계 요약: 보드 판정, 열린 설비 경보, 이번 정비, 다음 교대 할 일을 한 장으로 보여 주고 평문으로 복사·저장한다.
export const ShiftHandoverModal: React.FC<ShiftHandoverModalProps> = ({ isOpen, onClose, currentBoard, activeLine, themeMode = 'dark' }) => {
  const nozzles = usePdMStore((s) => s.nozzles);
  const zones = usePdMStore((s) => s.zones);
  const squeegee = usePdMStore((s) => s.squeegee);
  const alerts = usePdMStore((s) => s.alerts);
  const log = usePdMStore((s) => s.log);
  const [copied, setCopied] = useState(false);
  const isDark = themeMode === 'dark';

  if (!isOpen) return null;

  const h = buildHandover(currentBoard, activeLine.name, { nozzles, zones, squeegee }, alerts, log);
  const at = nowStamp();
  const text = handoverText(h, at);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      window.prompt('복사가 막혀 있어요. 아래 글을 직접 복사하세요.', text);
    }
  };

  const download = () => {
    const a = document.createElement('a');
    a.href = 'data:text/plain;charset=utf-8,' + encodeURIComponent(text);
    a.download = `Shift_Handover_${at.replace(/[: ]/g, '-')}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const card = `p-3.5 rounded-xl border ${isDark ? 'bg-slate-900/60 border-slate-700' : 'bg-slate-50 border-slate-200'}`;
  const muted = isDark ? 'text-slate-400' : 'text-slate-500';
  const statusColor = h.board.status === 'PASS' ? 'text-emerald-500' : h.board.status === 'WARNING' ? 'text-amber-500' : 'text-rose-500';
  const healthColor = h.health.label === '즉시 정비 필요' ? 'text-rose-500' : h.health.label === '주의' ? 'text-amber-500' : 'text-emerald-500';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div
        id="shift-handover-modal"
        role="dialog"
        aria-label="교대 인계 요약"
        className={`border rounded-xl w-full max-w-2xl max-h-[90vh] shadow-2xl overflow-hidden flex flex-col ${
          isDark ? 'bg-[#1e293b] border-slate-700 text-slate-200' : 'bg-white border-slate-200 text-slate-800'
        }`}
      >
        <div className={`p-4 border-b flex items-center justify-between ${isDark ? 'border-slate-700 bg-slate-900' : 'border-slate-200 bg-slate-50'}`}>
          <div className="flex items-center space-x-2">
            <div className="p-2 bg-cyan-600 rounded-lg text-white">
              <ClipboardList className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold">교대 인계 요약 (Shift Handover)</h2>
              <p className={`text-xs ${muted}`}>{at} 기준 · {h.board.line}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="닫기" className={`p-1.5 rounded-lg ${isDark ? 'hover:bg-slate-800' : 'hover:bg-slate-200'}`}>
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 space-y-3 overflow-y-auto text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className={card} id="handover-board">
              <div className={`font-semibold mb-1 ${muted}`}>지금 보드</div>
              <div className="font-bold">{h.board.model}</div>
              <div className={`font-mono ${muted}`}>{h.board.barcode}</div>
              <div className="mt-1">
                판정 <strong className={statusColor}>{h.board.status}</strong> · 남은 결함 <strong>{h.board.active}</strong>/{h.board.total}건
              </div>
            </div>
            <div className={card} id="handover-health">
              <div className={`font-semibold mb-1 ${muted}`}>설비 건전도</div>
              <div className={`text-lg font-bold font-mono ${healthColor}`}>{h.health.pct}%</div>
              <div>
                정상 설비 {h.health.normal}/{h.health.total} · <strong className={healthColor}>{h.health.label}</strong>
              </div>
            </div>
          </div>

          <div className={card} id="handover-todo">
            <div className="font-bold mb-1.5">다음 교대 할 일 {h.todo.length}건</div>
            {h.todo.length === 0 ? (
              <p className="text-emerald-500">인계할 미결 사항이 없습니다.</p>
            ) : (
              <ol className="list-decimal pl-4 space-y-1">
                {h.todo.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ol>
            )}
          </div>

          <div className={card} id="handover-alerts">
            <div className="font-bold mb-1.5">열린 설비 경보 {h.alerts.length}건</div>
            {h.alerts.length === 0 ? (
              <p className={muted}>조치가 필요한 설비 경보가 없습니다.</p>
            ) : (
              <ul className="space-y-1">
                {h.alerts.map((a) => (
                  <li key={a.id}>
                    <span className={a.severity === 'CRITICAL' ? 'text-rose-500 font-bold' : 'text-amber-500 font-bold'}>[{a.severity}]</span> {a.title} · 남은 수명{' '}
                    {a.rul}h · 정비 오더 {a.workOrder ? '발령됨' : '미발령'}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className={card} id="handover-maintenance">
            <div className="font-bold mb-1.5">이번 정비 {h.maintenance.length}건</div>
            {h.maintenance.length === 0 ? (
              <p className={muted}>기록된 정비가 없습니다. 3.4 PdM에서 세척·교체·점검 완료를 누르면 여기에 남습니다.</p>
            ) : (
              <ul className="space-y-1">
                {h.maintenance.map((m) => (
                  <li key={m.id}>
                    <span className={`font-mono ${muted}`}>{m.at}</span> <strong>{m.target}</strong> {m.action} → {m.after}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className={`p-3 border-t flex flex-wrap justify-end gap-2 ${isDark ? 'border-slate-700 bg-slate-900' : 'border-slate-200 bg-slate-50'}`}>
          <button
            type="button"
            id="btn-handover-copy"
            onClick={copy}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? '복사했습니다' : '텍스트 복사'}</span>
          </button>
          <button
            type="button"
            id="btn-handover-download"
            onClick={download}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold ${isDark ? 'bg-slate-800 hover:bg-slate-700' : 'bg-slate-200 hover:bg-slate-300'}`}
          >
            <Download className="w-3.5 h-3.5" />
            <span>.txt 저장</span>
          </button>
        </div>
      </div>
    </div>
  );
};
