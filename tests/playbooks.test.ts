// 플레이북 레지스트리 검사: ID 유일성, 경로·데모 유효성, 본문 수치를 데모 데이터로 다시 계산
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PLAYBOOKS, allScenarios } from '../src/guides/playbooks.ts';
import { SAMPLE_BOARDS, INITIAL_SMT_LINES, INITIAL_RECIPES, SPC_SAMPLE_SERIES } from '../src/mock/pcbData.ts';
import { INITIAL_AUTOTUNE_RUNS, INITIAL_NOZZLES } from '../src/mock/autotunePdmData.ts';
import { capability, seriesCapability, SPEC_LIMITS, controlLimits } from '../src/lib/spc.ts';
import { measuredLabel, specLabel } from '../src/lib/defects.ts';
import { buildCertificate } from '../src/lib/certificate.ts';
import { boardStatusFromDefects, mesEntryFromBoard, syncBoardStatuses, completeScan } from '../src/lib/boards.ts';
import { autoCalibrate, goldenSampleFromBoard, meanSnr } from '../src/lib/ensemble.ts';
import { parseCentroidCsv, SAMPLE_CENTROID_CSV } from '../src/lib/cadImport.ts';
import { buildAutoTeachRecipe, recipeChanges } from '../src/lib/autoTeach.ts';
import { anomaliesForBoard, anomaliesAbove, goldenSimilarity } from '../src/lib/anomaly.ts';
import { trainMetrics } from '../src/lib/learning.ts';
import { INITIAL_ENSEMBLE_STATE } from '../src/mock/certificateAndEnsembleData.ts';
import { INITIAL_LINE_OEE } from '../src/mock/pcbData.ts';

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
  assert.equal(scenarios.length, 24);
  for (const pb of PLAYBOOKS) assert.equal(pb.chapters.reduce((n, ch) => n + ch.scenarios.length, 0), 8, pb.code);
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

// ---------------- Playbook-02 ----------------

test('PB2-01 CAD 불러오기는 결함 없이 부품만 만든다', () => {
  const s = byId('PB2-01');
  const parts = parseCentroidCsv(SAMPLE_CENTROID_CSV);
  assert.equal(String(parts.length), s.figures.parts);
  assert.equal(s.figures.defects, '0');
  // 회전값은 실장 각도다(측정된 툼스톤 38.4°·틀어짐 8.5°가 들어가면 안 된다)
  assert.deepEqual(parts.map((p) => p.rotation), [0, 0, 0, 90, 180]);
});

test('PB2-02 오토티칭 레시피는 ECU Rev 3.4보다 7개 기준이 느슨하다', () => {
  const s = byId('PB2-02');
  const current = INITIAL_RECIPES['ECU-2026-AUTO'];
  const next = buildAutoTeachRecipe('ECU-2026-AUTO', '6_SIGMA');
  const changes = recipeChanges(current, next);
  assert.equal(String(changes.length), s.figures.changes);
  assert.equal(String(changes.filter((c) => c.looser).length), s.figures.looser);
  assert.equal(`${current.algorithms.solderBridgeThreshold} → ${next.algorithms.solderBridgeThreshold}`, s.figures.bridge);
  assert.equal(`${current.algorithms.placementToleranceMm} → ${next.algorithms.placementToleranceMm}`, s.figures.shift);
  // 미리보기와 배포가 같은 툼스톤 각을 쓴다
  assert.equal(next.algorithms.tombstoneMaxAngleDeg, 5);
  // 레시피가 없는 신규 모델은 바뀌는 값이 없다
  assert.equal(recipeChanges(undefined, next).length, 0);
});

