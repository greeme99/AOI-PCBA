// 플레이북 레지스트리 검사: ID 유일성, 경로·데모 유효성, 본문 수치를 데모 데이터로 다시 계산
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PLAYBOOKS, allScenarios } from '../src/guides/playbooks.ts';
import { SAMPLE_BOARDS, INITIAL_SMT_LINES, INITIAL_RECIPES, SPC_SAMPLE_SERIES } from '../src/mock/pcbData.ts';
import { INITIAL_AUTOTUNE_RUNS, INITIAL_NOZZLES } from '../src/mock/autotunePdmData.ts';
import { capability, seriesCapability, SPEC_LIMITS, controlLimits } from '../src/lib/spc.ts';
import { measuredLabel, specLabel } from '../src/lib/defects.ts';
import { buildCertificate } from '../src/lib/certificate.ts';
import { boardStatusFromDefects } from '../src/lib/boards.ts';

const ROUTES = ['/inspection', '/recipe', '/analytics/spc', '/analytics/fleet', '/analytics/anomaly', '/analytics/autotune', '/analytics/pdm', '/analytics/ensemble'];
const MODALS = ['component-inspector', 'gerber-bom', 'report-8d', 'rework-station', 'auto-teaching', 'smartphone-camera', 'closed-loop', 'defect-learning', 'quality-certificate'];
const scenarios = allScenarios();
const byId = (id: string) => {
  const s = scenarios.find((x) => x.id === id);
  assert.ok(s, id);
  return s!;
};
const f2 = (n: number) => n.toFixed(2);
const ecu = SAMPLE_BOARDS['ECU-2026-AUTO'];
const defect = (board: typeof ecu, id: string) => {
  const d = board.defects.find((x) => x.id === id);
  assert.ok(d, id);
  return d!;
};
const active = (board: typeof ecu) => board.defects.filter((d) => !['FALSE_CALL', 'REWORK_COMPLETED'].includes(d.reviewStatus)).length;

test('사례 ID가 유일하고, 모든 경로가 실제 라우트나 창으로 이어진다', () => {
  const ids = [...PLAYBOOKS.map((p) => p.id), ...scenarios.map((s) => s.id)];
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(scenarios.length, 8);
  for (const s of scenarios) {
    assert.ok(s.path.length > 0, s.id);
    for (const p of s.path) {
      assert.ok((p.route && ROUTES.includes(p.route)) || (p.modal && MODALS.includes(p.modal)), `${s.id} → ${p.label}`);
    }
    if (s.coverage === 'partial') assert.ok(s.coverageNote, `${s.id} 부분 가능 사유`);
  }
});

test('데모 보드와 결함이 실제로 있다', () => {
  for (const s of scenarios.filter((x) => x.demo)) {
    const board = SAMPLE_BOARDS[s.demo!.model];
    assert.ok(board, `${s.id} 보드`);
    if (s.demo!.defectId) assert.ok(board.defects.some((d) => d.id === s.demo!.defectId), `${s.id} 결함`);
  }
});

test('PB1-01 극성 반전 측정값과 규격', () => {
  const s = byId('PB1-01');
  const d = defect(ecu, 'DEF-003');
  assert.equal(measuredLabel(d), s.figures.measured);
  assert.equal(d.standardLimit, s.figures.spec);
});

test('PB1-02 MINOR 일괄 가성 처리 전후 Active Defects', () => {
  const s = byId('PB1-02');
  assert.equal(measuredLabel(defect(ecu, 'DEF-006')), s.figures.measured);
  const minors = ecu.defects.filter((d) => d.severity === 'MINOR');
  assert.equal(String(minors.length), s.figures.minorCount);
  assert.equal(String(active(ecu)), s.figures.activeBefore);
  const after = { ...ecu, defects: ecu.defects.map((d) => (d.severity === 'MINOR' ? { ...d, reviewStatus: 'FALSE_CALL' as const } : d)) };
  assert.equal(String(active(after)), s.figures.activeAfter);
});

