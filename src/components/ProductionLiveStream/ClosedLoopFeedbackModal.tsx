import React, { useState } from 'react';
import {
  Zap,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  Send,
  RefreshCw,
  Cpu,
  Flame,
  Layers,
  X,
  Radio,
  Sliders,
  Check,
} from 'lucide-react';
import { ThemeMode, SMTLineStatus, PCBBoard } from '../../types/aoi';
import { usePdMStore } from '../../stores/usePdMStore';
import { closedLoopPlan, offsetsToSend, type PlanItem } from '../../lib/closedLoop';

const MACHINES = [
  { key: 'printer', title: '1. Screen Printer (SPI Closed-Loop)', sub: '인쇄 압력·정렬·스텐실 청소 주기를 보정합니다.', Icon: Layers, color: 'text-cyan-500', equipment: 'DEK-Horizon-01' },
  { key: 'mounter', title: '2. Pick & Place Mounter', sub: '부품 실장 X/Y 위치를 보정하고 노즐 상태를 확인합니다.', Icon: Cpu, color: 'text-blue-500', equipment: 'Mounter-01' },
  { key: 'reflow', title: '3. Reflow Oven Zones', sub: '존 온도를 보정하고 히터·팬 이상을 확인합니다.', Icon: Flame, color: 'text-amber-500', equipment: 'Reflow-Oven-01' },
] as const;
const KIND_LABEL: Record<PlanItem['kind'], string> = { offset: '보정값', maintenance: '정비 먼저', manual: '사람 확인' };
const KIND_STYLE: Record<PlanItem['kind'], string> = {
  offset: 'bg-cyan-500/15 text-cyan-400',
  maintenance: 'bg-rose-500/15 text-rose-400',
  manual: 'bg-amber-500/15 text-amber-400',
};

interface ClosedLoopFeedbackModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeLine: SMTLineStatus;
  currentBoard: PCBBoard;
  themeMode?: ThemeMode;
}