test('PB2-03 앙상블 초기값과 골든 보드 SNR 평균', () => {
  const s = byId('PB2-03');
  const st = INITIAL_ENSEMBLE_STATE;
  assert.equal(String(st.samples.length), s.figures.samples);
  const snr = st.samples.reduce((a, x) => a + x.snrDb, 0) / st.samples.length;
  assert.equal(snr.toFixed(1), s.figures.snrMean);
  assert.ok(s.figures.glare.startsWith(String(st.glareArtifactReductionPct)));
  assert.ok(s.figures.edge.startsWith(String(st.solderEdgeGradientGainPct)));
  assert.ok(s.figures.coverage.startsWith(String(st.confidenceCoverage)));
  assert.equal(Math.min(...st.samples.map((x) => x.snrDb)), 46.8);
});

test('PB2-04 컷오프 70이면 CRITICAL 스크래치를 놓친다', () => {
  const s = byId('PB2-04');
  const all = anomaliesForBoard('ECU-2026-AUTO');
  const at35 = anomaliesAbove(all, 35);
  const at70 = anomaliesAbove(all, 70);
  assert.equal(String(at35.length), s.figures.count35);
  assert.equal(goldenSimilarity(at35).toFixed(1), s.figures.sim35);
  assert.equal(String(at70.length), s.figures.count70);
  assert.equal(goldenSimilarity(at70).toFixed(1), s.figures.sim70);
  const critical = all.filter((a) => a.severity === 'CRITICAL');
  assert.equal(String(Math.min(...critical.map((a) => a.anomalyScore))), s.figures.criticalScore);
  assert.ok(critical.every((a) => !at70.includes(a)));
  // 설명에 나오는 부품은 ECU 보드에 실제로 있다
  const refs = new Set(ecu.components.map((c) => c.refDes));
  for (const a of all) for (const m of a.description.matchAll(/\b([UCRDQLYJ]\d+)\b/g)) assert.ok(refs.has(m[1]), `${a.id} ${m[1]}`);
  // 데이터가 없는 모델은 이상 없음
  assert.equal(anomaliesForBoard('PWR-INV-V2').length, 0);
});

test('PB2-05 QFN 리드 들림은 레시피 동일평면도 한계를 넘는다', () => {
  const s = byId('PB2-05');
  const iot = SAMPLE_BOARDS['IOT-5G-COMM'];
  const d = defect(iot, 'DEF-102');
  assert.equal(measuredLabel(d), s.figures.measured);
  const limit = INITIAL_RECIPES['IOT-5G-COMM'].algorithms.coplanarityMaxUm;
  assert.equal(String(limit), s.figures.limit);
  assert.equal(String(d.measuredSolderHeight - limit), s.figures.over);
  assert.equal(INITIAL_RECIPES['ECU-2026-AUTO'].algorithms.coplanarityMaxUm, 35);
});

test('PB2-06 Fleet OEE와 모델별 배포 대상', () => {
  const s = byId('PB2-06');
  const ids = INITIAL_SMT_LINES.map((l) => l.id);
  const avg = ids.reduce((a, id) => a + INITIAL_LINE_OEE[id].oeeTotalPct, 0) / ids.length;
  assert.equal(avg.toFixed(1), s.figures.fleetOee);
  const l3 = INITIAL_LINE_OEE['LINE-03'];
  assert.equal(String(l3.oeeTotalPct), s.figures.line3Oee);
  assert.equal(l3.availabilityPct.toFixed(1), s.figures.line3A);
  assert.equal(l3.performancePct.toFixed(1), s.figures.line3P);
  assert.equal(l3.qualityPct.toFixed(1), s.figures.line3Q);
  assert.equal(((l3.availabilityPct * l3.performancePct * l3.qualityPct) / 10000).toFixed(1), s.figures.line3Oee);
  assert.equal(String(l3.defectCount), s.figures.line3Defects);
  const lowest = ids.reduce((a, b) => (INITIAL_LINE_OEE[a].oeeTotalPct <= INITIAL_LINE_OEE[b].oeeTotalPct ? a : b));
  assert.equal(lowest, 'LINE-03');
  const targets = INITIAL_SMT_LINES.filter((l) => l.currentModel === 'PWR-INV-V2').map((l) => l.id);
  assert.equal(targets.join(','), s.figures.targets);
  assert.equal(INITIAL_LINE_OEE['LINE-03'].unplannedDowntimeMin, 25);
});

