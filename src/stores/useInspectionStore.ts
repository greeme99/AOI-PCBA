import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  PCBBoard,
  PCBComponent,
  InspectionDefect,
  LightingMode,
  CameraAngle,
  ReviewStatus,
  IPCClass,
  InspectionRecipe,
  SMTLineStatus,
} from '../types/aoi';
import {
  INITIAL_SMT_LINES,
  SAMPLE_BOARDS,
  INITIAL_RECIPES,
} from '../mock/pcbData';
import { boardStatusFromDefects, completeScan, syncBoardStatuses } from '../lib/boards';
import { syncLearningDb } from '../lib/learningSync';
import { learningMetrics } from '../lib/defects';
import { classOf } from '../lib/ipcClass';

interface InspectionState {
  // --- Line & Board ---
  smtLines: SMTLineStatus[];
  activeLineId: string;
  boards: Record<string, PCBBoard>;
  currentModelKey: string;
  selectedDefect: InspectionDefect | null;
  selectedComponent: PCBComponent | null;

  // --- Optical Controls ---
  lightingMode: LightingMode;
  cameraAngle: CameraAngle;
  showSilkscreen: boolean;
  showTraces: boolean;
  showPads: boolean;
  showDefectOverlay: boolean;
  show3DHeightMap: boolean;
  isPanelMode: boolean;
  zoomLevel: number;

  // --- Scan ---
  isScanning: boolean;
  scanProgress: number;

  // --- Standards & Recipes ---
  ipcClass: IPCClass;
  recipes: Record<string, InspectionRecipe>;

  // --- Toast ---
  learningSyncToast: { show: boolean; text: string; subText: string; failed?: boolean } | null;

  // --- Computed Getters (functions) ---
  getCurrentBoard: () => PCBBoard;
  getActiveLine: () => SMTLineStatus;
  getCurrentRecipe: () => InspectionRecipe;

  // --- Actions ---
  selectLine: (lineId: string) => void;
  selectModel: (modelKey: string) => void;
  setSelectedDefect: (defect: InspectionDefect | null) => void;
  setSelectedComponent: (component: PCBComponent | null) => void;
  setLightingMode: (mode: LightingMode) => void;
  setCameraAngle: (angle: CameraAngle) => void;
  setShowSilkscreen: (show: boolean) => void;
  setShowTraces: (show: boolean) => void;
  setShowPads: (show: boolean) => void;
  setShowDefectOverlay: (show: boolean) => void;
  setShow3DHeightMap: (show: boolean) => void;
  setIsPanelMode: (mode: boolean) => void;
  setZoomLevel: (level: number) => void;
  setIpcClass: (cls: IPCClass) => void;
  triggerScan: () => void;
  updateDefectStatus: (defectId: string, status: ReviewStatus, comment?: string) => void;
  saveRecipe: (recipe: InspectionRecipe) => void;
  importBoard: (board: PCBBoard) => void;
  importSmartphoneBoard: (board: PCBBoard) => void;
  applyAutoRecipe: (recipe: InspectionRecipe) => void;
  setLearningSyncToast: (toast: { show: boolean; text: string; subText: string; failed?: boolean } | null) => void;
  resetDemoData: () => void;
}