export const ClosedLoopFeedbackModal: React.FC<ClosedLoopFeedbackModalProps> = ({
  isOpen,
  onClose,
  activeLine,
  currentBoard,
  themeMode = 'dark',
}) => {
  const [isTransmitting, setIsTransmitting] = useState(false);
  const [transmitted, setTransmitted] = useState(false);
  const isDark = themeMode === 'dark';
  // 3.4 PdM과 같은 설비 상태를 쓴다. PdM에서 정비를 마치면 "정비 먼저" 항목이 여기서도 빠진다.
  const nozzles = usePdMStore((s) => s.nozzles);
  const zones = usePdMStore((s) => s.zones);
  const squeegee = usePdMStore((s) => s.squeegee);

  if (!isOpen) return null;

  const plan = closedLoopPlan(currentBoard, nozzles, zones, squeegee);
  const offsetCount = offsetsToSend(plan).length;
  const maintenanceCount = plan.filter((p) => p.kind === 'maintenance').length;

  const handleTransmit = () => {
    setIsTransmitting(true);
    setTimeout(() => {
      setIsTransmitting(false);
      setTransmitted(true);
      setTimeout(() => setTransmitted(false), 3500);
    }, 1200);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-in fade-in duration-200">
      <div
        className={`w-full max-w-4xl max-h-[90vh] rounded-2xl border shadow-2xl flex flex-col overflow-hidden transition-colors ${
          isDark
            ? 'bg-[#0f172a] border-slate-700 text-slate-200'
            : 'bg-white border-slate-200 text-slate-800'
        }`}
      >
        {/* Header */}
        <div
          className={`p-4 border-b flex items-center justify-between ${
            isDark ? 'bg-slate-900/90 border-slate-800' : 'bg-slate-50 border-slate-200'
          }`}
        >
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-500">
              <Zap className="w-4 h-4 text-blue-400 animate-pulse" />
            </div>
            <div>
              <h2 className={`font-bold text-sm ${isDark ? 'text-white' : 'text-slate-900'}`}>
                SMT Closed-Loop M2M Feedback & Auto-Correction Center
              </h2>
              <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                IPC-CFX-2591 & SECS/GEM Real-time Feedforward & Feedback Offset Control
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <span
              className={`text-[11px] font-mono px-2.5 py-1 rounded-full border font-semibold flex items-center space-x-1.5 ${
                isDark
                  ? 'bg-emerald-950/40 border-emerald-800/50 text-emerald-400'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-700'
              }`}
            >
              <Radio className="w-3 h-3 text-emerald-500 animate-pulse" />
              <span>CFX LIVE M2M CONNECTED</span>
            </span>

            <button
              onClick={onClose}
              className={`p-1.5 rounded-lg border transition-colors ${
                isDark
                  ? 'hover:bg-slate-800 text-slate-400 hover:text-white border-slate-800'
                  : 'hover:bg-slate-100 text-slate-500 hover:text-slate-900 border-slate-200'
              }`}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
          {/* Target Line Info Card */}
          <div
            className={`p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-3 ${
              isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-slate-50 border-slate-200'
            }`}
          >
            <div>
              <div className="font-semibold text-blue-500">{activeLine.name}</div>
              <div className={`text-[11px] mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                Active Board: <strong className={isDark ? 'text-slate-200' : 'text-slate-800'}>{currentBoard.model}</strong> ({currentBoard.barcode})
              </div>
            </div>

            <div className="flex items-center space-x-3 text-[11px] font-mono">
              <div>FPY: <strong className="text-emerald-500">{activeLine.fpy}%</strong></div>
              <div className={isDark ? 'text-slate-700' : 'text-slate-300'}>|</div>
              <div>Tact: <strong className="text-blue-500">{activeLine.tactTime}s</strong></div>
              <div className={isDark ? 'text-slate-700' : 'text-slate-300'}>|</div>
              <div>Defects: <strong className="text-amber-500">{currentBoard.defects.length} items</strong></div>
            </div>
          </div>

          {/* 3 Machine Feedback Columns: 지금 보드 결함 + 3.4 PdM 설비 상태로 계산 */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {MACHINES.map(({ key, title, sub, Icon, color, equipment }) => {
              const rows = plan.filter((p) => p.machine === key);
              return (
                <div
                  key={key}
                  className={`p-4 rounded-xl border flex flex-col justify-between space-y-3 ${
                    isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200 shadow-2xs'
                  }`}
                >
                  <div>
                    <div className="flex items-center space-x-2 mb-2">
                      <Icon className={`w-4 h-4 ${color}`} />
                      <h3 className={`font-bold text-xs ${isDark ? 'text-white' : 'text-slate-900'}`}>{title}</h3>
                    </div>
                    <p className={`text-[11px] leading-relaxed mb-3 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>{sub}</p>
                    <div className="space-y-2 text-[11px]">
                      {rows.length === 0 && (
                        <div className={`p-2 rounded border ${isDark ? 'bg-slate-950 border-slate-800/80 text-slate-400' : 'bg-slate-50 border-slate-200 text-slate-500'}`}>
                          이 보드 결함에서 나온 보정값이 없습니다.
                        </div>
                      )}
                      {rows.map((r, i) => (
                        <div key={i} className={`p-2 rounded border ${isDark ? 'bg-slate-950 border-slate-800/80' : 'bg-slate-50 border-slate-200'}`}>
                          <div className="flex items-center justify-between gap-2">
                            <span className={isDark ? 'text-slate-300' : 'text-slate-700'}>{r.target}</span>
                            <span className={`text-[10px] font-bold px-1.5 rounded ${KIND_STYLE[r.kind]}`}>{KIND_LABEL[r.kind]}</span>
                          </div>
                          <div className={`font-mono font-bold mt-0.5 ${r.kind === 'offset' ? 'text-cyan-400' : r.kind === 'maintenance' ? 'text-rose-400' : 'text-amber-400'}`}>{r.value}</div>
                          <div className={`mt-0.5 ${isDark ? 'text-slate-500' : 'text-slate-500'}`}>{r.reason}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="pt-2 border-t border-slate-800/60 flex items-center justify-end text-[10px]">
                    <span className="font-mono text-slate-500">{equipment}</span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Success Banner */}
          {transmitted && (
            <div className="p-3 bg-emerald-500/15 border border-emerald-500/40 rounded-xl flex items-center space-x-2 text-emerald-400 text-xs font-semibold animate-in fade-in duration-200">
              <Check className="w-4 h-4 text-emerald-400" />
              <span>
                보정값 {offsetCount}건을 보냈습니다(데모: 실제 설비 연동은 없습니다). 정비 항목 {maintenanceCount}건은 보정과 별도로 처리해야 합니다.
              </span>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div
          className={`p-4 border-t flex items-center justify-between ${
            isDark ? 'bg-slate-900/90 border-slate-800' : 'bg-slate-50 border-slate-200'
          }`}
        >
          <span className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
            Standard: <strong>IPC-CFX-2591 / SEMI E5 (SECS-II) / SEMI E37 (HSMS)</strong>
          </span>

          <div className="flex items-center space-x-2">
            <button
              onClick={onClose}
              className={`px-4 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                isDark
                  ? 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
              }`}
            >
              Close
            </button>

            <button
              id="transmit-cfx-btn"
              onClick={handleTransmit}
              disabled={isTransmitting || offsetCount === 0}
              className="flex items-center space-x-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-lg text-xs font-bold shadow-md shadow-blue-500/20 transition-all cursor-pointer"
            >
              {isTransmitting ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Transmitting CFX Offsets...</span>
                </>
              ) : (
                <>
                  <Send className="w-3.5 h-3.5" />
                  <span>보정값 {offsetCount}건 보내기 (Transmit)</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