test('PB2-07 MES 맨 위 줄은 지금 보드다', () => {
  const s = byId('PB2-07');
  const e = mesEntryFromBoard(ecu);
  assert.ok(e);
  assert.equal(e!.serialNumber, s.figures.serial);
  assert.equal(e!.status, s.figures.status);
  assert.equal(String(e!.defectCount), s.figures.defectCount);
  // 가성불량은 결함 수에서 빠지고, 검사 전 보드는 이력이 없다
  const fc = { ...ecu, defects: ecu.defects.map((d, i) => (i === 0 ? { ...d, reviewStatus: 'FALSE_CALL' as const } : d)) };
  assert.equal(mesEntryFromBoard(fc)!.defectCount, 5);
  assert.equal(mesEntryFromBoard({ ...ecu, status: 'INSPECTING' }), null);
  // 상태는 보드에 고정된 값이 아니라 판정 결과로 정한다(미판정이 남으면 FAIL)
  const iotBoard = SAMPLE_BOARDS['IOT-5G-COMM'];
  assert.equal(mesEntryFromBoard(iotBoard)!.status, 'FAIL');
  const rw = { ...iotBoard, defects: iotBoard.defects.map((d) => ({ ...d, reviewStatus: 'REWORK_SENT' as const })) };
  assert.equal(mesEntryFromBoard(rw)!.status, 'REWORK');
  const ok = { ...iotBoard, defects: iotBoard.defects.map((d) => ({ ...d, reviewStatus: 'FALSE_CALL' as const })) };
  assert.equal(mesEntryFromBoard(ok)!.status, 'PASS');
});

test('PB2-08 재학습은 새 샘플이 있을 때만 지표를 바꾼다', () => {
  const s = byId('PB2-08');
  const base = { currentModelVersion: 'AOI-Vision-Core-v2.5.4', detectionRate: 99.42, falseCallRate: 0.38, escapeRatePpm: 12 };
  const once = trainMetrics(base, 1);
  assert.equal(`${base.detectionRate} → ${once.detectionRate}`, s.figures.recall);
  assert.equal(`${base.falseCallRate} → ${once.falseCallRate}`, s.figures.falseCall);
  assert.equal(`${base.escapeRatePpm} → ${once.escapeRatePpm}`, s.figures.escape);
  assert.equal(once.currentModelVersion, s.figures.version);
  const again = trainMetrics(once, 0);
  assert.equal(again.detectionRate, once.detectionRate);
  assert.equal(again.falseCallRate, once.falseCallRate);
  assert.equal(again.currentModelVersion, once.currentModelVersion);
});

test('데모 보드 상태는 판정 결과와 같다(상단 배지·성적서·MES가 같은 값을 쓴다)', () => {
  for (const [key, b] of Object.entries(SAMPLE_BOARDS)) {
    assert.equal(b.status, boardStatusFromDefects(b.defects), key);
  }
  assert.equal(SAMPLE_BOARDS['IOT-5G-COMM'].status, 'FAIL');
  // 예전에 저장된 상태(IOT WARNING)는 판정 결과로 다시 맞추고, 검사 전 보드는 그대로 둔다
  const saved = {
    iot: { ...SAMPLE_BOARDS['IOT-5G-COMM'], status: 'WARNING' as const },
    imp: { ...SAMPLE_BOARDS['PWR-INV-V2'], status: 'INSPECTING' as const, defects: [] },
  };
  const fixed = syncBoardStatuses(saved);
  assert.equal(fixed.iot.status, 'FAIL');
  assert.equal(fixed.imp.status, 'INSPECTING');
});

