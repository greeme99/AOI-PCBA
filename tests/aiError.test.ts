import { test } from 'node:test';
import assert from 'node:assert/strict';
import { friendlyAiError } from '../src/lib/aiError.ts';

test('Gemini 503 원문 JSON을 읽기 쉬운 문장으로 바꾼다', () => {
  const raw = '{"error":{"code":503,"message":"This model is currently experiencing high demand.","status":"UNAVAILABLE"}}';
  assert.equal(friendlyAiError(raw), 'AI 서버가 혼잡합니다(503). 잠시 후 다시 시도하세요');
});

test('키 문제, 한도, 빈 값', () => {
  assert.match(friendlyAiError(new Error('API key not valid')), /GEMINI_API_KEY/);
  assert.match(friendlyAiError('429 RESOURCE_EXHAUSTED'), /한도/);
  assert.equal(friendlyAiError(''), 'AI 서버 응답 없음');
});
