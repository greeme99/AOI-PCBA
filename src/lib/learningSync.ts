import { decideSync, LEARNING_SNAPSHOT_KEY, type LearningSnapshot } from './learningSnapshot';

function readSnapshot(): LearningSnapshot | null {
  try {
    const raw = localStorage.getItem(LEARNING_SNAPSHOT_KEY);
    const s = raw ? (JSON.parse(raw) as LearningSnapshot) : null;
    return s && Array.isArray(s.records) && s.metrics ? s : null;
  } catch {
    return null;
  }
}

/**
 * 학습 DB를 브라우저 저장본과 맞춘다.
 * 서버가 재시작돼 처음 상태면 저장본으로 되살리고, 아니면 서버 상태를 저장본에 적는다.
 */
export async function syncLearningDb(): Promise<'restored' | 'saved' | 'failed'> {
  try {
    let data = await (await fetch('/api/defect-db/list')).json();
    if (!data.success) return 'failed';
    let outcome: 'restored' | 'saved' = 'saved';
    const local = readSnapshot();
    if (decideSync({ isInitial: !!data.isInitial, totalRecords: data.totalRecords ?? 0 }, local) === 'restore' && local) {
      const r = await fetch('/api/defect-db/restore', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ records: local.records, metrics: local.metrics }),
      });
      if (r.ok) {
        outcome = 'restored';
        data = await (await fetch('/api/defect-db/list')).json();
      }
    }
    const m = data.metrics || {};
    const snapshot: LearningSnapshot = {
      savedAt: new Date().toISOString(),
      records: data.records || [],
      metrics: {
        currentModelVersion: m.currentModelVersion,
        detectionRate: m.detectionRate,
        falseCallRate: m.falseCallRate,
        escapeRatePpm: m.escapeRatePpm,
      },
    };
    localStorage.setItem(LEARNING_SNAPSHOT_KEY, JSON.stringify(snapshot));
    return outcome;
  } catch {
    return 'failed';
  }
}
