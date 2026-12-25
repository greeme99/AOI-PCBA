import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nozzleStatusFor, zoneStatusFor } from '../src/lib/pdm.ts';
import { makeSpcSeries, seriesCapability } from '../src/lib/spc.ts';

// 시나리오 북 경계 B-01~B-04: 기준값 바로 위·아래에서 판정이 바뀌는지 고정한다

test('B-01 노즐 마모: 69.9% 양호, 70% 주의, 89.9% 주의, 90% 교체', () => {
  assert.equal(nozzleStatusFor(69.9, 95), 'HEALTHY');
  assert.equal(nozzleStatusFor(70, 95), 'WARNING');
  assert.equal(nozzleStatusFor(89.9, 95), 'WARNING');
  assert.equal(nozzleStatusFor(90, 95), 'REPLACE_REQUIRED');
});

test('B-02 노즐 진공: 88% 양호, 87.9% 주의, 80% 주의, 79.9% 교체', () => {
  assert.equal(nozzleStatusFor(10, 88), 'HEALTHY');
  assert.equal(nozzleStatusFor(10, 87.9), 'WARNING');
  assert.equal(nozzleStatusFor(10, 80), 'WARNING');
  assert.equal(nozzleStatusFor(10, 79.9), 'REPLACE_REQUIRED');
});

test('B-03 오븐 Zone: 온도 차 ±2.0 정상, 2.1 저하, 5.0 과열 / 진동 3.0 정상, 3.1 저하', () => {
  assert.equal(zoneStatusFor(2.0, 1), 'OPTIMAL');
  assert.equal(zoneStatusFor(-2.0, 1), 'OPTIMAL');
  assert.equal(zoneStatusFor(2.1, 1), 'DEGRADED');
  assert.equal(zoneStatusFor(-2.1, 1), 'DEGRADED');
  assert.equal(zoneStatusFor(4.9, 1), 'DEGRADED');
  assert.equal(zoneStatusFor(5.0, 1), 'OVERHEAT_ALERT');
  assert.equal(zoneStatusFor(0, 3.0), 'OPTIMAL');
  assert.equal(zoneStatusFor(0, 3.1), 'DEGRADED');
});

test('B-04 SPC 데모 Cpk는 열 때마다 같다(고정 시드)', () => {
  const a = seriesCapability(makeSpcSeries(), 'shiftX').cpk;
  const b = seriesCapability(makeSpcSeries(), 'shiftX').cpk;
  assert.equal(a, b);
  assert.ok(Number.isFinite(a));
});
