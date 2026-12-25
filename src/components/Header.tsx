import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Menu,
  ShieldCheck,
  Sparkles,
  Sun,
  Moon,
  Maximize,
  Minimize,
  MapPin,
  ChevronDown,
  Bell,
  Settings,
  RotateCcw,
  ClipboardList,
} from 'lucide-react';
import { IPCClass } from '../types/aoi';
import { useUIStore } from '../stores/useUIStore';
import { useInspectionStore } from '../stores/useInspectionStore';
import { boardOptions } from '../lib/boards';
import { viewTitle, shortLineName, headerNotices } from '../lib/header';
import { usePdMStore } from '../stores/usePdMStore';
import { useModalStore } from '../stores/useModalStore';
import { openAlerts } from '../lib/pdm';

type OpenMenu = 'context' | 'bell' | 'settings' | null;

const IPC_OPTIONS: { value: IPCClass; label: string }[] = [
  { value: 'Class 3 (High Reliability / Automotive)' as IPCClass, label: 'Class 3' },
  { value: 'Class 2 (Dedicated Service)' as IPCClass, label: 'Class 2' },
  { value: 'Class 1 (General Electronic)' as IPCClass, label: 'Class 1' },
  { value: 'Class 1 (General Electronic)' as IPCClass, label: 'Class 1' },
];

