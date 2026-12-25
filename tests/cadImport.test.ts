import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkCentroidCsv, SAMPLE_CENTROID_CSV } from '../src/lib/cadImport.ts';

const HEAD = 'RefDes,Package,Value,PosX_mm,PosY_mm,Rotation,Side';

test('예시 CSV는 부품 5개로 통과', () => {
  const r = checkCentroidCsv(SAMPLE_CENTROID_CSV);
  assert.deepEqual(r.errors, []);
  assert.equal(r.parts.length, 5);
});

test('빈 CSV, 머리글 없음, 부품 줄 없음은 가져오지 않는다', () => {
  assert.match(checkCentroidCsv('  ').errors[0], /비어/);
  assert.match(checkCentroidCsv('U1,QFP-64,X,1,2,0,TOP').errors[0], /머리글/);
  assert.match(checkCentroidCsv(HEAD).errors[0], /부품 줄이 없습니다/);
});

test('숫자가 아닌 좌표, 열 부족, RefDes 중복은 줄 번호와 함께 알린다', () => {
  const r = checkCentroidCsv(`${HEAD}\nU1,QFP-64,X,abc,2,0,TOP\nU2,0402\nU1,0402,1k,1,2,0,TOP`);
  assert.equal(r.parts.length, 0);
  assert.deepEqual(r.errors, [
    '2번째 줄: PosX_mm 값이 숫자가 아닙니다.',
    '3번째 줄: 열이 2개뿐입니다(6개 이상 필요).',
    '4번째 줄: RefDes U1가 두 번 나옵니다.',
  ]);
});

test('Windows 줄바꿈(CRLF)과 빈 줄은 문제로 보지 않는다', () => {
  const r = checkCentroidCsv(`${HEAD}\r\nU1,QFP-64,X,1,2,0,TOP\r\n\r\nC1,0402,1uF,3,4,90,TOP\r\n`);
  assert.deepEqual(r.errors, []);
  assert.equal(r.parts.length, 2);
});
