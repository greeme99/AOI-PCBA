// 설비 정비 공유: 서버가 작업을 받아 적용하는 규칙과 입력 검사
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyPdMAction, hasLocalWork, initialPdM, LOG_LIMIT, sanitizePdMAction, sanitizePdMSnapshot, type PdMSnapshot } from '../src/lib/pdmShared.ts';
import { equipmentHealth, openAlerts, zoneStatusFor } from '../src/lib/pdm.ts';

const AT = '2026-12-25 19:50';

test('정비 작업 적용: 교체·점검은 상태와 이력을 함께 바꾼다', () => {
  let s = initialPdM();
  s = applyPdMAction(s, { type: 'replace', nozzleId: 7, at: AT }).state;
  s = applyPdMAction(s, { type: 'serviceZone', zoneIndex: 8, at: AT }).state;
  assert.equal(s.nozzles.find((n) => n.nozzleId === 7)?.status, 'HEALTHY');
  assert.equal(s.zones.find((z) => z.zoneIndex === 8)?.status, 'OPTIMAL');
  assert.equal(s.log.length, 2);
  assert.equal(s.log[0].target.startsWith('리플로우 Zone 8'), true);
  assert.equal(s.log[0].at, AT);
  assert.equal(openAlerts(s.alerts, s).length, 1);
  assert.equal(equipmentHealth(s, s.alerts).pct, '87.0');
});

test('없는 설비·이미 발령된 정비 오더는 바꾸지 않는다', () => {
  const s = initialPdM();
  assert.equal(applyPdMAction(s, { type: 'clean', nozzleId: 99 }).changed, false);
  assert.equal(applyPdMAction(s, { type: 'serviceZone', zoneIndex: 0 }).changed, false);
  const sent = s.alerts.find((a) => a.autoWorkOrderCreated);
  if (sent) assert.equal(applyPdMAction(s, { type: 'dispatch', alertId: sent.id }).changed, false);
  const open = s.alerts.find((a) => !a.autoWorkOrderCreated)!;
  const r = applyPdMAction(s, { type: 'dispatch', alertId: open.id });
  assert.equal(r.changed, true);
  assert.equal(r.state.alerts.find((a) => a.id === open.id)?.autoWorkOrderCreated, true);
  assert.equal(r.state.log.length, 0);
});

test('두 PC가 번갈아 정비해도 서버 기록에 둘 다 남는다', () => {
  // 서버는 받은 순서대로 적용한다. 각 PC가 보낸 것은 작업이지 화면 전체가 아니다.
  let server = initialPdM();
  server = applyPdMAction(server, { type: 'clean', nozzleId: 4, at: '2026-12-25 19:51' }).state; // PC A
  server = applyPdMAction(server, { type: 'replace', nozzleId: 7, at: '2026-12-25 19:52' }).state; // PC B
  assert.deepEqual(server.log.map((e) => e.action), ['신품 교체', '초음파 세척']);
  assert.equal(server.nozzles.find((n) => n.nozzleId === 4)?.pickupFailureCount24h, 0);
});

test('초기화는 처음 설비 상태와 빈 이력으로 돌린다', () => {
  let s = applyPdMAction(initialPdM(), { type: 'replace', nozzleId: 7, at: AT }).state;
  s = applyPdMAction(s, { type: 'reset' }).state;
  assert.deepEqual(s, initialPdM());
});

test(`정비 이력은 최근 ${LOG_LIMIT}건까지만 둔다`, () => {
  let s = initialPdM();
  for (let i = 0; i < LOG_LIMIT + 5; i++) s = applyPdMAction(s, { type: 'calibrate', at: AT }).state;
  assert.equal(s.log.length, LOG_LIMIT);
});

test('작업 입력 검사: 형식이 틀리면 거절, 시각 형식이 틀리면 버린다', () => {
  assert.ok('error' in sanitizePdMAction(null));
  assert.ok('error' in sanitizePdMAction({ type: 'drop-table' }));
  assert.ok('error' in sanitizePdMAction({ type: 'clean', nozzleId: '7' }));
  assert.ok('error' in sanitizePdMAction({ type: 'serviceZone', zoneIndex: 8.5 }));
  assert.deepEqual(sanitizePdMAction({ type: 'replace', nozzleId: 7, at: 'yesterday' }), { type: 'replace', nozzleId: 7, at: undefined });
  assert.deepEqual(sanitizePdMAction({ type: 'calibrate', at: AT }), { type: 'calibrate', at: AT });
});

