import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalize8D } from '../src/lib/report8d.ts';

test('AI 응답 모양(AIRCAReport)을 화면 모양으로 맞춘다', () => {
  const v = normalize8D({
    reportTitle: 'T', d1Team: ['a'], d2ProblemDescription: 'p', d3ContainmentActions: ['c'],
    d4RootCauseAnalysis: { fishboneCategories: {}, fiveWhys: ['w1', 'w2'] },
    d5PermanentCorrectiveActions: ['x'], d6ImplementationAndValidation: 'v', d7PreventiveRecurrence: ['l1', 'l2'], d8TeamRecognition: 'r',
  });
  assert.deepEqual(v.d4RootCause5Whys, ['w1', 'w2']);
  assert.deepEqual(v.d5CorrectiveActions, ['x']);
  assert.equal(v.d6ValidateEffectiveness, 'v');
  assert.equal(v.d7PreventRecurrence, 'l1 / l2');
});

test('빈 응답이어도 그릴 수 있다', () => {
  const v = normalize8D({});
  assert.deepEqual(v.d4RootCause5Whys, []);
  assert.equal(v.reportTitle, '8D Report');
});
