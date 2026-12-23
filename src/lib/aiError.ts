/**
 * AI 호출 실패 메시지를 사람이 읽을 수 있게 바꾼다.
 * (예전에는 Gemini 원문 JSON을 그대로 화면에 보여 줬다)
 */
export function friendlyAiError(raw: unknown): string {
  const msg = typeof raw === 'string' ? raw : raw instanceof Error ? raw.message : String(raw ?? '');
  if (/503|UNAVAILABLE|high demand|overloaded/i.test(msg)) return 'AI 서버가 혼잡합니다(503). 잠시 후 다시 시도하세요';
  if (/429|RESOURCE_EXHAUSTED|quota|rate limit/i.test(msg)) return 'AI 사용량 한도를 넘었습니다(429). 잠시 후 다시 시도하세요';
  if (/401|403|API key|PERMISSION_DENIED|UNAUTHENTICATED/i.test(msg)) return 'AI API 키가 없거나 권한이 없습니다. 서버의 GEMINI_API_KEY를 확인하세요';
  if (/Failed to fetch|NetworkError|ECONN|timeout/i.test(msg)) return 'AI 서버에 연결하지 못했습니다';
  const short = msg.replace(/\s+/g, ' ').trim();
  return short ? (short.length > 120 ? `${short.slice(0, 120)}…` : short) : 'AI 서버 응답 없음';
}