test('PB2-03 자동 보정 결과는 골든 보드 수·SNR로 계산된다', () => {
  const s = byId('PB2-03');
  const st = INITIAL_ENSEMBLE_STATE;
  const after = autoCalibrate(st);
  assert.equal(`${st.glareArtifactReductionPct} → ${after.glareArtifactReductionPct}`, s.figures.glare);
  assert.equal(`${st.solderEdgeGradientGainPct} → ${after.solderEdgeGradientGainPct}`, s.figures.edge);
  assert.equal(`${st.confidenceCoverage} → ${after.confidenceCoverage}`, s.figures.coverage);
  assert.equal(meanSnr(st.samples).toFixed(1), s.figures.snrMean);
  // 골든 보드가 줄면 결과도 나빠지고, 편광 필터를 끄면 난반사 억제가 줄어든다
  const fewer = autoCalibrate({ ...st, samples: st.samples.slice(0, 2) });
  assert.ok(fewer.glareArtifactReductionPct < after.glareArtifactReductionPct);
  assert.ok(fewer.confidenceCoverage < after.confidenceCoverage);
  const noPol = autoCalibrate({ ...st, lightingConfig: { ...st.lightingConfig, polarizationFilter: false } });
  assert.ok(noPol.glareArtifactReductionPct < after.glareArtifactReductionPct);
  // 골든 보드를 늘리면 포괄률이 계속 오르되 상한(99.99)에 바로 붙지 않는다
  const extra = [6, 7, 8, 9, 10].map((i) => goldenSampleFromBoard('ECU-2026-SN88914-B02', i, 't'));
  const six = autoCalibrate({ ...st, samples: [...st.samples, extra[0]] });
  const ten = autoCalibrate({ ...st, samples: [...st.samples, ...extra] });
  assert.ok(six.confidenceCoverage > after.confidenceCoverage && six.confidenceCoverage < 99.99, String(six.confidenceCoverage));
  assert.ok(ten.confidenceCoverage > six.confidenceCoverage, String(ten.confidenceCoverage));
  // 골든 보드 등록 값은 같은 보드·순번이면 같다
  const a = goldenSampleFromBoard('ECU-2026-SN88914-B02', 6, 't');
  assert.deepEqual(a, goldenSampleFromBoard('ECU-2026-SN88914-B02', 6, 't'));
  assert.ok(a.snrDb >= 47 && a.snrDb < 50);
});

test('스캔은 검사 시각만 새로 찍고, 검사 전 보드는 그대로 둔다', () => {
  const b = completeScan(ecu, '12:00:00');
  assert.equal(b.inspectionTimestamp, '12:00:00');
  assert.equal(b.defects, ecu.defects);
  const imp = { ...ecu, status: 'INSPECTING' as const };
  assert.equal(completeScan(imp, '12:00:00'), imp);
});

test('화면 설명서는 모든 사이드바 화면을 다루고, 열기 경로가 실제 화면이다', async () => {
  const { SCREEN_GUIDES } = await import('../src/guides/screenGuides.ts');
  const routes = new Set(['/inspection', '/playbook', '/recipe', '/analytics/spc', '/analytics/fleet', '/analytics/anomaly', '/analytics/autotune', '/analytics/pdm', '/analytics/ensemble']);
  const modals = new Set(['gerber-bom', 'report-8d', 'rework-station', 'auto-teaching', 'smartphone-camera', 'closed-loop', 'defect-learning', 'quality-certificate']);
  for (const g of SCREEN_GUIDES) {
    assert.ok(g.open.route ? routes.has(g.open.route) : modals.has(g.open.modal!), g.id);
    assert.equal(g.steps.length, 3, g.id);
  }
  const ids = new Set(SCREEN_GUIDES.map((g) => g.open.modal).filter(Boolean));
  for (const m of ['auto-teaching', 'smartphone-camera', 'defect-learning', 'closed-loop', 'gerber-bom', 'report-8d', 'quality-certificate']) assert.ok(ids.has(m as never), m);
  assert.equal(new Set(SCREEN_GUIDES.map((g) => g.id)).size, SCREEN_GUIDES.length);
});

