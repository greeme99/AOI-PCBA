import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { NozzleHealthStatus, ReflowZoneTelemetry, SqueegeeHealthStatus } from '../types/aoi';
import { nowStamp, type ZoneMeasurement } from '../lib/pdm';
import { applyPdMAction, hasLocalWork, initialPdM, type PdMAction, type PdMSnapshot, type SharedPdM } from '../lib/pdmShared';

// 설비 상태와 정비 이력. 3.4 PdM 화면, 헤더 알림 종, Closed-Loop, 교대 인계 요약이 같은 값을 읽는다.
// 서버(/api/pdm)와 공유해 다른 PC·다음 교대도 같은 기록을 본다. 서버에 닿지 않으면(정적 미리보기 등) 이 브라우저에만 저장한다.

/** shared: 서버와 맞춤 · local: 서버 연결 안 됨(이 브라우저에만) · checking: 확인 중 */
export type PdMSyncStatus = 'checking' | 'shared' | 'local';

interface PdMState extends PdMSnapshot {
  /** 마지막으로 맞춘 서버 버전(0이면 아직 맞춘 적 없음) */
  rev: number;
  /** 그 서버 버전이 바뀐 시각. 서버가 다시 시작돼 버전 번호가 겹쳐도 다른 상태임을 알 수 있다 */
  serverAt: string | null;
  sync: PdMSyncStatus;
  syncedAt: string | null;

  cleanNozzle: (id: number) => NozzleHealthStatus | undefined;
  replaceNozzle: (id: number) => NozzleHealthStatus | undefined;
  serviceZone: (index: number, measured?: ZoneMeasurement) => ReflowZoneTelemetry | undefined;
  calibrateSqueegee: () => SqueegeeHealthStatus;
  dispatchWorkOrder: (alertId: string) => void;
  resetEquipment: () => void;
  /** 서버의 최신 상태를 받아 온다(처음 열 때·창으로 돌아올 때·주기적으로) */
  pullShared: () => Promise<void>;
}

const snapshotOf = (s: PdMSnapshot): PdMSnapshot => ({ nozzles: s.nozzles, zones: s.zones, squeegee: s.squeegee, alerts: s.alerts, log: s.log });

const isJson = (res: Response) => !!res.headers.get('content-type')?.includes('json');

async function postJson(url: string, body: unknown): Promise<{ ok: boolean; state?: SharedPdM }> {
  try {
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const data = isJson(res) ? ((await res.json()) as { state?: SharedPdM }) : null;
    return { ok: res.ok, state: data?.state };
  } catch {
    return { ok: false };
  }
}

export const usePdMStore = create<PdMState>()(
  persist(
    (set, get) => {
      const adopt = (shared: SharedPdM) => set({ ...snapshotOf(shared), rev: shared.rev, serverAt: shared.updatedAt, sync: 'shared', syncedAt: nowStamp() });

      /** 화면에는 바로 반영하고 서버에 같은 작업을 보낸다. 서버 답이 오면 서버 상태(다른 PC 작업 포함)로 맞춘다. */
      const run = (action: PdMAction) => {
        const { state } = applyPdMAction(snapshotOf(get()), action);
        set(state);
        void postJson('/api/pdm/action', action).then(({ ok, state: shared }) => {
          if (ok && shared) adopt(shared);
          else set({ sync: 'local' });
        });
        return state;
      };

      return {
        ...initialPdM(),
        rev: 0,
        serverAt: null,
        sync: 'checking',
        syncedAt: null,

        cleanNozzle: (id) => run({ type: 'clean', nozzleId: id, at: nowStamp() }).nozzles.find((x) => x.nozzleId === id),
        replaceNozzle: (id) => run({ type: 'replace', nozzleId: id, at: nowStamp() }).nozzles.find((x) => x.nozzleId === id),
        serviceZone: (index, measured) =>
          run({ type: 'serviceZone', zoneIndex: index, measured, at: nowStamp() }).zones.find((x) => x.zoneIndex === index),
        calibrateSqueegee: () => run({ type: 'calibrate', at: nowStamp() }).squeegee,
        dispatchWorkOrder: (alertId) => void run({ type: 'dispatch', alertId }),
        resetEquipment: () => void run({ type: 'reset' }),

        pullShared: async (): Promise<void> => {
          try {
            const res = await fetch('/api/pdm/state');
            if (!res.ok || !isJson(res)) throw new Error('no api');
            const data = (await res.json()) as { state?: SharedPdM; isInitial?: boolean };
            if (!data.state) throw new Error('no state');
            const local = get();
            // 서버가 다시 시작돼 비었는데 이 브라우저에 기록이 있으면 되살린다(학습 DB와 같은 방식)
            if (data.isInitial && hasLocalWork(local)) {
              const r = await postJson('/api/pdm/restore', snapshotOf(local));
              if (r.state) {
                adopt(r.state);
                return;
              }
            }
            if (data.state.rev !== local.rev || data.state.updatedAt !== local.serverAt) adopt(data.state);
            else set({ sync: 'shared', syncedAt: nowStamp() });
          } catch {
            set({ sync: 'local' });
          }
        },
      };
    },
    {
      name: 'aoi-pdm-state',
      version: 2,
      partialize: (s) => ({ ...snapshotOf(s), rev: s.rev, serverAt: s.serverAt }),
      // v1(공유 전): 설비 상태와 이력은 그대로 두고, 서버 버전만 0으로 시작한다
      migrate: (persisted) => ({ ...(persisted as PdMSnapshot), rev: 0, serverAt: null }) as unknown as PdMState,
    },
  ),
);
