import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { boardOptions, boardStatusFromDefects } from '../src/lib/boards.ts';
import type { ReviewStatus } from '../src/types/aoi.ts';

const board = (...s: ReviewStatus[]) => s.map((reviewStatus) => ({ reviewStatus }));

test('미판정 또는 실불량이 남으면 FAIL', () => {
  assert.equal(boardStatusFromDefects(board('PENDING', 'FALSE_CALL')), 'FAIL');
  assert.equal(boardStatusFromDefects(board('CONFIRMED_DEFECT')), 'FAIL');
});

test('리워크 지시만 남은 보드는 PASS가 아니라 WARNING', () => {
  assert.equal(boardStatusFromDefects(board('REWORK_SENT', 'FALSE_CALL')), 'WARNING');
});

test('폐기 보드는 FAIL', () => {
  assert.equal(boardStatusFromDefects(board('SCRAPPED', 'REWORK_COMPLETED')), 'FAIL');
});

test('모두 가성불량 또는 수리 완료면 PASS', () => {
  assert.equal(boardStatusFromDefects(board('FALSE_CALL', 'REWORK_COMPLETED')), 'PASS');
  assert.equal(boardStatusFromDefects([]), 'PASS');
});

test('PCB 선택 목록은 스토어에 있는 보드 키로 만든다', () => {
  const opts = boardOptions({
    'ECU-2026-AUTO': { model: 'ECU-2026-AUTO' },
    'PHONE-123': { model: 'IOT-5G-COMM' },
  });
  assert.deepEqual(opts, [
    { value: 'ECU-2026-AUTO', label: 'ECU-2026-AUTO' },
    { value: 'PHONE-123', label: 'IOT-5G-COMM (PHONE-123)' },
  ]);
});

test('상단 PCB 선택에 데모 데이터에 없는 모델을 하드코딩하지 않는다', () => {
  const header = readFileSync(new URL('../src/components/Header.tsx', import.meta.url), 'utf8');
  const mock = readFileSync(new URL('../src/mock/pcbData.ts', import.meta.url), 'utf8');
  const boardsBlock = mock.slice(mock.indexOf('export const SAMPLE_BOARDS'));
  for (const [, value] of header.matchAll(/<option value="([A-Z0-9-]+)">/g)) {
    assert.ok(boardsBlock.includes(`'${value}': {`), `${value} 보드가 SAMPLE_BOARDS에 없음`);
  }
  assert.match(header, /boardOptions\(/);
});