test('학습 DB 저장본: 서버 재시작 뒤에만 되살리고, 잘못된 값은 받지 않는다', async () => {
  const { sanitizeRestore, decideSync, MAX_RESTORE_RECORDS } = await import('../src/lib/learningSnapshot.ts');
  const rec = {
    id: 'TRN-1766500000000-12', timestamp: '2026-12-24T05:00:00.000Z', boardModel: 'IOT-5G-COMM', componentRefDes: 'U1',
    packageType: 'QFN-36', defectType: 'LIFTED_LEAD', severity: 'MAJOR', disposition: 'CONFIRMED_DEFECT', operatorId: 'OP-441',
    operatorNotes: '리드 들림 확인', opticalLighting: 'TOP_WHITE', measuredMetrics: { leadCoplanarityUm: 32, evil: 1 },
    features: { glareIndex: 0.6, edgeContrast: 0.8, symmetryScore: 0.28, rgbHueDominance: 'TOP_WHITE' },
    aiConfidenceBefore: 0.8, aiConfidenceAfter: 0.95, trainingStatus: 'TRAINED_OPTIMIZED', extra: '<script>',
  };
  const metrics = { currentModelVersion: 'AOI-Vision-Core-v2.5.5', detectionRate: 99.5, falseCallRate: 0.33, escapeRatePpm: 10 };
  const ok = sanitizeRestore({ records: [rec], metrics });
  assert.ok(ok.ok);
  if ('records' in ok) {
    assert.equal('extra' in ok.records[0], false);
    assert.deepEqual(ok.records[0].measuredMetrics, { leadCoplanarityUm: 32 });
    assert.equal(ok.metrics.currentModelVersion, 'AOI-Vision-Core-v2.5.5');
  }
  assert.equal(sanitizeRestore({ records: [{ ...rec, disposition: 'APPROVE_ALL' }], metrics }).ok, false);
  assert.equal(sanitizeRestore({ records: [{ ...rec, defectType: 'X' }], metrics }).ok, false);
  assert.equal(sanitizeRestore({ records: [rec, rec], metrics }).ok, false); // 같은 ID 두 번
  assert.equal(sanitizeRestore({ records: [rec], metrics: { ...metrics, detectionRate: 120 } }).ok, false);
  assert.equal(sanitizeRestore({ records: Array.from({ length: MAX_RESTORE_RECORDS + 1 }, (_, i) => ({ ...rec, id: `TRN-${i}` })), metrics }).ok, false);
  const local = { savedAt: '', records: [rec, rec, rec, rec], metrics };
  assert.equal(decideSync({ isInitial: true, totalRecords: 3 }, local), 'restore');
  assert.equal(decideSync({ isInitial: false, totalRecords: 3 }, local), 'save');
  assert.equal(decideSync({ isInitial: true, totalRecords: 3 }, null), 'save');
  assert.equal(decideSync({ isInitial: true, totalRecords: 4 }, local), 'save');
});

// ---------- Playbook-03 ----------
const SAC = 'SAC305 (Sn96.5/Ag3.0/Cu0.5 Lead-Free)';