test('저장본 되살리기: 바꿀 수 있는 값만 받고 모르는 설비·필드는 버린다', () => {
  const s = applyPdMAction(initialPdM(), { type: 'replace', nozzleId: 7, at: AT }).state;
  const tampered = {
    ...s,
    nozzles: [
      ...s.nozzles.map((n) => (n.nozzleId === 4 ? { ...n, headSlot: 'HACKED', status: 'BROKEN', wearPercentage: 'x' } : n)),
      { nozzleId: 99, headSlot: 'NEW' },
    ],
    log: [...s.log, { id: 1, at: AT, target: 'x'.repeat(500), action: 'a', before: 'b', after: 'c', extra: true }],
  } as unknown as PdMSnapshot;
  const r = sanitizePdMSnapshot(tampered);
  assert.ok(!('error' in r));
  if ('error' in r) return;
  assert.equal(r.nozzles.length, 12);
  const n4 = r.nozzles.find((n) => n.nozzleId === 4)!;
  const init4 = initialPdM().nozzles.find((n) => n.nozzleId === 4)!;
  assert.equal(n4.headSlot, init4.headSlot);
  assert.equal(n4.status, init4.status);
  assert.equal(n4.wearPercentage, init4.wearPercentage);
  assert.equal(r.nozzles.find((n) => n.nozzleId === 7)?.wearPercentage, 0);
  assert.equal(r.log.length, 2);
  assert.equal(r.log[1].id, '');
  assert.equal(r.log[1].target.length, 80);
  assert.ok(!('extra' in r.log[1]));
  assert.ok('error' in sanitizePdMSnapshot({ nozzles: 'x' }));
});

test('공유 전 기록이 있으면 되살릴 대상이다', () => {
  assert.equal(hasLocalWork({ ...initialPdM(), rev: 0 }), false);
  assert.equal(hasLocalWork({ ...applyPdMAction(initialPdM(), { type: 'calibrate', at: AT }).state, rev: 0 }), true);
  assert.equal(hasLocalWork({ ...initialPdM(), rev: 3 }), true);
});

test('오븐 Zone 판정 규칙은 처음 데모 데이터와 같다', () => {
  for (const z of initialPdM().zones) assert.equal(zoneStatusFor(z.tempDeltaC, z.vibrationMmPerSec), z.status, `Zone ${z.zoneIndex}`);
  assert.equal(zoneStatusFor(5.2, 1.0), 'OVERHEAT_ALERT');
});

test('Zone 점검 실측값: 기준 안이면 경보가 닫히고, 밖이면 재점검으로 남는다', () => {
  const ok = applyPdMAction(initialPdM(), { type: 'serviceZone', zoneIndex: 8, measured: { actualTempC: 249.1, vibrationMmPerSec: 1.6, heaterCurrentAmps: 30.2, fanRpm: 2850 }, at: AT }).state;
  const z = ok.zones.find((x) => x.zoneIndex === 8)!;
  assert.deepEqual([z.actualTempC, z.tempDeltaC, z.vibrationMmPerSec, z.heaterCurrentAmps, z.fanRpm, z.status], [249.1, -0.9, 1.6, 30.2, 2850, 'OPTIMAL']);
  assert.equal(ok.log[0].action, '히터·팬 점검 완료');
  assert.ok(!openAlerts(ok.alerts, ok).some((a) => a.zoneIndex === 8));

  const bad = applyPdMAction(initialPdM(), { type: 'serviceZone', zoneIndex: 8, measured: { actualTempC: 247.5, vibrationMmPerSec: 1.2, heaterCurrentAmps: 33, fanRpm: 2700 }, at: AT }).state;
  assert.equal(bad.zones.find((x) => x.zoneIndex === 8)!.status, 'DEGRADED');
  assert.equal(bad.log[0].action, '점검 기록 · 재점검 필요');
  assert.ok(openAlerts(bad.alerts, bad).some((a) => a.zoneIndex === 8));
});

test('Zone 실측값 입력 검사: 범위 밖·숫자 아님은 거절', () => {
  const m = { actualTempC: 249.6, vibrationMmPerSec: 1.2, heaterCurrentAmps: 29, fanRpm: 2880 };
  assert.deepEqual(sanitizePdMAction({ type: 'serviceZone', zoneIndex: 8, measured: m }), { type: 'serviceZone', zoneIndex: 8, measured: m, at: undefined });
  assert.ok('error' in sanitizePdMAction({ type: 'serviceZone', zoneIndex: 8, measured: { ...m, actualTempC: 900 } }));
  assert.ok('error' in sanitizePdMAction({ type: 'serviceZone', zoneIndex: 8, measured: { ...m, fanRpm: '2880' } }));
  assert.ok('error' in sanitizePdMAction({ type: 'serviceZone', zoneIndex: 8, measured: { ...m, vibrationMmPerSec: -1 } }));
});
