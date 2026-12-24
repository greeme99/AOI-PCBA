import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildCertificate } from '../src/lib/certificate.ts';

const template: any = { certificateNo: 'C-1', totalInspected: 1250, criticalDefectLogs: [], solderJointSamples: [] };
const board = (status: string, rs: string[]): any => ({
  model: 'ECU-2026-AUTO', lotNumber: 'LOT-1', smtLine: 'LINE-01', barcode: 'SN1', status,
  defects: rs.map((reviewStatus, i) => ({ refDes: `U${i}`, type: 'SOLDER_BRIDGE', measuredSolderHeight: 184, standardLimit: 'Max 0um', reviewStatus })),
});

test('미판정 결함이 있는 FAIL 보드는 합격 성적서가 나오지 않는다', () => {
  const c = buildCertificate(board('FAIL', ['PENDING', 'FALSE_CALL']), template, 0.836);
  assert.equal(c.complianceStatus, 'REJECTED');
  assert.equal(c.cpkIndex, 0.84);
  assert.match(c.notes, /미해결 결함 1건/);
  assert.equal(c.criticalDefectLogs.length, 2);
  assert.equal(c.criticalDefectLogs[0].measuredVal, '184 µm');
});

test('모두 판정 완료된 PASS 보드는 합격', () => {
  const c = buildCertificate(board('PASS', ['FALSE_CALL', 'REWORK_COMPLETED']), template, 1.5);
  assert.equal(c.complianceStatus, 'PASSED_CERTIFIED');
  assert.equal(c.criticalDefectLogs[1].disposition, 'REWORK DONE · 수리 완료');
});

test('수량·FPY·DPMO는 라인 실적에서, 발행번호·일시는 발행 시점에서 만든다', () => {
  const line = { totalInspected: 1420, totalPass: 1401, totalFail: 19, fpy: 98.65, dpmO: 14.2 };
  const c = buildCertificate(board('FAIL', ['PENDING']), template, 0.84, line, new Date('2026-12-23T23:30:00Z'));
  assert.equal(c.totalInspected, 1420);
  assert.equal(c.totalPassed, 1401);
  assert.equal(c.totalFailed, 19);
  assert.equal(c.fpyPercentage, 98.65);
  assert.equal(c.dpmo, 14.2);
  assert.equal(c.certificateNo, 'COA-20261224-LOT-1');
  assert.equal(c.issueDate, '2026-12-24 08:30:00 (KST)');
});

test('3D 측정치에 실제 결함 핀이 먼저 실린다', async () => {
  const { SAMPLE_BOARDS } = await import('../src/mock/pcbData.ts');
  const c = buildCertificate(SAMPLE_BOARDS['ECU-2026-AUTO'], { solderJointSamples: [{ pad: 'X', heightUm: 1, volumePct: 1, wettingAngleDeg: 1, result: 'PASS' }] } as any, 1);
  assert.deepEqual(c.solderJointSamples.slice(0, 2).map((s) => [s.pad, s.heightUm, s.result]), [['U1-Pin18', 184, 'FAIL'], ['U1-Pin19', 180, 'FAIL']]);
  assert.equal(c.solderJointSamples[2].pad, 'X');
});