test('PB3-01 극성 반대는 인두로 FAIL, 부품 교체로 PASS', async () => {
  const { reworkCheck } = await import('../src/lib/rework.ts');
  const s = byId('PB3-01');
  const iron = reworkCheck({ defectType: 'POLARITY_REVERSED', method: 'MICRO_SOLDERING_IRON', tempC: 245, alloy: SAC, heatedSec: 10 });
  assert.equal(iron.pass ? 'PASS' : 'FAIL', s.figures.iron);
  assert.ok(iron.reasons[0].includes('필요한 방법: 부품 교체'));
  const rep = reworkCheck({ defectType: 'POLARITY_REVERSED', method: 'REPLACE_COMPONENT', tempC: Number(s.figures.temp), alloy: SAC, heatedSec: 30 });
  assert.equal(rep.pass ? 'PASS' : 'FAIL', s.figures.replace);
  // 교체는 열풍이라 피크 구간(25초) 전에는 FAIL
  assert.equal(reworkCheck({ defectType: 'POLARITY_REVERSED', method: 'REPLACE_COMPONENT', tempC: 245, alloy: SAC, heatedSec: Number(s.figures.minSec) - 1 }).pass, false);
  assert.equal(reworkCheck({ defectType: 'POLARITY_REVERSED', method: 'REPLACE_COMPONENT', tempC: 245, alloy: SAC, heatedSec: Number(s.figures.minSec) }).pass, true);
  assert.equal(ecu.defects.find((d) => d.id === 'DEF-003')!.type, 'POLARITY_REVERSED');
});

test('PB3-02 툼스톤 열풍 온도: 220 FAIL, 245 PASS, 350 FAIL, 90초 초과 FAIL', async () => {
  const { reworkCheck } = await import('../src/lib/rework.ts');
  const s = byId('PB3-02');
  const at = (tempC: number, sec = 30) => reworkCheck({ defectType: 'TOMBSTONE', method: 'HOT_AIR_REFLOW', tempC, alloy: SAC, heatedSec: sec });
  assert.equal(at(Number(s.figures.low)).pass, false);
  assert.ok(at(Number(s.figures.low)).reasons[0].includes('245°C 이상'));
  assert.equal(at(Number(s.figures.ok)).pass, true);
  assert.equal(at(Number(s.figures.high)).pass, false);
  assert.ok(at(Number(s.figures.high)).reasons[0].includes(`${s.figures.hotAirMax}°C까지`));
  assert.equal(at(245, Number(s.figures.maxSec) + 1).pass, false);
  // 유연 솔더는 220°C로도 된다
  assert.equal(reworkCheck({ defectType: 'TOMBSTONE', method: 'HOT_AIR_REFLOW', tempC: 220, alloy: 'Sn63/Pb37 Eutectic Solder Wire', heatedSec: 30 }).pass, true);
});

test('PB3-03·04·05 Closed-Loop 보정안은 보드 결함과 PdM 상태로 만든다', async () => {
  const { closedLoopPlan, offsetsToSend } = await import('../src/lib/closedLoop.ts');
  const pd = await import('../src/mock/autotunePdmData.ts');
  const plan = (b: typeof ecu) => closedLoopPlan(b, pd.INITIAL_NOZZLES, pd.INITIAL_REFLOW_ZONES, pd.INITIAL_SQUEEGEE);
  const s3 = byId('PB3-03');
  const p = plan(ecu);
  assert.equal(p.find((i) => i.target === 'R12 실장 위치')!.value, s3.figures.offset);
  assert.equal(String(offsetsToSend(p).length), s3.figures.sendCount);
  assert.equal(String(p.filter((i) => i.kind === 'maintenance').length), s3.figures.maintenance);
  assert.ok(p.find((i) => i.kind === 'manual')!.target.startsWith(s3.figures.manual));
  // 가성불량으로 판정한 결함은 보정안에서 빠진다
  const fc = { ...ecu, defects: ecu.defects.map((d) => (d.refDes === 'R12' ? { ...d, reviewStatus: 'FALSE_CALL' as const } : d)) };
  assert.equal(offsetsToSend(plan(fc)).length, Number(s3.figures.sendCount) - 1);

  const s4 = byId('PB3-04');
  const iot = SAMPLE_BOARDS['IOT-5G-COMM'];
  assert.equal(String(offsetsToSend(plan(iot)).length), s4.figures.sendCount);
  const n7 = pd.INITIAL_NOZZLES.find((n) => n.nozzleId === 7)!;
  assert.equal(((n7.currentVacuumKPa / n7.ratedVacuumKPa) * 100).toFixed(1), s4.figures.vacuum);
  assert.equal(String(n7.remainingUsefulHours), s4.figures.rul);
  assert.equal(String(n7.pickupFailureCount24h), s4.figures.fails);
  assert.ok(plan(iot).some((i) => i.kind === 'maintenance' && i.target.startsWith('노즐 #7')));

  const s5 = byId('PB3-05');
  const z8 = pd.INITIAL_REFLOW_ZONES.find((z) => z.zoneIndex === 8)!;
  assert.deepEqual([z8.setpointTempC, z8.actualTempC, z8.tempDeltaC, z8.vibrationMmPerSec].map(String), [s5.figures.set, s5.figures.actual, s5.figures.delta, s5.figures.vibration]);
  assert.equal(String(pd.INITIAL_PDM_ALERTS.find((a) => a.equipmentType === 'REFLOW_OVEN')!.estimatedRULHours), s5.figures.rul);
  assert.ok(p.some((i) => i.kind === 'maintenance' && i.target.startsWith('Zone 8')));
  const others = pd.INITIAL_REFLOW_ZONES.filter((z) => z.zoneIndex !== 8).map((z) => z.vibrationMmPerSec);
  assert.ok(Math.max(...others) <= 1.8 && Math.min(...others) >= 0.8);
});