// 헤더 구성(벤치마킹 반영): 왼쪽 = 화면 이름 + 지금 보는 대상(Line·PCB·IPC Class),
// 오른쪽 = 알림 종, AI, 설정(테마·전체화면·데모 초기화)
export const Header: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const themeMode = useUIStore((s) => s.themeMode);
  const toggleTheme = useUIStore((s) => s.toggleTheme);
  const setMobileSidebarOpen = useUIStore((s) => s.setMobileSidebarOpen);
  const isAiPanelOpen = useUIStore((s) => s.isAiPanelOpen);
  const toggleAiPanel = useUIStore((s) => s.toggleAiPanel);

  const lines = useInspectionStore((s) => s.smtLines);
  const activeLine = useInspectionStore((s) => s.getActiveLine());
  const currentBoard = useInspectionStore((s) => s.getCurrentBoard());
  const boards = useInspectionStore((s) => s.boards);
  const currentModelKey = useInspectionStore((s) => s.currentModelKey);
  const ipcClass = useInspectionStore((s) => s.ipcClass);
  const setIpcClass = useInspectionStore((s) => s.setIpcClass);
  const resetDemoData = useInspectionStore((s) => s.resetDemoData);
  const pdmAlerts = usePdMStore((s) => s.alerts);
  const nozzles = usePdMStore((s) => s.nozzles);
  const zones = usePdMStore((s) => s.zones);
  const squeegee = usePdMStore((s) => s.squeegee);
  const resetEquipment = usePdMStore((s) => s.resetEquipment);
  const openModal = useModalStore((s) => s.open);

  const isDark = themeMode === 'dark';
  const [openMenu, setOpenMenu] = useState<OpenMenu>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const onFs = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  // 바깥을 누르면 열린 메뉴를 닫는다
  useEffect(() => {
    if (!openMenu) return;
    const onDown = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) setOpenMenu(null);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [openMenu]);

  const toggleMenu = (m: OpenMenu) => setOpenMenu((cur) => (cur === m ? null : m));

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
      else if (document.exitFullscreen) await document.exitFullscreen();
    } catch (err) {
      console.error('Error attempting to toggle fullscreen:', err);
    }
  };

  const setParam = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    next.set(key, value);
    setSearchParams(next);
  };

  const modelValue = boards[currentModelKey] ? currentModelKey : currentBoard.model;
  // 정비를 마친 설비의 경보는 종에서 빠진다(3.4 PdM과 같은 설비 상태)
  const notices = headerNotices(currentBoard.defects, openAlerts(pdmAlerts, { nozzles, zones, squeegee }));
  const hasCritical = notices.some((n) => n.severity === 'CRITICAL');

  const popover = `absolute top-full mt-2 z-50 rounded-lg border shadow-xl p-3 text-xs ${
    isDark ? 'bg-slate-800 border-slate-700 text-slate-200' : 'bg-white border-slate-200 text-slate-700'
  }`;
  const selectCls = `w-full text-xs rounded-md px-2 py-1.5 font-semibold focus:outline-none focus:ring-1 focus:ring-blue-500 ${
    isDark ? 'bg-slate-900 border border-slate-700 text-slate-100' : 'bg-slate-50 border border-slate-200 text-slate-800'
  }`;
  const iconBtn = `relative flex items-center justify-center p-1.5 rounded-lg border transition-all ${
    isDark
      ? 'bg-slate-800 border-slate-700 text-slate-300 hover:text-white hover:bg-slate-700'
      : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50'
  }`;
  const menuRow = `w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-left ${
    isDark ? 'hover:bg-slate-700' : 'hover:bg-slate-100'
  }`;
  const labelCls = isDark ? 'text-slate-400' : 'text-slate-500';

  return (
    <header
      id="sleek-header"
      ref={headerRef}
      className={`h-14 border-b flex items-center justify-between gap-2 px-3 sm:px-5 select-none shrink-0 transition-colors duration-200 ${
        isDark ? 'bg-[#1e293b] border-slate-700 text-slate-200' : 'bg-white border-slate-200 text-slate-700 shadow-xs'
      }`}
    >
      {/* 왼쪽: 메뉴(모바일) · 화면 이름 · 지금 보는 대상 */}
      <div className="flex items-center gap-2 min-w-0">
        <button
          type="button"
          onClick={() => setMobileSidebarOpen(true)}
          className={`lg:hidden ${iconBtn}`}
          title="전체 메뉴 열기"
          aria-label="전체 메뉴 열기"
        >
          <Menu className="w-4 h-4" />
        </button>

        <h1 id="header-view-title" className={`font-semibold text-sm truncate hidden sm:block ${isDark ? 'text-white' : 'text-slate-900'}`}>
          {viewTitle(location.pathname)}
        </h1>

        {/* 컨텍스트 칩: Line · PCB (휴대폰에서도 늘 보임) */}
        <div className="relative min-w-0">
          <button
            id="header-context-chip"
            type="button"
            onClick={() => toggleMenu('context')}
            aria-expanded={openMenu === 'context'}
            title="라인과 PCB 바꾸기"
            className={`flex items-center gap-1 max-w-full px-2 py-1 rounded-md border text-xs font-semibold transition-colors ${
              isDark
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/20'
                : 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
            }`}
          >
            <MapPin className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">
              {shortLineName(activeLine.name)} · <span className="font-mono">{currentBoard.model}</span>
            </span>
            <ChevronDown className="w-3 h-3 shrink-0" />
          </button>
          {openMenu === 'context' && (
            <div className={`${popover} left-0 w-72 max-w-[85vw] space-y-3`}>
              <label className="block space-y-1">
                <span className={labelCls}>Line</span>
                <select id="header-line-select" value={activeLine.id} onChange={(e) => setParam('line', e.target.value)} className={selectCls}>
                  {lines.map((l) => (
                    <option key={l.id} value={l.id}>{l.name}</option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1">
                <span className={labelCls}>PCB</span>
                <select id="header-pcb-select" value={modelValue} onChange={(e) => setParam('model', e.target.value)} className={`${selectCls} font-mono`}>
                  {boardOptions(boards).map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </label>
              {/* 휴대폰에서는 IPC Class도 여기서 바꾼다 */}
              <label className="block space-y-1 sm:hidden">
                <span className={labelCls}>IPC 판정 기준</span>
                <select value={ipcClass} onChange={(e) => setIpcClass(e.target.value as IPCClass)} className={selectCls}>
                  {IPC_OPTIONS.map((o) => (
                    <option key={o.label} value={o.value}>IPC {o.label}</option>
                  ))}
                </select>
              </label>
            </div>
          )}
        </div>

        {/* IPC Class: 이 보드를 어떤 기준으로 판정하는지 */}
        <div
          className={`hidden sm:flex items-center gap-1 px-2 py-1 rounded-md border text-xs shrink-0 ${
            isDark ? 'bg-slate-800/80 border-slate-700 text-slate-300' : 'bg-slate-100 border-slate-200 text-slate-700'
          }`}
          title="IPC-A-610 판정 기준"
        >
          <ShieldCheck className="w-3.5 h-3.5 text-blue-500" />
          <select
            id="header-ipc-class"
            value={ipcClass}
            onChange={(e) => setIpcClass(e.target.value as IPCClass)}
            className="bg-transparent text-xs focus:outline-none cursor-pointer font-medium"
            aria-label="IPC 판정 기준"
          >
            {IPC_OPTIONS.map((o) => (
              <option key={o.label} value={o.value}>{o.label}</option>
            ))}
          </select>
        </div>
      </div>

      {/* 오른쪽: 알림 · AI · 설정 */}
      <div className="flex items-center gap-2 shrink-0">
        <div className="relative">
          <button
            id="header-bell"
            type="button"
            onClick={() => toggleMenu('bell')}
            className={iconBtn}
            title="알림"
            aria-label={`알림 ${notices.length}건`}
            aria-expanded={openMenu === 'bell'}
          >
            <Bell className="w-4 h-4" />
            {notices.length > 0 && (
              <span
                className={`absolute -top-1.5 -right-1.5 min-w-[16px] h-4 px-1 rounded-full text-[10px] font-bold text-white flex items-center justify-center ${
                  hasCritical ? 'bg-rose-500' : 'bg-amber-500'
                }`}
              >
                {notices.length}
              </span>
            )}
          </button>
          {openMenu === 'bell' && (
            <div className={`${popover} right-0 w-80 max-w-[85vw]`}>
              <div className={`mb-2 font-semibold ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>알림 {notices.length}건</div>
              {notices.length === 0 ? (
                <p className={labelCls}>처리할 알림이 없습니다.</p>
              ) : (
                <ul className="space-y-1">
                  {notices.map((n) => (
                    <li key={n.id}>
                      <button
                        type="button"
                        className={`${menuRow} items-start`}
                        onClick={() => {
                          navigate({ pathname: n.path, search: location.search });
                          setOpenMenu(null);
                        }}
                      >
                        <span className={`mt-1 w-2 h-2 rounded-full shrink-0 ${n.severity === 'CRITICAL' ? 'bg-rose-500' : 'bg-amber-500'}`} />
                        <span className="leading-snug">{n.text}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        <button
          onClick={toggleAiPanel}
          className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold transition-all ${
            isAiPanelOpen
              ? 'bg-violet-600 text-white'
              : isDark
              ? 'bg-slate-800 hover:bg-slate-700 text-violet-400 border border-slate-700'
              : 'bg-slate-100 hover:bg-slate-200 text-violet-600 border border-slate-200'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>AI</span>
        </button>

        <div className="relative">
          <button
            id="header-settings"
            type="button"
            onClick={() => toggleMenu('settings')}
            className={iconBtn}
            title="화면 설정"
            aria-label="화면 설정"
            aria-expanded={openMenu === 'settings'}
          >
            <Settings className="w-4 h-4" />
          </button>
          {openMenu === 'settings' && (
            <div className={`${popover} right-0 w-56`}>
              <button
                id="header-theme-toggle"
                type="button"
                className={menuRow}
                onClick={() => {
                  toggleTheme();
                  setOpenMenu(null);
                }}
              >
                {isDark ? <Sun className="w-4 h-4 text-amber-500" /> : <Moon className="w-4 h-4 text-blue-500" />}
                <span>{isDark ? '라이트 모드로' : '다크 모드로'}</span>
              </button>
              <button
                type="button"
                className={`${menuRow} hidden sm:flex`}
                onClick={() => {
                  toggleFullscreen();
                  setOpenMenu(null);
                }}
              >
                {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
                <span>{isFullscreen ? '전체 화면 끄기 (ESC)' : '전체 화면'}</span>
              </button>
              <button
                id="header-shift-handover"
                type="button"
                className={menuRow}
                onClick={() => {
                  setOpenMenu(null);
                  openModal('shift-handover');
                }}
              >
                <ClipboardList className="w-4 h-4 text-cyan-500" />
                <span>교대 인계 요약</span>
              </button>
              <div className={`my-1 border-t ${isDark ? 'border-slate-700' : 'border-slate-200'}`} />
              <button
                id="btn-reset-demo"
                type="button"
                className={menuRow}
                title="판정·레시피·가져온 보드·설비 정비 기록을 데모 초기 상태로 되돌립니다"
                onClick={() => {
                  setOpenMenu(null);
                  if (window.confirm('판정 결과, 레시피 변경, 가져온 보드, 설비 정비 기록을 모두 처음 데모 상태로 되돌릴까요?')) {
                    resetDemoData();
                    resetEquipment();
                  }
                }}
              >
                <RotateCcw className="w-4 h-4 text-rose-500" />
                <span>Reset Demo Data</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
