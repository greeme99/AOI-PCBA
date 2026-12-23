import { test } from 'node:test';
import assert from 'node:assert/strict';
import { learningMetrics, measuredLabel, REVIEW_STATUS_LABEL } from '../src/lib/defects.ts';

test('실측값 표시는 결함 유형을 따른다', () => {
  const o = { x: 0.16, y: 0.08, theta: 180 };
  assert.equal(measuredLabel({ type: 'POLARITY_REVERSED', measuredOffset: o, measuredSolderHeight: 110 }), '회전 180°');
  assert.equal(measuredLabel({ type: 'MISALIGNED', measuredOffset: o, measuredSolderHeight: 95 }), 'X 0.16 / Y 0.08 mm');
  assert.equal(measuredLabel({ type: 'TOMBSTONE', measuredOffset: { x: 0, y: 0, theta: 38.4 } }), '들림 각 38.4°');
  assert.equal(measuredLabel({ type: 'MISSING_COMPONENT' }), '부품 없음');
  assert.equal(measuredLabel({ type: 'SOLDER_BRIDGE', measuredSolderHeight: 184 }), '184 µm');
});

test('학습 DB 실측값은 결함의 실제 값을 쓴다', () => {
  assert.deepEqual(learningMetrics({ measuredSolderHeight: 22, measuredOffset: { x: 0.02, y: 0.01, theta: 0.3 } }), {
    solderHeightUm: 22, offsetX: 0.02, offsetY: 0.01, rotation: 0.3,
  });
});

test('모든 판정 상태에 표시 문구가 있다', () => {
  for (const s of ['PENDING', 'CONFIRMED_DEFECT', 'FALSE_CALL', 'REWORK_SENT', 'REWORK_COMPLETED', 'SCRAPPED'] as const) {
    assert.ok(REVIEW_STATUS_LABEL[s]);
  }
});

test('툼스톤 규격은 레시피 각도를 따르고, 다른 결함은 원래 규격을 쓴다', async () => {
  const { specLabel } = await import('../src/lib/defects.ts');
  const recipe = { algorithms: { tombstoneMaxAngleDeg: 5 } };
  assert.equal(specLabel({ type: 'TOMBSTONE', standardLimit: 'Max Lift Angle: 12 deg' } as any, recipe), 'Max Lift Angle: 5.0 deg (레시피)');
  assert.equal(specLabel({ type: 'SOLDER_BRIDGE', standardLimit: 'Max 0um' } as any, recipe), 'Max 0um');
});