test('PB1-03 노즐 상태: 7번 교체 요망, 4·11번 주의', () => {
  const s = byId('PB1-03');
  const n = (id: number) => INITIAL_NOZZLES.find((x) => x.nozzleId === id)!;
  const worst = [...INITIAL_NOZZLES].sort((a, b) => b.pickupFailureCount24h - a.pickupFailureCount24h)[0];
  assert.equal(String(worst.nozzleId), s.figures.worst);
  assert.equal(worst.status, 'REPLACE_REQUIRED');
  assert.deepEqual(
    [worst.currentVacuumKPa, worst.pickupFailureCount24h, worst.wearPercentage, worst.remainingUsefulHours].map(String),
    [s.figures.worstVacuum, s.figures.worstFailures, s.figures.worstWear, s.figures.worstRul],
  );
  assert.equal(INITIAL_NOZZLES.filter((x) => x.status === 'WARNING').map((x) => x.nozzleId).join(','), s.figures.warn);
  assert.deepEqual([n(4).currentVacuumKPa, n(4).pickupFailureCount24h, n(4).remainingUsefulHours].map(String), [s.figures.n4Vacuum, s.figures.n4Failures, s.figures.n4Rul]);
  assert.deepEqual([n(11).currentVacuumKPa, n(11).pickupFailureCount24h, n(11).remainingUsefulHours].map(String), [s.figures.n11Vacuum, s.figures.n11Failures, s.figures.n11Rul]);
  assert.equal(measuredLabel(defect(SAMPLE_BOARDS['IOT-5G-COMM'], 'DEF-101')), '부품 없음');
});

test('PB1-04 U1 솔더 높이·체적과 SPC 솔더 높이 Cpk', () => {
  const s = byId('PB1-04');
  const u1 = ecu.components.find((c) => c.refDes === 'U1')!;
  const pad = (i: number) => u1.solderJoints!.find((j) => j.padIndex === i)!;
  assert.equal(String(pad(18).heightMicrons), s.figures.pin18);
  assert.equal(String(pad(19).heightMicrons), s.figures.pin19);
  assert.equal(String(pad(18).volumePercentage), s.figures.vol18);
  assert.equal(String(pad(19).volumePercentage), s.figures.vol19);
  const i = SPC_SAMPLE_SERIES.findIndex((p) => p.solderHeight > SPEC_LIMITS.solderHeight.usl);
  assert.equal(SPC_SAMPLE_SERIES[i].timestamp.slice(0, 5), s.figures.spcTime);
  assert.equal(String(SPEC_LIMITS.solderHeight.usl), s.figures.usl);
  const lim = controlLimits(SPC_SAMPLE_SERIES, 'solderHeight');
  assert.equal(String(lim.ucl), s.figures.ucl);
  assert.ok(SPC_SAMPLE_SERIES[i].solderHeight > lim.ucl);
  assert.equal(String(SPC_SAMPLE_SERIES[i].solderHeight), s.figures.pin18);
  assert.equal(f2(seriesCapability(SPC_SAMPLE_SERIES, 'solderHeight').cpk), s.figures.cpk);
  const rest = SPC_SAMPLE_SERIES.filter((_, k) => k !== i).map((p) => p.solderHeight);
  assert.equal(f2(capability(rest, SPEC_LIMITS.solderHeight.lsl, SPEC_LIMITS.solderHeight.usl).cpk), s.figures.cpkWithout);
});

test('PB1-05 C34 툼스톤 들림 각과 레시피 허용 각도', () => {
  const s = byId('PB1-05');
  const d = defect(ecu, 'DEF-002');
  const recipe = INITIAL_RECIPES['ECU-2026-AUTO'];
  assert.equal(measuredLabel(d), s.figures.measured);
  assert.equal(String(recipe.algorithms.tombstoneMaxAngleDeg), s.figures.recipeMax);
  assert.match(specLabel(d, recipe), /5\.0 deg/);
});