test('PB3-06 스퀴지 수명 85.6%, 압력 차 0.35 kg', async () => {
  const pd = await import('../src/mock/autotunePdmData.ts');
  const s = byId('PB3-06');
  const q = pd.INITIAL_SQUEEGEE;
  assert.equal(String(q.currentPrintCycles), s.figures.cycles);
  assert.equal(String(q.maxRatedCycles), s.figures.rated);
  assert.equal(((q.currentPrintCycles / q.maxRatedCycles) * 100).toFixed(1), s.figures.ratio);
  assert.equal(String(q.leftRightPressureDeltaKg), s.figures.delta);
  assert.equal(String(pd.INITIAL_PDM_ALERTS.find((a) => a.equipmentType === 'SPI_SQUEEGEE')!.estimatedRULHours), s.figures.rul);
});

test('PB3-07 예시 8D는 지금 보드의 라인·결함으로 만든다', async () => {
  const { example8D } = await import('../src/lib/report8d.ts');
  const s = byId('PB3-07');
  const iot = SAMPLE_BOARDS['IOT-5G-COMM'];
  const line = INITIAL_SMT_LINES.find((l) => l.id === iot.smtLine)!;
  assert.equal(line.name, s.figures.line);
  const r = example8D(iot, line.name);
  assert.ok(r.d2ProblemDescription.includes(`미처리 결함 ${s.figures.defects}건`));
  assert.ok(r.d2ProblemDescription.includes(`가장 심각한 결함은 ${s.figures.main}`));
  assert.ok(r.d3ContainmentActions.some((a) => a.includes(s.figures.line)));
  assert.ok(!JSON.stringify(r).includes('SMT Line 1'));
  assert.ok(r.d4RootCause5Whys.join(' ').includes('PdM'));
  // ECU 보드는 브리지가 주 결함
  assert.ok(example8D(ecu, 'SMT Line 1 (Automotive ECU)').d4RootCause5Whys[0].includes('페이스트'));
});

test('PB3-08 스마트폰 예시 결과는 데모로 표시되고 툼스톤 한계가 각도다', async () => {
  const s = byId('PB3-08');
  const fs = await import('node:fs');
  const src = fs.readFileSync(new URL('../src/components/SmartphoneBridge/SmartphoneCameraModal.tsx', import.meta.url), 'utf8');
  assert.equal(String((src.match(/id: 'DEF-SP-0\d'/g) || []).length), s.figures.count);
  assert.ok(src.includes(`Max Lift Angle: ${s.figures.limit} deg (Measured: ${s.figures.angle} deg)`));
  assert.ok(src.includes('데모 예시'));
});
