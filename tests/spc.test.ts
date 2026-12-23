import { test } from 'node:test';
import assert from 'node:assert/strict';
import { capability, makeSpcSeries, seriesCapability } from '../src/lib/spc.ts';

test('SPC 데모 데이터는 열 때마다 같다', () => {
  assert.deepEqual(makeSpcSeries(), makeSpcSeries());
});

test('Cpk 계산: 평균 0, 표준편차 1, 규격 ±3이면 Cp=Cpk=1', () => {
  const v = [-1, 1, -1, 1];
  const sd = Math.sqrt(4 / 3);
  const r = capability(v, -3 * sd, 3 * sd);
  assert.ok(Math.abs(r.cp - 1) < 1e-9 && Math.abs(r.cpk - 1) < 1e-9);
});

test('데모 X 이동 Cpk 값 고정', () => {
  const cpk = seriesCapability(makeSpcSeries(), 'shiftX').cpk;
  assert.equal(cpk.toFixed(2), '0.84'); // 1.33 미만 → 화면에 "공정 중심 이동 주의" 
});