export const useInspectionStore = create<InspectionState>()(
  persist(
    (set, get) => ({
      // --- Initial State ---
      smtLines: INITIAL_SMT_LINES,
      activeLineId: 'LINE-01',
      boards: SAMPLE_BOARDS,
      currentModelKey: 'ECU-2026-AUTO',
      selectedDefect: SAMPLE_BOARDS['ECU-2026-AUTO'].defects[0] || null,
      selectedComponent: SAMPLE_BOARDS['ECU-2026-AUTO'].components[0] || null,

      lightingMode: 'COMPOSITE_RGB',
      cameraAngle: 'TOP_COAXIAL',
      showSilkscreen: true,
      showTraces: true,
      showPads: true,
      showDefectOverlay: true,
      show3DHeightMap: false,
      isPanelMode: false,
      zoomLevel: 1.0,

      isScanning: false,
      scanProgress: 0,

      ipcClass: classOf(INITIAL_RECIPES, 'ECU-2026-AUTO'),
      recipes: INITIAL_RECIPES,

      learningSyncToast: null,

      // --- Computed Getters ---
      getCurrentBoard: () => {
        const { boards, currentModelKey } = get();
        return boards[currentModelKey] || SAMPLE_BOARDS['ECU-2026-AUTO'];
      },

      getActiveLine: () => {
        const { smtLines, activeLineId } = get();
        return smtLines.find((l) => l.id === activeLineId) || smtLines[0];
      },

      getCurrentRecipe: () => {
        const { recipes, currentModelKey } = get();
        return recipes[currentModelKey] || INITIAL_RECIPES['ECU-2026-AUTO'];
      },

      // --- Actions ---
      selectLine: (lineId) => set({ activeLineId: lineId }),

      selectModel: (modelKey) => {
        const { boards } = get();
        const targetBoard = boards[modelKey];
        set({
          currentModelKey: modelKey,
          ipcClass: classOf(get().recipes, modelKey),
          selectedDefect: targetBoard?.defects[0] || null,
          selectedComponent: targetBoard?.components[0] || null,
        });
      },

      setSelectedDefect: (defect) => set({ selectedDefect: defect }),
      setSelectedComponent: (component) => set({ selectedComponent: component }),
      setLightingMode: (mode) => set({ lightingMode: mode }),
      setCameraAngle: (angle) => set({ cameraAngle: angle }),
      setShowSilkscreen: (show) => set({ showSilkscreen: show }),
      setShowTraces: (show) => set({ showTraces: show }),
      setShowPads: (show) => set({ showPads: show }),
      setShowDefectOverlay: (show) => set({ showDefectOverlay: show }),
      setShow3DHeightMap: (show) => set({ show3DHeightMap: show }),
      setIsPanelMode: (mode) => set({ isPanelMode: mode }),
      setZoomLevel: (level) => set({ zoomLevel: level }),
      // 헤더에서 Class를 바꾸면 지금 모델 레시피의 Class가 바뀐다(모델마다 따로 저장)
      setIpcClass: (cls) => {
        const { recipes, currentModelKey } = get();
        const recipe = recipes[currentModelKey];
        set({
          ipcClass: cls,
          ...(recipe ? { recipes: { ...recipes, [currentModelKey]: { ...recipe, ipcClass: cls } } } : {}),
        });
      },
      setLearningSyncToast: (toast) => set({ learningSyncToast: toast }),

      triggerScan: () => {
        if (get().isScanning) return;
        set({ isScanning: true, scanProgress: 0 });

        let progress = 0;
        const interval = setInterval(() => {
          progress += 5;
          set({ scanProgress: progress });
          if (progress >= 100) {
            clearInterval(interval);
            // 데모: 결함 목록은 저장된 결과 그대로, 검사 시각만 새로 찍는다
            const { boards, currentModelKey } = get();
            const board = boards[currentModelKey];
            set({
              isScanning: false,
              ...(board ? { boards: { ...boards, [currentModelKey]: completeScan(board, new Date().toLocaleTimeString()) } } : {}),
            });
          }
        }, 45);
      },

      updateDefectStatus: (defectId, status, comment) => {
        const { currentModelKey, boards, lightingMode } = get();
        const board = boards[currentModelKey];
        if (!board) return;

        const targetDefect = board.defects.find((d) => d.id === defectId);

        // Auto-update to Defect Learning DB on backend
        if (targetDefect) {
          fetch('/api/defect-db/record', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              boardModel: board.model,
              componentRefDes: targetDefect.refDes,
              packageType: board.components.find((c) => c.id === targetDefect.componentId)?.packageType || 'SMD',
              defectType: targetDefect.type,
              severity: targetDefect.severity,
              disposition: status,
              operatorId: 'OP-441',
              operatorNotes: comment || `판정 상태: ${status} (AOI 판정 화면에서 자동 기록)`,
              opticalLighting: lightingMode,
              measuredMetrics: learningMetrics(targetDefect),
            }),
          })
            .then((res) => {
              const ok = res.ok;
              if (ok) void syncLearningDb();
              set({
                learningSyncToast: ok
                  ? {
                      show: true,
                      text: `[${targetDefect.refDes}] ${status === 'FALSE_CALL' ? '가성불량' : '결함'} 샘플이 AI 학습 DB에 등록되었습니다.`,
                      subText: '학습 대기열에 1건 추가 (+1 Sample)',
                    }
                  : {
                      show: true,
                      text: `[${targetDefect.refDes}] 학습 DB 등록에 실패했습니다 (HTTP ${res.status}).`,
                      subText: '판정 결과는 화면에 반영됐고, 학습 DB에는 저장되지 않았습니다.',
                      failed: true,
                    },
              });
              setTimeout(() => set({ learningSyncToast: null }), 4000);
            })
            .catch((err) => console.error('Failed to auto-record to Defect DB:', err));
        }

        const updatedDefects = board.defects.map((d) =>
          d.id === defectId ? { ...d, reviewStatus: status, reviewComment: comment } : d
        );

        set({
          boards: {
            ...boards,
            [currentModelKey]: {
              ...board,
              status: boardStatusFromDefects(updatedDefects),
              defects: updatedDefects,
            },
          },
        });
      },

      saveRecipe: (updated) => {
        const { currentModelKey, recipes } = get();
        set({
          recipes: { ...recipes, [currentModelKey]: updated },
          ipcClass: updated.ipcClass,
        });
      },

      importBoard: (newBoard) => {
        const { boards } = get();
        set({
          boards: { ...boards, [newBoard.model]: newBoard },
          currentModelKey: newBoard.model,
          ipcClass: classOf(get().recipes, newBoard.model),
          selectedDefect: newBoard.defects[0] || null,
          selectedComponent: newBoard.components[0] || null,
        });
      },

      importSmartphoneBoard: (newBoard) => {
        const { boards } = get();
        set({
          boards: { ...boards, [newBoard.id]: newBoard },
          currentModelKey: newBoard.id,
          ipcClass: classOf(get().recipes, newBoard.id),
          selectedDefect: newBoard.defects[0] || null,
          selectedComponent: newBoard.components[0] || null,
        });
      },

      applyAutoRecipe: (newRecipe) => {
        const { recipes, currentModelKey } = get();
        const next = { ...recipes, [newRecipe.modelName]: newRecipe };
        set({ recipes: next, ipcClass: classOf(next, currentModelKey) });
      },

      // 판정·레시피·가져온 보드를 데모 초기 상태로 되돌린다
      resetDemoData: () => {
        const { currentModelKey } = get();
        const modelKey = SAMPLE_BOARDS[currentModelKey] ? currentModelKey : 'ECU-2026-AUTO';
        set({
          boards: SAMPLE_BOARDS,
          recipes: INITIAL_RECIPES,
          currentModelKey: modelKey,
          ipcClass: classOf(INITIAL_RECIPES, modelKey),
          selectedDefect: SAMPLE_BOARDS[modelKey].defects[0] || null,
          selectedComponent: SAMPLE_BOARDS[modelKey].components[0] || null,
        });
      },
    }),
    {
      // 판정 결과·레시피·가져온 보드를 브라우저에 저장해 새로고침해도 유지한다.
      // 데모 데이터 구조가 바뀌면 version을 올려 예전 저장값을 버린다.
      name: 'aoi-pcba-demo-state',
      // 2: C35 솔더볼·IOT U1 리드 들림 측정값 수정(PR #5). 예전 저장값은 버리고 새 데모 데이터로 시작한다.
      // 3: 보드 상태를 판정 결과에 맞춤(IOT 보드 WARNING → FAIL). 판정 기록은 그대로 두고 상태만 다시 계산한다.
      version: 3,
      migrate: (persisted, version) => {
        if (version < 2) return { boards: SAMPLE_BOARDS, recipes: INITIAL_RECIPES };
        const p = persisted as { boards: Record<string, PCBBoard>; recipes: Record<string, InspectionRecipe> };
        return version < 3 && p.boards ? { ...p, boards: syncBoardStatuses(p.boards) } : p;
      },
      partialize: (s) => ({ boards: s.boards, recipes: s.recipes }),
      merge: (persisted, current) => {
        const p = (persisted || {}) as Partial<InspectionState>;
        const merged: InspectionState = { ...current, ...p };
        merged.ipcClass = classOf(merged.recipes, merged.currentModelKey);
        const board = merged.boards[merged.currentModelKey];
        merged.selectedDefect = board?.defects.find((d) => d.id === current.selectedDefect?.id) || board?.defects[0] || null;
        merged.selectedComponent = board?.components[0] || null;
        return merged;
      },
    },
  ),
);
