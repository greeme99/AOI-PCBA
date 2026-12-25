import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { NozzleHealthStatus, PdMAlertItem, ReflowZoneTelemetry, SqueegeeHealthStatus } from '../types/aoi';
import { INITIAL_NOZZLES, INITIAL_PDM_ALERTS, INITIAL_REFLOW_ZONES, INITIAL_SQUEEGEE } from '../mock/autotunePdmData';
import {
  calibrateSqueegee,
  cleanNozzle,
  nowStamp,
  nozzleSummary,
  replaceNozzle,
  serviceZone,
  squeegeeSummary,
  zoneSummary,
  type MaintenanceLogEntry,
} from '../lib/pdm';

// 설비 상태와 정비 이력. 예전에는 3.4 PdM 화면 안에만 있어서, 노즐을 교체해도 헤더 알림 종과
// Closed-Loop 보정안에는 그대로 남았고 새로고침하면 정비 기록이 사라졌다.
interface PdMState {
  nozzles: NozzleHealthStatus[];
  zones: ReflowZoneTelemetry[];
  squeegee: SqueegeeHealthStatus;
  alerts: PdMAlertItem[];
  log: MaintenanceLogEntry[];

  cleanNozzle: (id: number) => NozzleHealthStatus | undefined;
  replaceNozzle: (id: number) => NozzleHealthStatus | undefined;
  serviceZone: (index: number) => ReflowZoneTelemetry | undefined;
  calibrateSqueegee: () => SqueegeeHealthStatus;
  dispatchWorkOrder: (alertId: string) => void;
  resetEquipment: () => void;
}

const initial = () => ({
  nozzles: INITIAL_NOZZLES,
  zones: INITIAL_REFLOW_ZONES,
  squeegee: INITIAL_SQUEEGEE,
  alerts: INITIAL_PDM_ALERTS,
  log: [] as MaintenanceLogEntry[],
});

const entry = (target: string, action: string, before: string, after: string): MaintenanceLogEntry => ({
  id: `MNT-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
  at: nowStamp(),
  target,
  action,
  before,
  after,
});

export const usePdMStore = create<PdMState>()(
  persist(
    (set, get) => ({
      ...initial(),

      cleanNozzle: (id) => {
        const n = get().nozzles.find((x) => x.nozzleId === id);
        if (!n) return undefined;
        const next = cleanNozzle(n, nowStamp().slice(0, 10));
        set((s) => ({
          nozzles: s.nozzles.map((x) => (x.nozzleId === id ? next : x)),
          log: [entry(`노즐 #${id} (${n.headSlot})`, '초음파 세척', nozzleSummary(n), nozzleSummary(next)), ...s.log],
        }));
        return next;
      },

      replaceNozzle: (id) => {
        const n = get().nozzles.find((x) => x.nozzleId === id);
        if (!n) return undefined;
        const next = replaceNozzle(n, nowStamp().slice(0, 10));
        set((s) => ({
          nozzles: s.nozzles.map((x) => (x.nozzleId === id ? next : x)),
          log: [entry(`노즐 #${id} (${n.headSlot})`, '신품 교체', nozzleSummary(n), nozzleSummary(next)), ...s.log],
        }));
        return next;
      },

      serviceZone: (index) => {
        const z = get().zones.find((x) => x.zoneIndex === index);
        if (!z) return undefined;
        const next = serviceZone(z);
        set((s) => ({
          zones: s.zones.map((x) => (x.zoneIndex === index ? next : x)),
          log: [entry(`리플로우 Zone ${index} (${z.zoneType})`, '히터·팬 점검 완료', zoneSummary(z), zoneSummary(next)), ...s.log],
        }));
        return next;
      },

      calibrateSqueegee: () => {
        const q = get().squeegee;
        const next = calibrateSqueegee(q);
        set((s) => ({
          squeegee: next,
          log: [entry(`스퀴지 ${q.bladeId}`, '좌우 압력 교정', squeegeeSummary(q), squeegeeSummary(next)), ...s.log],
        }));
        return next;
      },

      dispatchWorkOrder: (alertId) =>
        set((s) => ({ alerts: s.alerts.map((a) => (a.id === alertId ? { ...a, autoWorkOrderCreated: true } : a)) })),

      resetEquipment: () => set(initial()),
    }),
    {
      name: 'aoi-pdm-state',
      version: 1,
      partialize: (s) => ({ nozzles: s.nozzles, zones: s.zones, squeegee: s.squeegee, alerts: s.alerts, log: s.log }),
    },
  ),
);
