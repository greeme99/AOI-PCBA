import { test } from 'node:test';
import assert from 'node:assert/strict';
import { viewTitle, shortLineName, headerNotices } from '../src/lib/header.ts';
import { INITIAL_PDM_ALERTS } from '../src/mock/autotunePdmData.ts';

test('헤더 제목은 사이드바 메뉴 이름과 같다', () => {
  assert.equal(viewTitle('/inspection'), '3D 검사 캔버스');
  assert.equal(viewTitle('/analytics/spc'), 'SPC 품질 관리도');
  assert.equal(viewTitle('/recipe'), '검사 레시피 편집기');
  assert.equal(viewTitle('/analytics/fleet'), 'Central Fleet Control');
  assert.equal(viewTitle('/playbook'), 'Playbook');
  assert.equal(viewTitle('/analytics/pdm'), '3.4 Predictive Maintenance');
});

test('라인 이름은 칩에서 짧게 쓴다', () => {
  assert.equal(shortLineName('SMT Line 1 (Automotive ECU)'), 'Line 1');
  assert.equal(shortLineName('SMT Line 2 (5G High Density)'), 'Line 2');
  assert.equal(shortLineName('Custom'), 'Custom');
});

test('알림 종: 미판정 결함 + INFO를 뺀 설비 경보', () => {
  const defects = [
    { refDes: 'U1', severity: 'CRITICAL', reviewStatus: 'PENDING' },
    { refDes: 'C35', severity: 'MINOR', reviewStatus: 'PENDING' },
    { refDes: 'R08', severity: 'MINOR', reviewStatus: 'FALSE_CALL' },
  ] as any;
  const n = headerNotices(defects, INITIAL_PDM_ALERTS);
  assert.equal(n.length, 3);
  assert.equal(n[0].text, '미판정 결함 2건 (U1, C35)');
  assert.equal(n[0].severity, 'CRITICAL');
  assert.equal(n[0].path, '/inspection');
  assert.ok(n.slice(1).every((x) => x.path === '/analytics/pdm'));
  assert.ok(!n.some((x) => x.text.includes('스퀴지')));
});

test('판정이 모두 끝나면 결함 알림은 없다', () => {
  const n = headerNotices([{ refDes: 'U1', severity: 'CRITICAL', reviewStatus: 'CONFIRMED_DEFECT' }] as any, []);
  assert.equal(n.length, 0);
});