test('PB1-06 X-Shift 이탈 시점과 Cpk', () => {
  const s = byId('PB1-06');
  assert.equal(measuredLabel(defect(ecu, 'DEF-004')), s.figures.r12);
  const i = SPC_SAMPLE_SERIES.findIndex((p) => p.shiftX > p.ucl);
  const p = SPC_SAMPLE_SERIES[i];
  assert.equal(p.timestamp.slice(0, 5), s.figures.time);
  assert.equal(String(p.shiftX), s.figures.value);
  assert.equal(String(p.ucl), s.figures.ucl);
  assert.equal(String(SPEC_LIMITS.shiftX.usl), s.figures.usl);
  assert.equal(SPC_SAMPLE_SERIES.filter((x) => x.shiftX > x.ucl).length, 1);
  assert.equal(f2(seriesCapability(SPC_SAMPLE_SERIES, 'shiftX').cpk), s.figures.cpk);
  const rest = SPC_SAMPLE_SERIES.filter((_, k) => k !== i).map((x) => x.shiftX);
  assert.equal(f2(capability(rest, SPEC_LIMITS.shiftX.lsl, SPEC_LIMITS.shiftX.usl).cpk), s.figures.cpkWithout);
});

test('PB1-07 오토튠 ROC 기준점·최적점과 툼스톤 추천값', () => {
  const s = byId('PB1-07');
  const run = INITIAL_AUTOTUNE_RUNS['ECU-2026-AUTO'];
  const opt = run.rocPoints.find((p) => p.isOptimalPoint)!;
  const base = run.rocPoints.find((p) => p.fpySimulated === run.baselineFPY)!;
  const next = run.rocPoints.find((p) => p.thresholdIndex === opt.thresholdIndex + 1)!;
  assert.deepEqual(
    [base.falsePositiveRate, base.fpySimulated, base.escapeRiskPpm].map(String),
    [s.figures.baseFcr, s.figures.baseFpy, s.figures.baseEscape],
  );
  assert.deepEqual(
    [opt.falsePositiveRate, opt.fpySimulated, opt.escapeRiskPpm].map(String),
    [s.figures.optFcr, s.figures.optFpy, s.figures.optEscape],
  );
  assert.equal(String(next.escapeRiskPpm), s.figures.nextEscape);
  const tomb = run.parameters.find((p) => p.paramKey === 'tombstoneMaxAngleDeg')!;
  assert.equal(String(INITIAL_RECIPES['ECU-2026-AUTO'].algorithms.tombstoneMaxAngleDeg), s.figures.tombstoneNow);
  assert.equal(String(tomb.currentValue), s.figures.tombstoneNow);
  assert.equal(String(tomb.recommendedValue), s.figures.tombstoneRec);
});

test('PB1-08 성적서: 미판정이면 REJECTED, 수량·FPY·DPMO·Cpk는 라인 실적', () => {
  const s = byId('PB1-08');
  const line = INITIAL_SMT_LINES.find((l) => l.id === ecu.smtLine)!;
  const board = { ...ecu, status: boardStatusFromDefects(ecu.defects) };
  const cpk = seriesCapability(SPC_SAMPLE_SERIES, 'shiftX').cpk;
  const c = buildCertificate(board, {} as any, cpk, line, new Date('2026-12-24T00:00:00Z'), INITIAL_RECIPES['ECU-2026-AUTO']);
  assert.equal(c.complianceStatus, s.figures.status);
  assert.equal(String(c.totalInspected), s.figures.inspected);
  assert.equal(String(c.totalPassed), s.figures.passed);
  assert.equal(String(c.totalFailed), s.figures.failed);
  assert.equal(String(c.fpyPercentage), s.figures.fpy);
  assert.equal(String(c.dpmo), s.figures.dpmo);
  assert.equal(f2(c.cpkIndex), s.figures.cpk);
});

test('관리한계: 솔더 높이 CL은 0이 아니고, 이탈점은 17:28 한 점', () => {
  const lim = controlLimits(SPC_SAMPLE_SERIES, 'solderHeight');
  assert.ok(lim.cl > 100 && lim.cl < 120);
  assert.deepEqual(SPC_SAMPLE_SERIES.filter((p) => p.solderHeight > lim.ucl || p.solderHeight < lim.lcl).map((p) => p.timestamp), ['17:28:00']);
  assert.deepEqual(controlLimits(SPC_SAMPLE_SERIES, 'shiftX'), { cl: 0, ucl: 0.06, lcl: -0.06 });
});
